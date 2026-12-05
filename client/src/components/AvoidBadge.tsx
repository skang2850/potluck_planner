// The small ⚠ button on a picked food. Filled red = the whole event is asked
// to avoid it; outline = only this user is warned.
export function AvoidBadge({
  label,
  on,
  onToggle,
}: {
  label: string;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="avoid-badge"
      aria-pressed={on}
      aria-label={`Ask everyone to avoid ${label.toLowerCase()}`}
      title={
        on ? "Everyone is asked to avoid this" : "Ask everyone to avoid this"
      }
      onClick={onToggle}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path
          className="avoid-badge-shape"
          d="M10.3 3.9a2 2 0 0 1 3.4 0l8.1 14a2 2 0 0 1-1.7 3H3.9a2 2 0 0 1-1.7-3z"
        />
        <path className="avoid-badge-mark" d="M12 9v4.5M12 17h.01" />
      </svg>
    </button>
  );
}
