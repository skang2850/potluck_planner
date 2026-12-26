// What goes inside a dish card under the dish name (Figma board): a pill for
// every food the dish contains, then a red "Conflicts with…" line when it
// has something the whole event avoids, or an amber line when the viewer
// avoids something in it themselves.
// `conflicts` is the dish's entry from GET /api/events/:id/dietary-summary.
// Give the card itself the conflict look with dishCardClass() from
// conflicts.ts.
import type { DishConflict, FoodTag } from "@potluck/shared";
import { freeName, itemLabel, joinList } from "./foodTags";
import { scopeOf } from "./conflicts";
import { AlertIcon } from "./Chip";
import "./dietary.css";

type Props = {
  contains: FoodTag[];
  containsCustom: string[];
  conflicts: DishConflict[];
};

export function DishDietaryTags({
  contains,
  containsCustom,
  conflicts,
}: Props) {
  const items = [
    ...contains.map((item) => ({ kind: "tag" as const, item })),
    ...containsCustom.map((item) => ({ kind: "custom" as const, item })),
  ];
  const lower = (list: DishConflict[]) =>
    list.map((c) => itemLabel(c.kind, c.item).toLowerCase());
  const event = conflicts.filter((c) => c.scope === "event");
  const mine = conflicts.filter((c) => c.scope === "you");

  if (items.length === 0 && conflicts.length === 0) return null;

  const eventFree =
    event.length === 1 ? freeName(event[0].kind, event[0].item) : null;

  return (
    <div className="dt dt-dish-tags">
      {items.length > 0 && (
        <ul className="dt-pills" aria-label="Contains">
          {items.map(({ kind, item }) => {
            const flagged = scopeOf(conflicts, kind, item) === "event";
            return (
              <li
                key={`${kind}:${item}`}
                className={`dt-pill${flagged ? " is-conflict" : ""}`}
              >
                {itemLabel(kind, item)}
              </li>
            );
          })}
        </ul>
      )}
      {event.length > 0 && (
        <div className="dt-line red">
          <AlertIcon />
          {eventFree
            ? `Conflicts with a guest's ${eventFree} request`
            : `Conflicts with a guest's request to avoid ${joinList(lower(event))}`}
        </div>
      )}
      {mine.length > 0 && (
        <div className="dt-line amber">
          <AlertIcon tone="amber" />
          Contains {joinList(lower(mine))}: not safe for you
        </div>
      )}
    </div>
  );
}
