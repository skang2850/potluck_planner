// The dietary notification hooks, run against a small in-memory stand-in for
// Prisma (only the queries the hooks make), so no database is needed.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FoodTag, RestrictionSeverity } from "@potluck/shared";

type Tag = { tag: FoodTag; severity: RestrictionSeverity };
type Custom = { label: string; severity: RestrictionSeverity };
type Claim = {
  id: number;
  userId: number;
  dishName: string;
  categoryId: number;
  contains: FoodTag[];
  containsCustom: string[];
};

const db = vi.hoisted(() => ({
  users: new Map<
    number,
    { restrictions: Tag[]; customRestrictions: Custom[] }
  >(),
  memberIds: [] as number[], // members of event 1
  claims: [] as Claim[],
  sent: [] as { userId: number; eventId: number; message: string }[],
}));

vi.mock("../src/db.js", () => ({
  prisma: {
    event: {
      findUnique: async () => ({
        name: "Friendsgiving",
        cancelledAt: null,
        members: db.memberIds.map((userId) => ({
          userId,
          user: db.users.get(userId)!,
          claims: db.claims.filter((c) => c.userId === userId),
        })),
      }),
    },
    claim: {
      findUnique: async ({ where }: { where: { id: number } }) =>
        db.claims.some((c) => c.id === where.id) ? { eventId: 1 } : null,
    },
    user: {
      findUnique: async ({ where }: { where: { id: number } }) => ({
        ...db.users.get(where.id)!,
        memberships: [{ eventId: 1 }],
      }),
    },
    notification: {
      findMany: async () => [],
      createMany: async ({ data }: { data: typeof db.sent }) => {
        db.sent.push(...data);
      },
    },
  },
}));

const { onDishSaved, onMemberJoined, onRestrictionsChanged } =
  await import("../src/hooks/dietary.js");

const OWNER = 1;
const GUEST = 2;
const reachSent = () => db.sent.filter((n) => n.message.includes("can't eat"));

function setUser(id: number, restrictions: Tag[] = []) {
  db.users.set(id, { restrictions, customRestrictions: [] });
}

beforeEach(() => {
  db.users.clear();
  db.claims = [];
  db.sent = [];
  setUser(OWNER);
  setUser(GUEST);
  db.memberIds = [OWNER, GUEST];
});

const macAndCheese: Claim = {
  id: 10,
  userId: OWNER,
  dishName: "Mac and cheese",
  categoryId: 1,
  contains: ["dairy"],
  containsCustom: [],
};

describe("reach warning", () => {
  it("fires when a new dish leaves out 25% or more", async () => {
    setUser(GUEST, [{ tag: "dairy", severity: "only_me" }]);
    db.claims = [macAndCheese];
    await onDishSaved(10);
    expect(reachSent()).toHaveLength(1);
    expect(reachSent()[0]).toMatchObject({ userId: OWNER, eventId: 1 });
    expect(reachSent()[0]!.message).toContain("1 of 2 people");
  });

  it("fires when an edit pushes a dish over", async () => {
    setUser(GUEST, [{ tag: "dairy", severity: "only_me" }]);
    db.claims = [macAndCheese];
    await onDishSaved(10, { contains: [], containsCustom: [] });
    expect(reachSent()).toHaveLength(1);
  });

  it("stays quiet when the dish was already over before the edit", async () => {
    setUser(GUEST, [{ tag: "dairy", severity: "only_me" }]);
    db.claims = [macAndCheese];
    await onDishSaved(10, { contains: ["dairy"], containsCustom: [] });
    expect(reachSent()).toHaveLength(0);
  });

  it("fires when a guest adds a restriction that pushes a dish over", async () => {
    db.claims = [macAndCheese];
    setUser(GUEST, [{ tag: "dairy", severity: "only_me" }]);
    await onRestrictionsChanged(GUEST, { tags: [], custom: [] });
    expect(reachSent()).toHaveLength(1);
  });

  it("fires when a newcomer pushes a dish over", async () => {
    db.claims = [macAndCheese];
    setUser(3, [{ tag: "dairy", severity: "only_me" }]);
    db.memberIds = [OWNER, GUEST, 3];
    await onMemberJoined(1, 3);
    expect(reachSent()).toHaveLength(1);
    expect(reachSent()[0]!.message).toContain("1 of 3 people");
  });

  it("is sent alongside a whole-event warning", async () => {
    setUser(GUEST, [{ tag: "dairy", severity: "whole_event" }]);
    db.claims = [macAndCheese];
    await onDishSaved(10);
    expect(db.sent).toHaveLength(2);
  });
});
