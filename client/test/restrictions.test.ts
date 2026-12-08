import { describe, expect, it } from "vitest";
import { FoodTag } from "@potluck/shared";
import {
  DIET_PRESETS,
  EMPTY_RESTRICTIONS,
  MAX_CUSTOM,
  addCustom,
  coveringPresets,
  dietsAvoiding,
  hasTag,
  isFromDietOnly,
  isPresetCovered,
  sameRestrictions,
  selectedPresets,
  setTagSeverity,
  togglePreset,
  toggleTag,
  type DietPreset,
  type Restrictions,
} from "../src/dietary/restrictions";
import {
  ALLERGY_TAGS,
  ALL_FOOD_TAGS,
  CONTAINS_ORDER,
  OTHER_FOOD_TAGS,
  capitalize,
  freeName,
  itemLabel,
  joinList,
  tagFromText,
} from "../src/dietary/foodTags";

const preset = (id: string): DietPreset =>
  DIET_PRESETS.find((p) => p.id === id)!;
const VEGETARIAN = preset("vegetarian");
const VEGAN = preset("vegan");
const HALAL = preset("halal");
const KOSHER = preset("kosher");
const GLUTEN_FREE = preset("gluten_free");

const tags = (r: Restrictions) => r.tags.map((t) => t.tag).sort();
const selectedIds = (r: Restrictions) => selectedPresets(r).map((p) => p.id);

describe("food tag catalogue", () => {
  it("puts every FoodTag in exactly one chip row", () => {
    const rows = [...ALLERGY_TAGS, ...OTHER_FOOD_TAGS];
    expect([...rows].sort()).toEqual([...FoodTag.options].sort());
    expect(new Set(rows).size).toBe(rows.length);
  });

  it("offers every FoodTag once in the Contains picker", () => {
    expect([...CONTAINS_ORDER].sort()).toEqual([...FoodTag.options].sort());
    expect(new Set(CONTAINS_ORDER).size).toBe(CONTAINS_ORDER.length);
  });

  it("has the Figma's diet chips, in order", () => {
    expect(DIET_PRESETS.map((p) => p.label)).toEqual([
      "Vegetarian",
      "Vegan",
      "Halal",
      "Kosher",
      "Gluten-free",
    ]);
  });

  it("matches seed.ts's vegetarian list", () => {
    expect([...VEGETARIAN.tags].sort()).toEqual(
      [
        "beef",
        "pork",
        "poultry",
        "other_meat",
        "fish",
        "shellfish",
        "gelatin",
      ].sort(),
    );
  });

  it("only uses real tags in presets", () => {
    for (const p of DIET_PRESETS)
      for (const t of p.tags) expect(ALL_FOOD_TAGS).toContain(t);
  });
});

describe("tagFromText", () => {
  it("recognises values, labels and singulars, ignoring case and spaces", () => {
    expect(tagFromText("tree_nuts")).toBe("tree_nuts");
    expect(tagFromText("  Tree   Nuts ")).toBe("tree_nuts");
    expect(tagFromText("Tree nut")).toBe("tree_nuts");
    expect(tagFromText("peanut")).toBe("peanuts");
    expect(tagFromText("EGG")).toBe("eggs");
    expect(tagFromText("Other meat")).toBe("other_meat");
  });

  it("returns null for anything else", () => {
    expect(tagFromText("mushrooms")).toBeNull();
    expect(tagFromText("")).toBeNull();
    expect(tagFromText("nuts")).toBeNull();
  });
});

describe("labels", () => {
  it("formats tags and custom labels", () => {
    expect(itemLabel("tag", "tree_nuts")).toBe("Tree nuts");
    expect(itemLabel("custom", "mushrooms")).toBe("Mushrooms");
  });

  it("names a food-free event when there's a natural word for it", () => {
    expect(freeName("tag", "peanuts")).toBe("peanut-free");
    expect(freeName("tag", "tree_nuts")).toBe("tree-nut-free");
    expect(freeName("tag", "other_meat")).toBeNull();
    expect(freeName("custom", "mushrooms")).toBeNull();
    expect(capitalize("peanut-free")).toBe("Peanut-free");
  });

  it("joins lists in plain English", () => {
    expect(joinList([])).toBe("");
    expect(joinList(["a"])).toBe("a");
    expect(joinList(["a", "b"])).toBe("a and b");
    expect(joinList(["a", "b", "c"])).toBe("a, b and c");
  });
});

