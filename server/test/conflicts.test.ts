import { describe, expect, it } from "vitest";
import {
  avoidListForViewer,
  dietGapsForViewer,
  dishConflictsForViewer,
  dishReach,
  eventWideConflicts,
  isSafeFor,
  leavesManyOut,
  normalizeLabel,
  slotGaps,
  toMemberRestrictions,
  type CategorySlots,
  type Dish,
} from "../src/dietary/conflicts.js";

// Mirrors prisma/seed.ts: Bob has a whole_event peanut allergy, Carol is
// vegetarian (only_me), Alice and Dan have no restrictions.
const ALICE = 1;
const BOB = 2;
const CAROL = 3;
const DAN = 4;

const alice = toMemberRestrictions(ALICE, [], []);
const bob = toMemberRestrictions(
  BOB,
  [{ tag: "peanuts", severity: "whole_event" }],
  [],
);
const carol = toMemberRestrictions(
  CAROL,
  (["beef", "pork", "poultry", "other_meat", "fish", "shellfish"] as const).map(
    (tag) => ({ tag, severity: "only_me" as const }),
  ),
  [],
);
const members = [alice, bob, carol];

const MAINS = 10;
const DESSERTS = 11;

function dish(overrides: Partial<Dish> & { claimId: number }): Dish {
  return { categoryId: MAINS, contains: [], containsCustom: [], ...overrides };
}

const turkey = dish({ claimId: 100, contains: ["poultry"] });
const cookies = dish({
  claimId: 101,
  categoryId: DESSERTS,
  contains: ["peanuts", "gluten", "dairy", "eggs"],
});
const salad = dish({ claimId: 102 });

describe("dishConflictsForViewer", () => {
  it("shows a whole_event conflict to every member", () => {
    for (const viewer of [ALICE, BOB, CAROL, DAN]) {
      expect(dishConflictsForViewer(cookies, members, viewer)).toEqual([
        { kind: "tag", item: "peanuts", scope: "event" },
      ]);
    }
  });

  it("shows an only_me conflict to that person only", () => {
    expect(dishConflictsForViewer(turkey, members, CAROL)).toEqual([
      { kind: "tag", item: "poultry", scope: "you" },
    ]);
    expect(dishConflictsForViewer(turkey, members, ALICE)).toEqual([]);
    expect(dishConflictsForViewer(turkey, members, BOB)).toEqual([]);
  });

  it("never includes who has the restriction", () => {
    const [conflict] = dishConflictsForViewer(cookies, members, ALICE);
    expect(Object.keys(conflict).sort()).toEqual(["item", "kind", "scope"]);
  });

  it("reports an item once, as event, when it is both event-wide and mine", () => {
    const meToo = toMemberRestrictions(
      DAN,
      [{ tag: "peanuts", severity: "only_me" }],
      [],
    );
    expect(dishConflictsForViewer(cookies, [bob, meToo], DAN)).toEqual([
      { kind: "tag", item: "peanuts", scope: "event" },
    ]);
  });

  it("deduplicates when several members avoid the same item", () => {
    const bob2 = toMemberRestrictions(
      DAN,
      [{ tag: "peanuts", severity: "whole_event" }],
      [],
    );
    expect(dishConflictsForViewer(cookies, [bob, bob2], ALICE)).toHaveLength(1);
  });

  it("matches custom labels ignoring case and spaces", () => {
    const mushroomHater = toMemberRestrictions(
      DAN,
      [],
      [{ label: "mushrooms", severity: "whole_event" }],
    );
    const risotto = dish({ claimId: 103, containsCustom: ["  Mushrooms "] });
    expect(dishConflictsForViewer(risotto, [mushroomHater], ALICE)).toEqual([
      { kind: "custom", item: "mushrooms", scope: "event" },
    ]);
  });

  it("returns several conflicts sorted by kind then item", () => {
    const dan = toMemberRestrictions(
      DAN,
      [
        { tag: "soy", severity: "only_me" },
        { tag: "dairy", severity: "only_me" },
      ],
      [{ label: "cilantro", severity: "only_me" }],
    );
    const bowl = dish({
      claimId: 104,
      contains: ["soy", "dairy"],
      containsCustom: ["cilantro"],
    });
    expect(dishConflictsForViewer(bowl, [dan], DAN)).toEqual([
      { kind: "custom", item: "cilantro", scope: "you" },
      { kind: "tag", item: "dairy", scope: "you" },
      { kind: "tag", item: "soy", scope: "you" },
    ]);
  });

  it("returns nothing for a dish with no listed contents", () => {
    expect(dishConflictsForViewer(salad, members, CAROL)).toEqual([]);
  });

  it("ignores restrictions of people who are not passed in (non-members)", () => {
    expect(dishConflictsForViewer(cookies, [alice, carol], ALICE)).toEqual([]);
  });
});

describe("eventWideConflicts", () => {
  it("lists only whole_event items, for notifying the dish owner", () => {
    expect(eventWideConflicts(cookies, members)).toEqual([
      { kind: "tag", item: "peanuts" },
    ]);
    expect(eventWideConflicts(turkey, members)).toEqual([]);
  });
});

