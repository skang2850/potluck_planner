import { describe, expect, it } from "vitest";
import {
  conflictMessage,
  itemName,
  joinList,
  newWholeEventItems,
  reachMessage,
} from "../src/dietary/messages.js";
import type { MyRestrictions } from "@potluck/shared";

describe("itemName", () => {
  it("turns tag underscores into spaces and leaves custom labels alone", () => {
    expect(itemName({ kind: "tag", item: "tree_nuts" })).toBe("tree nuts");
    expect(itemName({ kind: "custom", item: "kiwi_fruit" })).toBe("kiwi_fruit");
  });
});

describe("joinList", () => {
  it("joins with commas and a final 'and'", () => {
    expect(joinList([])).toBe("");
    expect(joinList(["a"])).toBe("a");
    expect(joinList(["a", "b"])).toBe("a and b");
    expect(joinList(["a", "b", "c"])).toBe("a, b and c");
  });
});

describe("conflictMessage", () => {
  it("names the event, dish and food, but no person", () => {
    expect(
      conflictMessage("Friendsgiving", "Peanut butter cookies", [
        { kind: "tag", item: "peanuts" },
      ]),
    ).toBe(
      "A guest at Friendsgiving asked the whole event to avoid peanuts. " +
        'Your dish "Peanut butter cookies" contains it. Please consider bringing something else.',
    );
  });

  it("uses 'them' for several items", () => {
    expect(
      conflictMessage("Lunch", "Pad thai", [
        { kind: "tag", item: "peanuts" },
        { kind: "tag", item: "tree_nuts" },
      ]),
    ).toContain(
      'avoid peanuts and tree nuts. Your dish "Pad thai" contains them.',
    );
  });
});

describe("reachMessage", () => {
  it("names the foods and counts, never people", () => {
    expect(
      reachMessage("Friendsgiving", "Mac and cheese", {
        canEat: 5,
        total: 8,
        reasons: [
          { kind: "tag", item: "dairy", count: 2 },
          { kind: "tag", item: "tree_nuts", count: 1 },
        ],
      }),
    ).toBe(
      '3 of 8 people at Friendsgiving can\'t eat your dish "Mac and cheese" ' +
        "(it has dairy and tree nuts). Consider a swap, or bring a labeled alternative too.",
    );
  });
});

describe("newWholeEventItems", () => {
  const none: MyRestrictions = { tags: [], custom: [] };

  it("returns whole_event items that are new", () => {
    const after: MyRestrictions = {
      tags: [
        { tag: "peanuts", severity: "whole_event" },
        { tag: "dairy", severity: "only_me" },
      ],
      custom: [{ label: "kiwi", severity: "whole_event" }],
    };
    expect(newWholeEventItems(none, after)).toEqual([
      { kind: "tag", item: "peanuts" },
      { kind: "custom", item: "kiwi" },
    ]);
  });

  it("returns nothing when re-saving the same list", () => {
    const list: MyRestrictions = {
      tags: [{ tag: "peanuts", severity: "whole_event" }],
      custom: [],
    };
    expect(newWholeEventItems(list, list)).toEqual([]);
  });

  it("counts an item upgraded from only_me to whole_event as new", () => {
    const before: MyRestrictions = {
      tags: [{ tag: "peanuts", severity: "only_me" }],
      custom: [],
    };
    const after: MyRestrictions = {
      tags: [{ tag: "peanuts", severity: "whole_event" }],
      custom: [],
    };
    expect(newWholeEventItems(before, after)).toEqual([
      { kind: "tag", item: "peanuts" },
    ]);
  });
});
