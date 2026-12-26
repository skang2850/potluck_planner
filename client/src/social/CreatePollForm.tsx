// "Ask the group": a question and 2 to 6 choices, for one of your dishes
// (POST /api/claims/:claimId/polls). With several dishes, the user picks
// which one first.
import { useId, useRef, useState, type FormEvent } from "react";
import { errorMessage } from "../dietary/api";
import { Chip } from "../dietary/Chip";
import {
  MAX_OPTION,
  MAX_OPTIONS,
  MAX_QUESTION,
  MIN_OPTIONS,
  validatePollDraft,
} from "./polls";
import type { CreatePollBody } from "./types";

type Props = {
  claims: { id: number; dishName: string }[]; // the user's own dishes
  initialClaimId?: number; // which dish starts picked; default the first
  onCreate: (claimId: number, body: CreatePollBody) => Promise<void>;
  onCancel: () => void;
};

type Row = { key: number; text: string };

const EXAMPLES = ["e.g. Lemonade", "e.g. Iced tea"];

export function CreatePollForm({
  claims,
  initialClaimId,
  onCreate,
  onCancel,
}: Props) {
  const [claimId, setClaimId] = useState(initialClaimId ?? claims[0]?.id ?? 0);
  const [question, setQuestion] = useState("");
  const [rows, setRows] = useState<Row[]>([
    { key: 0, text: "" },
    { key: 1, text: "" },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const nextKey = useRef(2);
  const id = useId();

  function setRow(key: number, text: string) {
    setRows((list) => list.map((r) => (r.key === key ? { ...r, text } : r)));
    setError(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const checked = validatePollDraft({
      question,
      options: rows.map((r) => r.text),
    });
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onCreate(claimId, checked.body);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  const dish = claims.find((c) => c.id === claimId);

  return (
    <form
      className="dt dt-card dt-poll-form"
      onSubmit={submit}
      aria-labelledby={`${id}-title`}
    >
      <h3 className="dt-poll-form-title" id={`${id}-title`}>
        Ask the group
      </h3>
      <p className="dt-sub">
        Not sure what to bring? Guests vote, then you pick the winner.
      </p>

      <fieldset className="dt-fieldset" disabled={saving}>
        {claims.length > 1 ? (
          <>
            <legend className="dt-label">For which dish</legend>
            <div className="dt-chipset">
              {claims.map((c) => (
                <Chip
                  key={c.id}
                  tone="orange"
                  pressed={c.id === claimId}
                  onClick={() => setClaimId(c.id)}
                >
                  {c.dishName}
                </Chip>
              ))}
            </div>
          </>
        ) : (
          <p className="dt-poll-for">For {dish?.dishName}</p>
        )}

        <label className="dt-label dt-poll-gap" htmlFor={`${id}-q`}>
          Question{" "}
          <span className="dt-req" aria-hidden="true">
            *
          </span>
        </label>
        <input
          id={`${id}-q`}
          className="dt-input"
          value={question}
          onChange={(e) => {
            setQuestion(e.target.value);
            setError(null);
          }}
          placeholder="e.g. Which drink should I bring?"
          aria-required="true"
          maxLength={MAX_QUESTION + 20}
          autoFocus
        />

        <p className="dt-label dt-poll-gap" id={`${id}-choices`}>
          Choices{" "}
          <span className="dt-req" aria-hidden="true">
            *
          </span>{" "}
          <span className="dt-label-note">at least two options</span>
        </p>
        <div role="group" aria-labelledby={`${id}-choices`}>
          {rows.map((row, i) => (
            <div key={row.key} className="dt-poll-row">
              <input
                className="dt-input"
                aria-label={`Choice ${i + 1}`}
                value={row.text}
                onChange={(e) => setRow(row.key, e.target.value)}
                placeholder={EXAMPLES[i] ?? `Choice ${i + 1}`}
                maxLength={MAX_OPTION + 20}
              />
              {rows.length > MIN_OPTIONS && (
                <button
                  type="button"
                  className="dt-x"
                  aria-label={`Remove choice ${i + 1}`}
                  onClick={() =>
                    setRows((list) => list.filter((r) => r.key !== row.key))
                  }
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
        {rows.length < MAX_OPTIONS && (
          <button
            type="button"
            className="dt-link"
            onClick={() =>
              setRows((list) => [...list, { key: nextKey.current++, text: "" }])
            }
          >
            + Add a choice
          </button>
        )}
      </fieldset>

      {error && (
        <p className="dt-err" role="alert">
          {error}
        </p>
      )}
      <div className="dt-footer">
        <button
          type="button"
          className="dt-btn secondary"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </button>
        <button type="submit" className="dt-btn primary" disabled={saving}>
          {saving ? "Starting…" : "Start poll"}
        </button>
      </div>
    </form>
  );
}