describe("avoidListForViewer", () => {
  it("gives everyone the whole_event items, anonymously", () => {
    expect(avoidListForViewer(members, ALICE)).toEqual([
      { kind: "tag", item: "peanuts", scope: "event" },
    ]);
  });

  it("adds the viewer's own only_me items, but not other people's", () => {
    const carolList = avoidListForViewer(members, CAROL);
    expect(carolList).toContainEqual({
      kind: "tag",
      item: "poultry",
      scope: "you",
    });
    expect(carolList).toContainEqual({
      kind: "tag",
      item: "peanuts",
      scope: "event",
    });
    expect(carolList).toHaveLength(7); // 6 own items + Bob's peanuts
    expect(avoidListForViewer(members, BOB)).toEqual([
      { kind: "tag", item: "peanuts", scope: "event" },
    ]);
  });

  it("lists an item once, as event, when it is both", () => {
    const dan = toMemberRestrictions(
      DAN,
      [{ tag: "peanuts", severity: "only_me" }],
      [{ label: "kiwi", severity: "only_me" }],
    );
    expect(avoidListForViewer([bob, dan], DAN)).toEqual([
      { kind: "custom", item: "kiwi", scope: "you" },
      { kind: "tag", item: "peanuts", scope: "event" },
    ]);
  });
});

describe("isSafeFor", () => {
  it("counts restrictions of any severity", () => {
    expect(isSafeFor(turkey, carol)).toBe(false);
    expect(isSafeFor(cookies, bob)).toBe(false);
    expect(isSafeFor(salad, carol)).toBe(true);
    expect(isSafeFor(cookies, alice)).toBe(true);
  });
});

describe("slotGaps", () => {
  it("reports categories below target with how many are open", () => {
    const categories: CategorySlots[] = [
      { id: 1, name: "Mains", targetCount: 2, filledCount: 1 },
      { id: 2, name: "Sides", targetCount: 2, filledCount: 0 },
      { id: 3, name: "Drinks", targetCount: 1, filledCount: 2 },
      { id: 4, name: "Desserts", targetCount: 1, filledCount: 1 },
    ];
    expect(slotGaps(categories)).toEqual([
      { categoryId: 1, name: "Mains", open: 1 },
      { categoryId: 2, name: "Sides", open: 2 },
    ]);
  });
});

describe("dietGapsForViewer", () => {
  const categories: CategorySlots[] = [
    { id: MAINS, name: "Mains", targetCount: 2, filledCount: 1 },
    { id: DESSERTS, name: "Desserts", targetCount: 1, filledCount: 1 },
    { id: 12, name: "Sides", targetCount: 2, filledCount: 0 },
  ];

  it("flags a category where every dish is unsafe for the viewer", () => {
    expect(dietGapsForViewer(categories, [turkey, cookies], carol)).toEqual([
      { categoryId: MAINS, name: "Mains" },
    ]);
  });

  it("clears the gap once a safe dish exists", () => {
    expect(
      dietGapsForViewer(categories, [turkey, salad, cookies], carol),
    ).toEqual([]);
  });

  it("does not flag empty categories (slotGaps covers those)", () => {
    expect(dietGapsForViewer(categories, [], carol)).toEqual([]);
  });

  it("returns nothing for a viewer with no restrictions", () => {
    expect(dietGapsForViewer(categories, [turkey, cookies], alice)).toEqual([]);
  });
});

describe("normalizeLabel", () => {
  it("trims and lowercases", () => {
    expect(normalizeLabel("  Cilantro ")).toBe("cilantro");
  });
});

describe("dishReach", () => {
  const dave = toMemberRestrictions(
    DAN,
    [{ tag: "dairy", severity: "only_me" }],
    [{ label: "Mushrooms", severity: "only_me" }],
  );
  const members = [alice, bob, carol, dave];

  it("counts everyone, owner included, and either severity", () => {
    const reach = dishReach(
      { contains: ["peanuts", "dairy"], containsCustom: [] },
      members,
    );
    expect(reach).toEqual({
      canEat: 2, // Alice and Carol
      total: 4,
      reasons: [
        { kind: "tag", item: "dairy", count: 1 },
        { kind: "tag", item: "peanuts", count: 1 },
      ],
    });
  });

  it("matches custom labels case-insensitively", () => {
    const reach = dishReach(
      { contains: [], containsCustom: ["mushrooms"] },
      members,
    );
    expect(reach.canEat).toBe(3);
    expect(reach.reasons).toEqual([
      { kind: "custom", item: "mushrooms", count: 1 },
    ]);
  });

  it("counts a guest once even when several items hit", () => {
    const reach = dishReach(
      { contains: ["dairy"], containsCustom: ["mushrooms"] },
      members,
    );
    expect(reach.canEat).toBe(3);
    expect(reach.total).toBe(4);
  });
});

describe("leavesManyOut", () => {
  const reach = (canEat: number, total: number) => ({
    canEat,
    total,
    reasons: [],
  });
  it("is true at 25% or more of guests", () => {
    expect(leavesManyOut(reach(3, 4))).toBe(true); // exactly 25%
    expect(leavesManyOut(reach(2, 3))).toBe(true); // 1 of 3
    expect(leavesManyOut(reach(7, 8))).toBe(false); // 12.5%
  });
  it("is false with nobody to count", () => {
    expect(leavesManyOut(reach(0, 0))).toBe(false);
  });
});
