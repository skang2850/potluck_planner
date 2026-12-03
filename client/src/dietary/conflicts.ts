// Client-side conflict helpers for the claim form and dish cards.
//
// Conflicts for SAVED dishes come from GET /api/events/:id/dietary-summary
// (computed on the server, per viewer). A dish that is still being typed has
// no server result, so the claim form checks the draft here against an
// "avoid list": the same DishConflict shape, one entry per item the viewer
// should be warned about:
//   scope "event": someone in the event marked it whole_event
//   scope "you":   the viewer's own only_me restriction
// The list names foods, never people, so sending it to the browser keeps
// restrictions anonymous. (Proposed addition to the dietary-summary response;
// not in the API yet.)
import type { DishConflict, FoodTag } from "@potluck/shared";
import { normalizeLabel, tagFromText } from "./foodTags";

// What a claim says it contains. Matches the claims table's two arrays.
export type ContainsValue = {
  contains: FoodTag[];
  containsCustom: string[];
};

export const EMPTY_CONTAINS: ContainsValue = {
  contains: [],
  containsCustom: [],
};

const MAX_LABEL = 50;

// ---------------------------------------------------------------------------
// Editing a ContainsValue
// ---------------------------------------------------------------------------

export function toggleContainsTag(
  value: ContainsValue,
  tag: FoodTag,
): ContainsValue {
  return value.contains.includes(tag)
    ? { ...value, contains: value.contains.filter((t) => t !== tag) }
    : { ...value, contains: [...value.contains, tag] };
}

export type AddContainsResult =
  | { ok: true; value: ContainsValue; addedAs: "tag" | "custom"; item: string }
  | { ok: false; error: string };

// Free text that names a built-in tag ticks the tag instead.
export function addContainsCustom(
  value: ContainsValue,
  text: string,
): AddContainsResult {
  const tag = tagFromText(text);
  if (tag) {
    if (value.contains.includes(tag))
      return { ok: false, error: "Already ticked above." };
    return {
      ok: true,
      value: toggleContainsTag(value, tag),
      addedAs: "tag",
      item: tag,
    };
  }
  const label = normalizeLabel(text);
  if (label === "") return { ok: false, error: "Type an ingredient first." };
  if (label.length > MAX_LABEL)
    return { ok: false, error: "Keep it under 50 characters." };
  if (value.containsCustom.map(normalizeLabel).includes(label))
    return { ok: false, error: "Already listed." };
  return {
    ok: true,
    value: { ...value, containsCustom: [...value.containsCustom, label] },
    addedAs: "custom",
    item: label,
  };
}

export function removeContainsCustom(
  value: ContainsValue,
  label: string,
): ContainsValue {
  const target = normalizeLabel(label);
  return {
    ...value,
    containsCustom: value.containsCustom.filter(
      (c) => normalizeLabel(c) !== target,
    ),
  };
}

// ---------------------------------------------------------------------------
// Matching against an avoid list
// ---------------------------------------------------------------------------

function key(kind: string, item: string): string {
  return `${kind}:${item}`;
}

// Conflicts between a draft dish and the avoid list. Deduplicated (an item
// that is both "event" and "you" is reported once, as "event") and sorted by
// kind then item, like the server's dishConflictsForViewer.
export function draftConflicts(
  draft: ContainsValue,
  avoid: DishConflict[],
): DishConflict[] {
  const tags = new Set<string>(draft.contains);
  const custom = new Set(draft.containsCustom.map(normalizeLabel));
  const found = new Map<string, DishConflict>();
  for (const a of avoid) {
    const item = a.kind === "custom" ? normalizeLabel(a.item) : a.item;
    const hit = a.kind === "tag" ? tags.has(item) : custom.has(item);
    if (!hit) continue;
    const k = key(a.kind, item);
    if (found.get(k)?.scope === "event") continue;
    found.set(k, { kind: a.kind, item, scope: a.scope });
  }
  return [...found.values()].sort(
    (a, b) => a.kind.localeCompare(b.kind) || a.item.localeCompare(b.item),
  );
}

// The scope an item is flagged with, or null. For colouring chips and pills.
export function scopeOf(
  conflicts: DishConflict[],
  kind: DishConflict["kind"],
  item: string,
): DishConflict["scope"] | null {
  const target = kind === "custom" ? normalizeLabel(item) : item;
  let scope: DishConflict["scope"] | null = null;
  for (const c of conflicts) {
    if (c.kind !== kind || c.item !== target) continue;
    if (c.scope === "event") return "event";
    scope = "you";
  }
  return scope;
}

// True when a dish has something the whole event must avoid. The claim form
// can use this to block saving; dish cards to draw a red border.
export function hasEventConflict(conflicts: DishConflict[]): boolean {
  return conflicts.some((c) => c.scope === "event");
}

// Class names for a dish card in the Figma style (styles in dietary.css):
// pink with a red border on an event conflict, orange-tinted for your own dish.
export function dishCardClass(
  conflicts: DishConflict[],
  isMine = false,
): string {
  if (hasEventConflict(conflicts)) return "dt-dish-card is-conflict";
  return isMine ? "dt-dish-card is-mine" : "dt-dish-card";
}
