// Pure state helpers for the restrictions page. Every function returns a new
// object; nothing here talks to the network.
import {
  CustomRestrictionLabel,
  type FoodTag,
  type MyRestrictions,
  type RestrictionSeverity,
} from "@potluck/shared";
import { tagFromText } from "./foodTags";

// Same shape as GET /api/me/restrictions and the PUT body.
export type Restrictions = MyRestrictions;

export const EMPTY_RESTRICTIONS: Restrictions = { tags: [], custom: [] };

// Matches the .max(30) on PutRestrictionsBody.custom.
export const MAX_CUSTOM = 30;

// ---------------------------------------------------------------------------
// Diet presets. There is no plain "meat" tag, so a preset expands into the
// specific tags. Presets are a UI shortcut only: the server stores tags.
// ---------------------------------------------------------------------------

export type DietPreset = {
  id: string;
  label: string;
  tags: FoodTag[];
  // Presets in the same family are stricter or looser versions of each other
  // (Vegan is stricter than Vegetarian), so the user can switch between them.
  family?: string;
  note?: string;
};

const MEAT: FoodTag[] = ["beef", "pork", "poultry", "other_meat"];

// Same chips, same order as the Figma "Any allergies or diets?" screen.
export const DIET_PRESETS: DietPreset[] = [
  {
    id: "vegetarian",
    label: "Vegetarian",
    family: "plant",
    tags: [...MEAT, "fish", "shellfish", "gelatin"],
  },
  {
    id: "vegan",
    label: "Vegan",
    family: "plant",
    tags: [...MEAT, "fish", "shellfish", "gelatin", "dairy", "eggs", "honey"],
  },
  {
    id: "halal",
    label: "Halal",
    tags: ["pork", "alcohol", "gelatin"],
    note: "Halal flags pork, alcohol and gelatin. Whether meat is halal-certified isn't tracked.",
  },
  {
    id: "kosher",
    label: "Kosher",
    tags: ["pork", "shellfish", "gelatin"],
    note: "Kosher flags pork, shellfish and gelatin. Mixing meat with dairy, and certification, aren't tracked.",
  },
  { id: "gluten_free", label: "Gluten-free", tags: ["gluten"] },
];

// ---------------------------------------------------------------------------
// Tags
// ---------------------------------------------------------------------------

export function hasTag(r: Restrictions, tag: FoodTag): boolean {
  return r.tags.some((t) => t.tag === tag);
}

export function toggleTag(
  r: Restrictions,
  tag: FoodTag,
  severity: RestrictionSeverity = "only_me",
): Restrictions {
  return hasTag(r, tag)
    ? { ...r, tags: r.tags.filter((t) => t.tag !== tag) }
    : { ...r, tags: [...r.tags, { tag, severity }] };
}

export function setTagSeverity(
  r: Restrictions,
  tag: FoodTag,
  severity: RestrictionSeverity,
): Restrictions {
  return {
    ...r,
    tags: r.tags.map((t) => (t.tag === tag ? { ...t, severity } : t)),
  };
}

// ---------------------------------------------------------------------------
// Custom labels
// ---------------------------------------------------------------------------

export type AddCustomResult =
  | { ok: true; value: Restrictions; addedAs: "custom" | "tag"; item: string }
  | { ok: false; error: string };

// Adds free text. Text that names a built-in tag turns that tag on instead.
export function addCustom(
  r: Restrictions,
  text: string,
  severity: RestrictionSeverity = "only_me",
): AddCustomResult {
  const tag = tagFromText(text);
  if (tag) {
    if (hasTag(r, tag))
      return { ok: false, error: "That's already on your list." };
    return {
      ok: true,
      value: toggleTag(r, tag, severity),
      addedAs: "tag",
      item: tag,
    };
  }

  const parsed = CustomRestrictionLabel.safeParse(text);
  if (!parsed.success) {
    const label = text.trim();
    return {
      ok: false,
      error:
        label === "" ? "Type a food first." : "Keep it under 50 characters.",
    };
  }
  const label = parsed.data;
  if (r.custom.some((c) => c.label === label))
    return { ok: false, error: "That's already on your list." };
  if (r.custom.length >= MAX_CUSTOM)
    return {
      ok: false,
      error: `You can add up to ${MAX_CUSTOM} custom foods.`,
    };

  return {
    ok: true,
    value: { ...r, custom: [...r.custom, { label, severity }] },
    addedAs: "custom",
    item: label,
  };
}

export function removeCustom(r: Restrictions, label: string): Restrictions {
  return { ...r, custom: r.custom.filter((c) => c.label !== label) };
}

export function setCustomSeverity(
  r: Restrictions,
  label: string,
  severity: RestrictionSeverity,
): Restrictions {
  return {
    ...r,
    custom: r.custom.map((c) => (c.label === label ? { ...c, severity } : c)),
  };
}

// ---------------------------------------------------------------------------
// Presets
// ---------------------------------------------------------------------------

// Presets aren't stored; they're read back from the tags. A vegan list also
// "covers" Vegetarian and Kosher (all their foods are on it), but only the
// most specific preset counts as selected.

