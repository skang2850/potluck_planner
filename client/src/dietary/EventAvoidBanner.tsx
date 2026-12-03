// Banner across the top of the event board (Figma: "Peanut-free event").
// Lists the foods someone asked the whole event to avoid; never who asked.
// Takes the same avoid list as DishConflictWarning and renders nothing when
// nothing is event-wide.
import type { DishConflict } from "@potluck/shared";
import { capitalize, freeName, itemLabel, joinList } from "./foodTags";
import { AlertIcon } from "./Chip";
import "./dietary.css";

export function EventAvoidBanner({ avoid }: { avoid: DishConflict[] }) {
  const items = avoid.filter((a) => a.scope === "event");
  if (items.length === 0) return null;

  const one = items.length === 1;
  const free = one ? freeName(items[0].kind, items[0].item) : null;
  const names = joinList(
    items.map((a) => itemLabel(a.kind, a.item).toLowerCase()),
  );

  return (
    <div className="dt dt-alert red dt-banner" role="note">
      <AlertIcon />
      <p>
        <b className="dt-alert-title">
          {free ? `${capitalize(free)} event` : "Some foods are off the menu"}
        </b>{" "}
        A guest asked the whole event to avoid {names}. Please don't bring
        anything containing {one ? "it" : "them"}.
      </p>
    </div>
  );
}
