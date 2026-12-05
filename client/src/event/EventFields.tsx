import { useId } from "react";
import { Field, TextAreaField } from "../components/Field";
import type { EventDraft } from "./eventDraft";

type Props = { value: EventDraft; onChange: (value: EventDraft) => void };

// Shared by "Create event" and the host's "Edit event" drawer.
export function EventFields({ value, onChange }: Props) {
  const id = useId();
  // `start` is "YYYY-MM-DDTHH:mm"; the date and the time get separate boxes.
  const [date = "", time = ""] = value.start.split("T");
  const setStart = (d: string, t: string) =>
    onChange({ ...value, start: d || t ? `${d}T${t}` : "" });

  return (
    <>
      <Field
        label="Event name"
        value={value.name}
        onChange={(e) => onChange({ ...value, name: e.target.value })}
        placeholder="e.g. Friendsgiving"
        required
        pattern=".*\S.*"
      />
      <div className="field">
        <span id={`${id}-when`}>When</span>
        <div className="joined" role="group" aria-labelledby={`${id}-when`}>
          <input
            type="date"
            aria-label="Date"
            value={date}
            onChange={(e) => setStart(e.target.value, time)}
            required
          />
          <input
            type="time"
            aria-label="Time"
            value={time}
            onChange={(e) => setStart(date, e.target.value)}
            required
          />
        </div>
      </div>
      <Field
        label="Location"
        value={value.location}
        onChange={(e) => onChange({ ...value, location: e.target.value })}
        placeholder="Only guests who join can see this"
      />
      <TextAreaField
        label="Description"
        value={value.description}
        onChange={(e) => onChange({ ...value, description: e.target.value })}
        placeholder="Optional: theme, parking, what to wear…"
      />
    </>
  );
}
