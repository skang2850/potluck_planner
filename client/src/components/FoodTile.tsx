import type { FoodTag } from "@potluck/shared";
import { AvoidBadge } from "./AvoidBadge";
import { FoodIcon } from "./foodIcons";

type Props = {
  tag: FoodTag;
  label: string;
  pressed: boolean;
  wholeEvent: boolean;
  title?: string;
  onClick: () => void;
  onToggleWholeEvent: () => void;
};

// A food icon in a circle with its name, for picking allergies. Hovering
// draws a "no" slash; selecting keeps it and shows the ⚠ badge in the
// circle's corner (solid red = the whole event is asked to avoid it).
// The page decides what a tap does: off → only me → whole event → off.
export function FoodTile({
  tag,
  label,
  pressed,
  wholeEvent,
  title,
  onClick,
  onToggleWholeEvent,
}: Props) {
  return (
    <div className="food-tile">
      <button
        type="button"
        className="food-tile-main"
        aria-pressed={pressed}
        title={title}
        onClick={onClick}
      >
        <FoodIcon tag={tag} />
        <span>{label}</span>
      </button>
      {pressed && (
        <AvoidBadge
          label={label}
          on={wholeEvent}
          onToggle={onToggleWholeEvent}
        />
      )}
    </div>
  );
}