describe("toggleTag / setTagSeverity", () => {
  it("adds as only_me, removes on second toggle", () => {
    const on = toggleTag(EMPTY_RESTRICTIONS, "peanuts");
    expect(on.tags).toEqual([{ tag: "peanuts", severity: "only_me" }]);
    expect(toggleTag(on, "peanuts").tags).toEqual([]);
  });

  it("changes severity without touching other tags", () => {
    const r = toggleTag(toggleTag(EMPTY_RESTRICTIONS, "peanuts"), "soy");
    const next = setTagSeverity(r, "peanuts", "whole_event");
    expect(next.tags).toEqual([
      { tag: "peanuts", severity: "whole_event" },
      { tag: "soy", severity: "only_me" },
    ]);
  });
});

describe("addCustom", () => {
  it("stores free text trimmed and lowercased", () => {
    const result = addCustom(EMPTY_RESTRICTIONS, "  Mushrooms ");
    expect(result).toMatchObject({
      ok: true,
      addedAs: "custom",
      item: "mushrooms",
    });
    if (result.ok)
      expect(result.value.custom).toEqual([
        { label: "mushrooms", severity: "only_me" },
      ]);
  });

  it("turns on the built-in tag when the text names one", () => {
    const result = addCustom(EMPTY_RESTRICTIONS, "Peanut");
    expect(result).toMatchObject({ ok: true, addedAs: "tag", item: "peanuts" });
    if (result.ok) {
      expect(hasTag(result.value, "peanuts")).toBe(true);
      expect(result.value.custom).toEqual([]);
    }
  });

  it("rejects empty, too long, duplicate, and over the limit", () => {
    expect(addCustom(EMPTY_RESTRICTIONS, "   ").ok).toBe(false);
    expect(addCustom(EMPTY_RESTRICTIONS, "x".repeat(51)).ok).toBe(false);

    const withOne: Restrictions = {
      tags: [{ tag: "peanuts", severity: "only_me" }],
      custom: [{ label: "mushrooms", severity: "only_me" }],
    };
    expect(addCustom(withOne, "MUSHROOMS").ok).toBe(false);
    expect(addCustom(withOne, "peanuts").ok).toBe(false);

    const full: Restrictions = {
      tags: [],
      custom: Array.from({ length: MAX_CUSTOM }, (_, i) => ({
        label: `food ${i}`,
        severity: "only_me" as const,
      })),
    };
    expect(addCustom(full, "one more").ok).toBe(false);
  });
});

