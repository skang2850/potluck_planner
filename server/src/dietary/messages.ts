// Pure helpers for dietary notifications: which items are new, and the text
// sent to a dish owner. Anonymous: messages name foods, never people.

import type { DishReach, MyRestrictions } from "@potluck/shared";
import type { RestrictionItem } from "./conflicts.js";

// "tree_nuts" → "tree nuts". Custom labels are already plain text.
export function itemName(item: Pick<RestrictionItem, "kind" | "item">): string {
  return item.kind === "tag" ? item.item.replaceAll("_", " ") : item.item;
}

// "a", "a and b", "a, b and c".
export function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

// The notification a dish owner gets when their dish contains something a
// guest asked the whole event to avoid. The same text for every trigger, so
// an identical unread notification can be skipped instead of repeated.
export function conflictMessage(
  eventName: string,
  dishName: string,
  items: Pick<RestrictionItem, "kind" | "item">[],
): string {
  const names = joinList(items.map(itemName));
  const pronoun = items.length === 1 ? "it" : "them";
  return (
    `A guest at ${eventName} asked the whole event to avoid ${names}. ` +
    `Your dish "${dishName}" contains ${pronoun}. Please consider bringing something else.`
  );
}

// The notification a dish owner gets when their dish first leaves out at
// least REACH_WARNING_SHARE of the event. Names foods, never people.
export function reachMessage(
  eventName: string,
  dishName: string,
  reach: DishReach,
): string {
  const cant = reach.total - reach.canEat;
  const names = joinList(reach.reasons.map(itemName));
  return (
    `${cant} of ${reach.total} people at ${eventName} can't eat your dish ` +
    `"${dishName}" (it has ${names}). Consider a swap, or bring a labeled alternative too.`
  );
}

// whole_event items in `after` that weren't whole_event in `before`. Only these
// trigger notifications when someone edits their restrictions, so re-saving
// an unchanged list doesn't notify anyone again.
export function newWholeEventItems(
  before: MyRestrictions,
  after: MyRestrictions,
): Omit<RestrictionItem, "severity">[] {
  const had = new Set([
    ...before.tags
      .filter((t) => t.severity === "whole_event")
      .map((t) => `tag:${t.tag}`),
    ...before.custom
      .filter((c) => c.severity === "whole_event")
      .map((c) => `custom:${c.label}`),
  ]);
  return [
    ...after.tags
      .filter((t) => t.severity === "whole_event" && !had.has(`tag:${t.tag}`))
      .map((t) => ({ kind: "tag" as const, item: t.tag })),
    ...after.custom
      .filter(
        (c) => c.severity === "whole_event" && !had.has(`custom:${c.label}`),
      )
      .map((c) => ({ kind: "custom" as const, item: c.label })),
  ];
}