// Every tag of the preset is on.
export function isPresetCovered(r: Restrictions, preset: DietPreset): boolean {
  return preset.tags.every((tag) => hasTag(r, tag));
}

// `big` has every tag of `small`, plus at least one more.
function strictlyContains(big: DietPreset, small: DietPreset): boolean {
  return (
    big.tags.length > small.tags.length &&
    small.tags.every((tag) => big.tags.includes(tag))
  );
}

// Covered presets that no other covered preset contains. What the chips show
// as selected: a vegan list selects Vegan, not also Vegetarian.
export function selectedPresets(
  r: Restrictions,
  presets: DietPreset[] = DIET_PRESETS,
): DietPreset[] {
  const covered = presets.filter((p) => isPresetCovered(r, p));
  return covered.filter(
    (p) => !covered.some((other) => strictlyContains(other, p)),
  );
}

export function isPresetSelected(
  r: Restrictions,
  preset: DietPreset,
  presets: DietPreset[] = DIET_PRESETS,
): boolean {
  return selectedPresets(r, presets).some((p) => p.id === preset.id);
}

// Selected presets that already include every food of `preset`.
export function coveringPresets(
  r: Restrictions,
  preset: DietPreset,
  presets: DietPreset[] = DIET_PRESETS,
): DietPreset[] {
  return selectedPresets(r, presets).filter((p) => strictlyContains(p, preset));
}

// Selected presets that avoid `tag`, e.g. [Vegan] for dairy.
export function dietsAvoiding(
  r: Restrictions,
  tag: FoodTag,
  presets: DietPreset[] = DIET_PRESETS,
): DietPreset[] {
  return selectedPresets(r, presets).filter((p) => p.tags.includes(tag));
}

// The tag is on only because a selected diet avoids it: only_me (a
// whole_event tag was set on purpose, as an allergy). The Allergies tiles
// show these as off, so picking Vegan doesn't look like a dairy allergy.
// The saved data is the same either way.
export function isFromDietOnly(
  r: Restrictions,
  tag: FoodTag,
  presets: DietPreset[] = DIET_PRESETS,
): boolean {
  const entry = r.tags.find((t) => t.tag === tag);
  return (
    entry?.severity === "only_me" && dietsAvoiding(r, tag, presets).length > 0
  );
}

// Removes `tags`, keeping whole_event ones (allergy-level needs the user set
// on purpose, not part of a diet) and any in `keep`.
function dropTags(
  r: Restrictions,
  tags: FoodTag[],
  keep: Set<FoodTag>,
): Restrictions {
  return {
    ...r,
    tags: r.tags.filter(
      (t) =>
        !tags.includes(t.tag) ||
        keep.has(t.tag) ||
        t.severity === "whole_event",
    ),
  };
}

function tagsOf(presets: DietPreset[]): Set<FoodTag> {
  return new Set(presets.flatMap((p) => p.tags));
}

// Chip click.
//   Selected             → turn its tags off, keeping ones another selected
//                          preset needs (dropping Vegetarian keeps Halal's pork).
//   Covered by a stricter preset of the same family
//                        → switch down to it (Vegan → Vegetarian drops dairy,
//                          eggs and honey).
//   Covered otherwise    → nothing to change (a vegetarian list already avoids
//                          everything Kosher does). The page says so.
//   Not covered          → turn its missing tags on as only_me.
export function togglePreset(
  r: Restrictions,
  preset: DietPreset,
  presets: DietPreset[] = DIET_PRESETS,
): Restrictions {
  const selected = selectedPresets(r, presets);

  if (selected.some((p) => p.id === preset.id)) {
    const others = selected.filter((p) => p.id !== preset.id);
    return dropTags(r, preset.tags, tagsOf(others));
  }

  if (isPresetCovered(r, preset)) {
    const stricter = selected.filter(
      (p) =>
        preset.family !== undefined &&
        p.family === preset.family &&
        strictlyContains(p, preset),
    );
    if (stricter.length === 0) return r;
    const others = selected.filter((p) => !stricter.includes(p));
    const extra = [...tagsOf(stricter)].filter((t) => !preset.tags.includes(t));
    return dropTags(r, extra, tagsOf(others));
  }

  const missing = preset.tags.filter((tag) => !hasTag(r, tag));
  return {
    ...r,
    tags: [
      ...r.tags,
      ...missing.map((tag) => ({ tag, severity: "only_me" as const })),
    ],
  };
}

// ---------------------------------------------------------------------------
// Comparing (for "unsaved changes"). Order doesn't matter: the server sorts.
// ---------------------------------------------------------------------------

export function sameRestrictions(a: Restrictions, b: Restrictions): boolean {
  const key = (r: Restrictions) =>
    [
      ...r.tags.map((t) => `t:${t.tag}:${t.severity}`),
      ...r.custom.map((c) => `c:${c.label}:${c.severity}`),
    ]
      .sort()
      .join("|");
  return key(a) === key(b);
}

export function isEmpty(r: Restrictions): boolean {
  return r.tags.length === 0 && r.custom.length === 0;
}
