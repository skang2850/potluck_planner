import { describe, expect, it } from "vitest";
import type { Claim, Event } from "../src/generated/prisma/client.js";
import {
  toCategoryDetail,
  toClaimDetail,
  toEventInfo,
  toEventSummary,
} from "../src/serializers.js";

// Turning database rows into API responses.

function event(overrides: Partial<Event> = {}): Event {
  return {
    id: 1,
    name: "Friendsgiving",
    description: null,
    location: "Alice's apartment",
    startTime: new Date("2026-12-05T18:00:00.000Z"),
    inviteCode: "TESTCODE",
    cancelledAt: null,
    ...overrides,
  };
}

function claim(overrides: Partial<Claim> & { id: number }): Claim {
  return {
    categoryId: 10,
    eventId: 1,
    userId: 1,
    dishName: "Pie",
    notes: null,
    contains: [],
    containsCustom: [],
    ingredients: [],
    ...overrides,
  };
}

describe("toEventInfo", () => {
  it("never includes the location, since anyone with the invite link sees it", () => {
    expect(toEventInfo(event())).not.toHaveProperty("location");
  });

  it("sends dates as ISO strings", () => {
    const info = toEventInfo(
      event({ cancelledAt: new Date("2026-12-01T12:00:00.000Z") }),
    );
    expect(info.startTime).toBe("2026-12-05T18:00:00.000Z");
    expect(info.cancelledAt).toBe("2026-12-01T12:00:00.000Z");
  });

  it("sends null for an active event's cancelledAt", () => {
    expect(toEventInfo(event()).cancelledAt).toBeNull();
  });
});

describe("toEventSummary", () => {
  it("adds the location and the caller's role, for members", () => {
    const summary = toEventSummary(event(), "guest");
    expect(summary.location).toBe("Alice's apartment");
    expect(summary.myRole).toBe("guest");
  });
});

describe("toClaimDetail", () => {
  it("leaves out the database-only ids", () => {
    const detail = toClaimDetail(claim({ id: 100 }));
    expect(detail).not.toHaveProperty("eventId");
    expect(detail).not.toHaveProperty("categoryId");
  });
});

describe("toCategoryDetail", () => {
  const category = { id: 10, eventId: 1, name: "Desserts", targetCount: 2 };

  it("counts claims as filled, even past the target", () => {
    const claims = [claim({ id: 100 }), claim({ id: 101 }), claim({ id: 102 })];
    const detail = toCategoryDetail({ ...category, claims });
    expect(detail.filledCount).toBe(3);
    expect(detail.targetCount).toBe(2);
  });

  it("converts each claim with toClaimDetail", () => {
    const detail = toCategoryDetail({
      ...category,
      claims: [claim({ id: 100 })],
    });
    expect(detail.claims).toEqual([toClaimDetail(claim({ id: 100 }))]);
  });

  it("works for a new category with no claims", () => {
    const detail = toCategoryDetail({ ...category, claims: [] });
    expect(detail).toMatchObject({ filledCount: 0, claims: [] });
  });
});
