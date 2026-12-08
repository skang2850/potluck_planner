type Props = {
  label: string;
  pressed: boolean;
  title?: string;
  onClick?: () => void; // left out for typed-in foods, which have the ×
  onRemove?: () => void;
};

// Pill for "I also don't eat". Picked pills are orange. No ⚠ badge here:
// these are diet and preference foods, so only the guest who avoids them is
// warned; asking the whole event is for allergies.
export function FoodChip({ label, pressed, title, onClick, onRemove }: Props) {
  return (
    <span className="food-chip" data-on={pressed}>
      {onClick ? (
        <button
          type="button"
          className="food-chip-main"
          aria-pressed={pressed}
          title={title}
          onClick={onClick}
        >
          {label}
        </button>
      ) : (
        <span className="food-chip-main" title={title}>
          {label}
        </span>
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
