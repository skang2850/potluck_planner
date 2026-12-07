import { REACH_WARNING_SHARE, type DishReach } from "@potluck/shared";
import { itemLabel } from "../dietary/foodTags";

// "3 of 8 people can't eat this (dairy: 2, gluten: 1)", or "Everyone can
// eat this". Leads with who's left out, since that's what the owner can fix.
// Only the dish's owner and hosts get `reach` from the server, so other
// guests never see these counts. Turns amber once the dish leaves out
// REACH_WARNING_SHARE of the event, owner included: the same line that
// notifies the owner.
export function DishReachLine({ reach }: { reach: DishReach }) {
  if (reach.total === 0) return null;
  const cant = reach.total - reach.canEat;
  if (cant === 0) {
    return <p className="dish-notes muted">Everyone can eat this</p>;
  }

  const many = cant / reach.total >= REACH_WARNING_SHARE;
  const people = reach.total === 1 ? "person" : "people";
  const reasons = reach.reasons
    .map((r) => `${itemLabel(r.kind, r.item).toLowerCase()}: ${r.count}`)
    .join(", ");

  return (
    <p className={`dish-notes ${many ? "heads-up" : "muted"}`}>
      {`${cant} of ${reach.total} ${people} can't eat this`}
      {reasons && ` (${reasons})`}
    </p>
  );
}