describe("presets", () => {
  it("applies a preset as only_me and selects it", () => {
    const r = togglePreset(EMPTY_RESTRICTIONS, VEGETARIAN);
    expect(tags(r)).toEqual([...VEGETARIAN.tags].sort());
    expect(r.tags.every((t) => t.severity === "only_me")).toBe(true);
    expect(selectedIds(r)).toEqual(["vegetarian"]);
  });

  it("keeps an existing tag's severity when applying", () => {
    const r0 = setTagSeverity(
      toggleTag(EMPTY_RESTRICTIONS, "shellfish"),
      "shellfish",
      "whole_event",
    );
    const r = togglePreset(r0, VEGETARIAN);
    expect(r.tags.find((t) => t.tag === "shellfish")?.severity).toBe(
      "whole_event",
    );
  });

  it("selects only the most specific covered preset", () => {
    const vegan = togglePreset(EMPTY_RESTRICTIONS, VEGAN);
    expect(isPresetCovered(vegan, VEGETARIAN)).toBe(true);
    // Kosher is covered too, but Vegan contains it.
    expect(isPresetCovered(vegan, KOSHER)).toBe(true);
    expect(selectedIds(vegan)).toEqual(["vegan"]);
  });

  it("switches down from Vegan to Vegetarian", () => {
    const vegan = togglePreset(EMPTY_RESTRICTIONS, VEGAN);
    const r = togglePreset(vegan, VEGETARIAN);
    expect(tags(r)).toEqual([...VEGETARIAN.tags].sort());
    expect(selectedIds(r)).toEqual(["vegetarian"]);
  });

  it("does nothing for a preset another family already covers", () => {
    // Vegetarian avoids everything Kosher does, and they aren't the same
    // family, so there's nothing to switch down to. The page explains.
    const veg = togglePreset(EMPTY_RESTRICTIONS, VEGETARIAN);
    expect(togglePreset(veg, KOSHER)).toBe(veg);
    expect(coveringPresets(veg, KOSHER).map((p) => p.id)).toEqual([
      "vegetarian",
    ]);
  });

  it("adds Kosher's tags when nothing covers it", () => {
    const r = togglePreset(EMPTY_RESTRICTIONS, KOSHER);
    expect(tags(r)).toEqual(["gelatin", "pork", "shellfish"]);
    expect(selectedIds(r)).toEqual(["kosher"]);
    expect(coveringPresets(r, KOSHER)).toEqual([]);
  });

  it("turning a preset off keeps tags another selected preset needs", () => {
    const both = togglePreset(
      togglePreset(EMPTY_RESTRICTIONS, VEGETARIAN),
      HALAL,
    );
    expect(selectedIds(both).sort()).toEqual(["halal", "vegetarian"]);
    const r = togglePreset(both, VEGETARIAN);
    expect(tags(r)).toEqual(["alcohol", "gelatin", "pork"]);
    expect(selectedIds(r)).toEqual(["halal"]);
  });

  it("turning a preset off keeps whole_event tags", () => {
    const veg = togglePreset(EMPTY_RESTRICTIONS, VEGETARIAN);
    const allergic = setTagSeverity(veg, "shellfish", "whole_event");
    const r = togglePreset(allergic, VEGETARIAN);
    expect(r.tags).toEqual([{ tag: "shellfish", severity: "whole_event" }]);
  });

  it("leaves unrelated tags and custom labels alone", () => {
    const r0: Restrictions = {
      tags: [{ tag: "sesame", severity: "only_me" }],
      custom: [{ label: "cilantro", severity: "only_me" }],
    };
    const r = togglePreset(togglePreset(r0, GLUTEN_FREE), GLUTEN_FREE);
    expect(sameRestrictions(r, r0)).toBe(true);
  });
});

describe("isFromDietOnly", () => {
  it("marks only_me tags a selected diet avoids", () => {
    const vegan = togglePreset(EMPTY_RESTRICTIONS, VEGAN);
    expect(isFromDietOnly(vegan, "dairy")).toBe(true);
    expect(dietsAvoiding(vegan, "dairy").map((p) => p.id)).toEqual(["vegan"]);
    expect(isFromDietOnly(vegan, "peanuts")).toBe(false);
  });

  it("doesn't mark whole_event tags: those are allergies", () => {
    const vegan = togglePreset(EMPTY_RESTRICTIONS, VEGAN);
    const allergic = setTagSeverity(vegan, "dairy", "whole_event");
    expect(isFromDietOnly(allergic, "dairy")).toBe(false);
  });

  it("doesn't mark a tag when its diet isn't fully selected", () => {
    const r = toggleTag(EMPTY_RESTRICTIONS, "dairy");
    expect(isFromDietOnly(r, "dairy")).toBe(false);
  });
});

describe("sameRestrictions", () => {
  it("ignores order but not severity", () => {
    const a: Restrictions = {
      tags: [
        { tag: "soy", severity: "only_me" },
        { tag: "eggs", severity: "only_me" },
      ],
      custom: [],
    };
    const b: Restrictions = { tags: [...a.tags].reverse(), custom: [] };
    expect(sameRestrictions(a, b)).toBe(true);
    expect(sameRestrictions(a, setTagSeverity(b, "soy", "whole_event"))).toBe(
      false,
    );
  });
});
