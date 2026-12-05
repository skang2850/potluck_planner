import { AvoidBadge } from "./AvoidBadge";

type Props = {
  label: string;
  pressed: boolean;
  wholeEvent: boolean;
  title?: string;
  onClick: () => void;
  onRemove?: () => void;
  onToggleWholeEvent: () => void;
};

// Pill for "Other foods". Picked pills are orange and get the ⚠ badge.
// The page decides what a tap does, as with FoodTile.
export function FoodChip({
  label,
  pressed,
  wholeEvent,
  title,
  onClick,
  onRemove,
  onToggleWholeEvent,
}: Props) {
  return (
    <span className="food-chip" data-on={pressed}>
      <button
        type="button"
        className="food-chip-main"
        aria-pressed={pressed}
        title={title}
        onClick={onClick}
      >
        {label}
      </button>
      {pressed && (
        <AvoidBadge
          label={label}
          on={wholeEvent}
          onToggle={onToggleWholeEvent}
        />
      )}
      {onRemove && (
        <button
          type="button"
          className="food-chip-x"
          aria-label={`Remove ${label}`}
          onClick={onRemove}
        >
          ×
        </button>
      )}
    </span>
  );
}
