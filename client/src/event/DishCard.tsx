import type { ReactNode } from "react";
import type { ClaimDetail, DishConflict, DishReach } from "@potluck/shared";
import { Button } from "../components/Button";
import { DishDietaryTags, dishCardClass } from "../dietary";
import { isUndecided } from "./pollDish";
import { DishReachLine } from "./DishReachLine";

type Props = {
  claim: ClaimDetail;
  ownerName: string;
  isMine: boolean;
  conflicts: DishConflict[];
  reach?: DishReach; // only sent to the dish's owner and hosts
  canEdit: boolean; // the dish's owner or a host
  onEdit: () => void;
  onRemove: () => void;
  children?: ReactNode; // the dish's polls
};

export function DishCard({
  claim,
  ownerName,
  isMine,
  conflicts,
  reach,
  canEdit,
  onEdit,
  onRemove,
  children,
}: Props) {
  return (
    <article className={dishCardClass(conflicts, isMine)}>
      <h4>
        {claim.dishName}{" "}
        <span className="muted">· {isMine ? "You" : ownerName}</span>
      </h4>
      {claim.notes && <p className="dish-notes">{claim.notes}</p>}
      {claim.ingredients.length > 0 && (
        <p className="dish-notes muted">
          {`Ingredients: ${claim.ingredients.join(", ")}`}
        </p>
      )}
      <DishDietaryTags
        contains={claim.contains}
        containsCustom={claim.containsCustom}
        conflicts={conflicts}
      />
      {/* An undecided dish has nothing to count yet. */}
      {reach && !isUndecided(claim.dishName, ownerName) && (
        <DishReachLine reach={reach} />
      )}
      {canEdit && (
        <div className="row dish-actions">
          <Button
            variant="link"
            aria-label={`Edit ${claim.dishName}`}
            onClick={onEdit}
          >
            Edit
          </Button>
          <Button
            variant="link"
            aria-label={`Remove ${claim.dishName}`}
            onClick={onRemove}
          >
            Remove
          </Button>
        </div>
      )}
      {children}
    </article>
  );
}
