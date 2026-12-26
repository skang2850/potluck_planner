// Alert in the Claim a dish drawer, shown once the dish contains something
// the whole event avoids. Pair with hasEventConflict() to block the claim
// button. Renders nothing otherwise.
//
// The Figma also shows an amber "Heads up: 1 guest is lactose intolerant
// (mild)" for other guests' personal needs. The backend keeps those private
// (only_me is never shown to others), so there's no data for it.
import type { DishConflict } from "@potluck/shared";
import { freeName, itemLabel, joinList } from "./foodTags";
import { draftConflicts, type ContainsValue } from "./conflicts";
import { AlertIcon } from "./Chip";
import "./dietary.css";

type Props = {
  value: ContainsValue;
  avoid: DishConflict[];
};

export function DishConflictWarning({ value, avoid }: Props) {
  const clashes = draftConflicts(value, avoid).filter(
    (c) => c.scope === "event",
  );
  if (clashes.length === 0) return null;

  const one = clashes.length === 1;
  const free = one ? freeName(clashes[0].kind, clashes[0].item) : null;
  const names = joinList(
    clashes.map((c) => itemLabel(c.kind, c.item).toLowerCase()),
  );

  return (
    <div className="dt dt-alert red" role="alert">
      <AlertIcon />
      <div>
        <b className="dt-alert-title">
          {free ? `This event is ${free}` : `This event avoids ${names}`}
        </b>
        <p>
          A guest needs {one ? "it" : "them"} kept off the menu. Remove{" "}
          {one ? "it" : "them"} from your dish, or pick another dish.
        </p>
      </div>
    </div>
  );
}
