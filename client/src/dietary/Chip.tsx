// Pill-shaped toggle used across the dietary screens (Figma: allergy, diet
// and "Contains" chips). Selected chips get a ✓ and a tinted fill:
//   tone "red":   foods to avoid / foods a dish contains
//   tone "green": diets
//   tone "orange": picking one of several (which dish a poll is for)
import type { ReactNode } from "react";

type ChipProps = {
  pressed: boolean;
  onClick: () => void;
  tone?: "red" | "green" | "orange";
  title?: string;
  children: ReactNode;
};

export function Chip({
  pressed,
  onClick,
  tone = "red",
  title,
  children,
}: ChipProps) {
  return (
    <button
      type="button"
      className={`dt-chip tone-${tone}`}
      aria-pressed={pressed}
      title={title}
      onClick={onClick}
    >
      {pressed && (
        <span className="dt-check" aria-hidden="true">
          ✓
        </span>
      )}
      {children}
    </button>
  );
}

// A selected free-text item, shown as a chip with a remove button.
export function RemovableChip({
  label,
  onRemove,
}: {
  label: string;
  onRemove: () => void;
}) {
  return (
    <span className="dt-chip tone-red is-on">
      <span className="dt-check" aria-hidden="true">
        ✓
      </span>
      {label}
      <button
        type="button"
        className="dt-x"
        aria-label={`Remove ${label}`}
        onClick={onRemove}
      >
        ×
      </button>
    </span>
  );
}

// The round "!" used in alerts and conflict lines.
export function AlertIcon({ tone = "red" }: { tone?: "red" | "amber" }) {
  return (
    <span className={`dt-icon tone-${tone}`} aria-hidden="true">
      !
    </span>
  );
}
