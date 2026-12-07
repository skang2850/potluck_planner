import type { ClaimDetail, DishConflict } from "@potluck/shared";
import { Button } from "../components/Button";
import { DishDietaryTags, dishCardClass } from "../dietary";

type Props = {
  claim: ClaimDetail;
  ownerName: string;
  isMine: boolean;
  conflicts: DishConflict[];
  canEdit: boolean; // the dish's owner or a host
  onEdit: () => void;
  onRemove: () => void;
};

export function DishCard({
  claim,
  ownerName,
  isMine,
  conflicts,
  canEdit,
  onEdit,
  onRemove,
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
          Ingredients:
          {claim.ingredients.join(", ")}
        </p>
      )}
      <DishDietaryTags
        contains={claim.contains}
        containsCustom={claim.containsCustom}
        conflicts={conflicts}
      />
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
    </article>
  );
}
