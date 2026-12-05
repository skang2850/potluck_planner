// The − 2 + counter for "how many dishes". The value is a string so the
// box can be empty while typing; the buttons keep it between min and max.
type Props = {
  value: string;
  onChange: (value: string) => void;
  label: string; // what the number counts, e.g. "Dishes needed for Mains"
  name: string; // used in the button labels: "Fewer Mains", "More Mains"
  min?: number;
  max?: number;
};

export function Stepper({
  value,
  onChange,
  label,
  name,
  min = 1,
  max = 99,
}: Props) {
  const n = Number(value);
  const step = (to: number) =>
    onChange(String(Math.min(max, Math.max(min, to))));

  return (
    <div className="stepper">
      <button
        type="button"
        aria-label={`Fewer ${name}`}
        disabled={n <= min}
        onClick={() => step(n - 1)}
      >
        <StepIcon plus={false} />
      </button>
      <input
        aria-label={label}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
      />
      <button
        type="button"
        aria-label={`More ${name}`}
        disabled={n >= max}
        onClick={() => step(n + 1)}
      >
        <StepIcon plus />
      </button>
    </div>
  );
}

function StepIcon({ plus }: { plus: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={plus ? "M5 12h14M12 5v14" : "M5 12h14"} />
    </svg>
  );
}
