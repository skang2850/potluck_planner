import { describe, expect, it } from "vitest";
import type { DishConflict } from "@potluck/shared";
import {
  EMPTY_CONTAINS,
  addContainsCustom,
  dishCardClass,
  draftConflicts,
  hasEventConflict,
  removeContainsCustom,
  scopeOf,
  toggleContainsTag,
  type ContainsValue,
} from "../src/dietary/conflicts";
import { createMockRestrictionsApi } from "../src/dietary/mockApi";
import { ApiError } from "../src/dietary/api";

// Carol's view of Friendsgiving in seed.ts: Bob's whole_event peanuts, and
// her own only_me vegetarian items.
const AVOID: DishConflict[] = [
  { kind: "tag", item: "peanuts", scope: "event" },
  { kind: "tag", item: "poultry", scope: "you" },
  { kind: "custom", item: "mushrooms", scope: "event" },
  { kind: "custom", item: "cilantro", scope: "you" },
];

describe("draftConflicts", () => {
  it("finds tag and custom matches with their scope", () => {
    const draft: ContainsValue = {
      contains: ["peanuts", "poultry", "gluten"],
      containsCustom: [" Mushrooms", "basil"],
    };
    expect(draftConflicts(draft, AVOID)).toEqual([
      { kind: "custom", item: "mushrooms", scope: "event" },
      { kind: "tag", item: "peanuts", scope: "event" },
      { kind: "tag", item: "poultry", scope: "you" },
    ]);
  });

  it("reports an item once, as event, when it is both", () => {
    const avoid: DishConflict[] = [
      { kind: "tag", item: "peanuts", scope: "you" },
      { kind: "tag", item: "peanuts", scope: "event" },
    ];
    expect(
      draftConflicts({ contains: ["peanuts"], containsCustom: [] }, avoid),
    ).toEqual([{ kind: "tag", item: "peanuts", scope: "event" }]);
  });

  it("never matches a tag against custom text or the other way round", () => {
    const draft: ContainsValue = { contains: [], containsCustom: ["peanuts"] };
    expect(draftConflicts(draft, AVOID)).toEqual([]);
  });

  it("returns nothing for an empty dish or empty avoid list", () => {
    expect(draftConflicts(EMPTY_CONTAINS, AVOID)).toEqual([]);
    expect(
      draftConflicts({ contains: ["peanuts"], containsCustom: [] }, []),
    ).toEqual([]);
  });
});

describe("scopeOf / hasEventConflict", () => {
  it("prefers event over you and normalizes custom labels", () => {
    const conflicts: DishConflict[] = [
      { kind: "custom", item: "mushrooms", scope: "you" },
      { kind: "custom", item: "mushrooms", scope: "event" },
    ];
    expect(scopeOf(conflicts, "custom", "  MUSHROOMS")).toBe("event");
    expect(scopeOf(conflicts, "tag", "peanuts")).toBeNull();
  });

  it("is true only for event-scope conflicts", () => {
    expect(
      hasEventConflict([{ kind: "tag", item: "poultry", scope: "you" }]),
    ).toBe(false);
    expect(hasEventConflict(AVOID)).toBe(true);
  });

  it("picks the dish card look: conflict beats mine", () => {
    const you: DishConflict[] = [
      { kind: "tag", item: "poultry", scope: "you" },
    ];
    expect(dishCardClass([])).toBe("dt-dish-card");
    expect(dishCardClass(you)).toBe("dt-dish-card");
    expect(dishCardClass(you, true)).toBe("dt-dish-card is-mine");
    expect(dishCardClass(AVOID, true)).toBe("dt-dish-card is-conflict");
  });
});

describe("editing contains", () => {
  it("toggles tags", () => {
    const on = toggleContainsTag(EMPTY_CONTAINS, "soy");
    expect(on.contains).toEqual(["soy"]);
    expect(toggleContainsTag(on, "soy").contains).toEqual([]);
  });

  it("adds custom text normalized, or ticks the tag it names", () => {
    const a = addContainsCustom(EMPTY_CONTAINS, " Basil ");
    expect(a).toMatchObject({ ok: true, addedAs: "custom", item: "basil" });

    const b = addContainsCustom(EMPTY_CONTAINS, "Eggs");
    expect(b).toMatchObject({ ok: true, addedAs: "tag", item: "eggs" });
    if (b.ok)
      expect(b.value).toEqual({ contains: ["eggs"], containsCustom: [] });
  });

  it("rejects empty, duplicates and already-ticked tags", () => {
    const v: ContainsValue = { contains: ["eggs"], containsCustom: ["basil"] };
    expect(addContainsCustom(v, "  ").ok).toBe(false);
    expect(addContainsCustom(v, "BASIL").ok).toBe(false);
    expect(addContainsCustom(v, "egg").ok).toBe(false);
    expect(addContainsCustom(v, "x".repeat(51)).ok).toBe(false);
  });

  it("removes custom text regardless of case", () => {
    const v: ContainsValue = {
      contains: [],
      containsCustom: ["basil", "mint"],
    };
    expect(removeContainsCustom(v, "Basil").containsCustom).toEqual(["mint"]);
  });
});

describe("createMockRestrictionsApi", () => {
  it("round-trips and sorts like the server", async () => {
    const api = createMockRestrictionsApi(undefined, { delayMs: 0 });
    const saved = await api.save({
      tags: [
        { tag: "sesame", severity: "only_me" },
        { tag: "beef", severity: "whole_event" },
      ],
      custom: [
        { label: "mushrooms", severity: "only_me" },
        { label: "cilantro", severity: "only_me" },
      ],
    });
    // Enum order (beef before sesame), labels A to Z.
    expect(saved.tags.map((t) => t.tag)).toEqual(["beef", "sesame"]);
    expect(saved.custom.map((c) => c.label)).toEqual(["cilantro", "mushrooms"]);
    expect(await api.load()).toEqual(saved);
  });

  it("rejects bodies the server would reject", async () => {
    const api = createMockRestrictionsApi(undefined, { delayMs: 0 });
    await expect(
      api.save({
        tags: [
          { tag: "soy", severity: "only_me" },
          { tag: "soy", severity: "whole_event" },
        ],
        custom: [],
      }),
    ).rejects.toBeInstanceOf(ApiError);
  });
});
