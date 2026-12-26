// Pure dietary logic: no database, no Express. Routes and hooks load rows,
// convert them with the helpers below, and call these functions.
//
// Rules:
//   - A dish conflicts with a restriction when the restricted item appears in
//     the dish's `contains` (built-in tags) or `containsCustom` (free text,
//     compared trimmed + lowercased).
//   - whole_event: nobody should bring it. Every member sees the conflict,
//     and the dish owner gets notified.
//   - only_me: only the restricted person sees it ("you can't eat this").
//     Nobody else is told, and the owner isn't asked to change the dish.
//   - Anonymous: results say WHAT conflicts, never WHO has the restriction.

import {
  REACH_WARNING_SHARE,
  type DishConflict,
  type DishReach,
  type FoodTag,
  type RestrictionSeverity,
} from "@potluck/shared";

export type RestrictionItem = {
  kind: "tag" | "custom";
  item: string; // a FoodTag value, or a normalized custom label
  severity: RestrictionSeverity;
};

export type MemberRestrictions = {
  userId: number;
  items: RestrictionItem[];
};

export type Dish = {
  claimId: number;
  categoryId: number;
  contains: FoodTag[];
  containsCustom: string[];
};

export type CategorySlots = {
  id: number;
  name: string;
  targetCount: number;
  filledCount: number;
};

export function normalizeLabel(label: string): string {
  return label.trim().toLowerCase();
}

// Builds a member's restriction list from the two database tables' rows.
export function toMemberRestrictions(
  userId: number,
  tags: { tag: FoodTag; severity: RestrictionSeverity }[],
  custom: { label: string; severity: RestrictionSeverity }[],
): MemberRestrictions {
  return {
    userId,
    items: [
      ...tags.map((t) => ({
        kind: "tag" as const,
        item: t.tag,
        severity: t.severity,
      })),
      ...custom.map((c) => ({
        kind: "custom" as const,
        item: normalizeLabel(c.label),
        severity: c.severity,
      })),
    ],
  };
}

// Only what a dish contains; enough for reach and safety checks.
export type DishContents = Pick<Dish, "contains" | "containsCustom">;

// Custom labels can't equal a FoodTag name (the PUT body rejects that), so
// tags and custom labels share one namespace without colliding.
function dishItems(dish: DishContents): Set<string> {
  return new Set<string>([
    ...dish.contains,
    ...dish.containsCustom.map(normalizeLabel),
  ]);
}

function key(kind: string, item: string): string {
  return `${kind}:${item}`;
}

// What one viewer should see on a dish card. Sorted, deduplicated.
// If the same item is both event-wide (someone's whole_event) and the
// viewer's own only_me, it's shown once, as "event".
export function dishConflictsForViewer(
  dish: Dish,
  members: MemberRestrictions[],
  viewerId: number,
): DishConflict[] {
  const items = dishItems(dish);
  const found = new Map<string, DishConflict>();

  for (const member of members) {
    for (const r of member.items) {
      if (!items.has(r.item)) continue;
      let scope: DishConflict["scope"];
      if (r.severity === "whole_event") scope = "event";
      else if (member.userId === viewerId) scope = "you";
      else continue; // someone else's only_me: not the viewer's business

      const k = key(r.kind, r.item);
      if (found.get(k)?.scope === "event") continue;
      found.set(k, { kind: r.kind, item: r.item, scope });
    }
  }
  return sortConflicts([...found.values()]);
}

// Items in this dish that some member marked whole_event.
// This is what the dish owner gets notified about.
export function eventWideConflicts(
  dish: Dish,
  members: MemberRestrictions[],
): Omit<DishConflict, "scope">[] {
  const items = dishItems(dish);
  const found = new Map<string, Omit<DishConflict, "scope">>();
  for (const member of members) {
    for (const r of member.items) {
      if (r.severity === "whole_event" && items.has(r.item)) {
        found.set(key(r.kind, r.item), { kind: r.kind, item: r.item });
      }
    }
  }
  return sortConflicts([...found.values()]);
}

// What the viewer should be warned about when picking a dish, before any dish
// exists: every whole_event item in the event, plus the viewer's own only_me
// items. An item that is both is listed once, as "event".
export function avoidListForViewer(
  members: MemberRestrictions[],
  viewerId: number,
): DishConflict[] {
  const found = new Map<string, DishConflict>();
  for (const member of members) {
    for (const r of member.items) {
      let scope: DishConflict["scope"];
      if (r.severity === "whole_event") scope = "event";
      else if (member.userId === viewerId) scope = "you";
      else continue;

      const k = key(r.kind, r.item);
      if (found.get(k)?.scope === "event") continue;
      found.set(k, { kind: r.kind, item: r.item, scope });
    }
  }
  return sortConflicts([...found.values()]);
}

// Whether a member can eat a dish at all (any severity).
export function isSafeFor(
  dish: DishContents,
  member: MemberRestrictions,
): boolean {
  const items = dishItems(dish);
  return !member.items.some((r) => items.has(r.item));
}

// How many members (the dish's owner included) can eat the dish, and why the
// rest can't. Either severity counts: an only_me restriction still means
// that person won't eat it.
export function dishReach(
  dish: DishContents,
  members: MemberRestrictions[],
): DishReach {
  const items = dishItems(dish);
  const reasons = new Map<string, DishReach["reasons"][number]>();
  let canEat = 0;
  for (const member of members) {
    // Count each item once per person, even if listed twice.
    const hits = new Map<string, RestrictionItem>();
    for (const r of member.items) {
      if (items.has(r.item)) hits.set(key(r.kind, r.item), r);
    }
    if (hits.size === 0) canEat++;
    for (const [k, r] of hits) {
      const entry = reasons.get(k) ?? { kind: r.kind, item: r.item, count: 0 };
      entry.count++;
      reasons.set(k, entry);
    }
  }
  return {
    canEat,
    total: members.length,
    reasons: [...reasons.values()].sort(
      (a, b) => b.count - a.count || a.item.localeCompare(b.item),
    ),
  };
}

export function leavesManyOut(reach: DishReach): boolean {
  return (
    reach.total > 0 &&
    (reach.total - reach.canEat) / reach.total >= REACH_WARNING_SHARE
  );
}

// Categories still short of their target.
export function slotGaps(
  categories: CategorySlots[],
): { categoryId: number; name: string; open: number }[] {
  return categories
    .filter((c) => c.filledCount < c.targetCount)
    .map((c) => ({
      categoryId: c.id,
      name: c.name,
      open: c.targetCount - c.filledCount,
    }));
}

// Categories that have dishes, but none the viewer can eat.
// (Empty categories are already reported by slotGaps.)
export function dietGapsForViewer(
  categories: CategorySlots[],
  dishes: Dish[],
  viewer: MemberRestrictions,
): { categoryId: number; name: string }[] {
  if (viewer.items.length === 0) return [];
  return categories
    .filter((c) => {
      const inCategory = dishes.filter((d) => d.categoryId === c.id);
      return (
        inCategory.length > 0 && !inCategory.some((d) => isSafeFor(d, viewer))
      );
    })
    .map((c) => ({ categoryId: c.id, name: c.name }));
}

function sortConflicts<T extends { kind: string; item: string }>(
  list: T[],
): T[] {
  return list.sort(
    (a, b) => a.kind.localeCompare(b.kind) || a.item.localeCompare(b.item),
  );
}
