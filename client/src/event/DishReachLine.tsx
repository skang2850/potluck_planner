import { REACH_WARNING_SHARE, type DishReach } from "@potluck/shared";
import { itemLabel } from "../dietary/foodTags";

// "6 of 8 people can eat this · Can't: Dairy (2), Gluten (1)".
// Only the dish's owner and hosts get `reach` from the server, so other
// guests never see these counts. Turns amber once the dish leaves out
// REACH_WARNING_SHARE of the event, owner included: the same line that
// notifies the owner.
export function DishReachLine({
  reach,
  prefix = "",
}: {
  reach: DishReach;
  prefix?: string; // e.g. "If you bring this: "
}) {
  if (reach.total === 0) return null;
  const cant = reach.total - reach.canEat;
  const many = cant / reach.total >= REACH_WARNING_SHARE;
  const reasons = reach.reasons
    .map((r) => `${itemLabel(r.kind, r.item)} (${r.count})`)
    .join(", ");

  return (
    <p className={`dish-notes ${many ? "heads-up" : "muted"}`}>
      {prefix}
      {cant === 0
        ? `All ${reach.total} people can eat this`
        : `${reach.canEat} of ${reach.total} people can eat this`}
      {reasons && ` · Can't: ${reasons}`}
    </p>
  );
}
