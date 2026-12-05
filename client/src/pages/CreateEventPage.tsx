import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { createCategory, createEvent } from "../api";
import { Button } from "../components/Button";
import { ErrorText } from "../components/ErrorText";
import { errorMessage } from "../dietary/api";
import { EventFields } from "../event/EventFields";
import { EMPTY_EVENT, type EventDraft } from "../event/eventDraft";
import { useSubmit } from "../hooks/useSubmit";

// One dot color per category row, from the palette, repeating.
const CATEGORY_COLORS = [
  "var(--crusta)",
  "var(--tangerine)",
  "var(--apple-blossom)",
  "var(--bluewood)",
  "var(--green)",
];

// Suggested menu; the host can change it before creating the event.
const DEFAULT_CATEGORIES = [
  { name: "Mains", target: "2" },
  { name: "Sides", target: "2" },
  { name: "Desserts", target: "1" },
  { name: "Drinks", target: "1" },
];

export function CreateEventPage() {
  const navigate = useNavigate();
  const { busy, error, run } = useSubmit();
  const [draft, setDraft] = useState<EventDraft>(EMPTY_EVENT);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);

  // The server rejects duplicate names, ignoring case. Catch them before saving.
  const names = categories.map((c) => c.name.trim().toLowerCase());
  const hasDuplicates = new Set(names).size !== names.length;

  function editCategory(
    index: number,
    change: Partial<(typeof categories)[0]>,
  ) {
    setCategories((list) =>
      list.map((c, i) => (i === index ? { ...c, ...change } : c)),
    );
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void run(async () => {
      const event = await createEvent({
        name: draft.name.trim(),
        description: draft.description.trim() || undefined,
        location: draft.location.trim() || undefined,
        startTime: new Date(draft.start).toISOString(),
      });

      // The event exists now, so go to its page even if a category fails;
      // staying here would invite a second, duplicate event.
      let notice: string | undefined;
      try {
        // One at a time, so they keep this order on the event page.
        for (const c of categories) {
          await createCategory(event.id, {
            name: c.name.trim(),
            targetCount: Number(c.target),
          });
        }
      } catch (err) {
        notice = `Your event was created, but some categories weren't: ${errorMessage(err)} Add the missing ones below.`;
      }
      navigate(`/events/${event.id}`, { replace: true, state: { notice } });
    });
  }

  const setTarget = (index: number, n: number) =>
    editCategory(index, { target: String(Math.min(99, Math.max(1, n))) });

  return (
    <form
      className="card narrow stack soft-form create-event"
      onSubmit={handleSubmit}
    >
      <div className="form-head">
        <h1>Create an event</h1>
        <button
          type="button"
          className="icon-btn"
          aria-label="Cancel"
          onClick={() => navigate("/")}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6 6 18"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>

      <EventFields value={draft} onChange={setDraft} />

      <fieldset className="field">
        <legend>What should people bring?</legend>
        <div className="panel stack">
          <div className="category-head muted" aria-hidden="true">
            <span>Category</span>
            <span>How many</span>
          </div>
          {categories.map((c, i) => (
            <div className="category-row" key={i}>
              <div className="cat-name">
                <span
                  className="cat-dot"
                  style={{
                    background: CATEGORY_COLORS[i % CATEGORY_COLORS.length],
                  }}
                  aria-hidden="true"
                />
                <input
                  aria-label={`Category ${i + 1} name`}
                  placeholder="e.g. Snacks"
                  value={c.name}
                  onChange={(e) => editCategory(i, { name: e.target.value })}
                  required
                  pattern=".*\S.*"
                />
              </div>
              <div className="stepper">
                <button
                  type="button"
                  aria-label={`Fewer ${c.name || `category ${i + 1}`}`}
                  disabled={Number(c.target) <= 1}
                  onClick={() => setTarget(i, Number(c.target) - 1)}
                >
                  <StepIcon plus={false} />
                </button>
                <input
                  aria-label={`Dishes needed for ${c.name || `category ${i + 1}`}`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={99}
                  value={c.target}
                  onChange={(e) => editCategory(i, { target: e.target.value })}
                  required
                />
                <button
                  type="button"
                  aria-label={`More ${c.name || `category ${i + 1}`}`}
                  disabled={Number(c.target) >= 99}
                  onClick={() => setTarget(i, Number(c.target) + 1)}
                >
                  <StepIcon plus />
                </button>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Remove ${c.name || `category ${i + 1}`}`}
                onClick={() =>
                  setCategories((list) => list.filter((_, j) => j !== i))
                }
              >
                <svg
                  viewBox="0 0 24 24"
                  width="16"
                  height="16"
                  aria-hidden="true"
                >
                  <path
                    d="M6 6l12 12M18 6 6 18"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
          ))}
          <button
            type="button"
            className="add-row"
            onClick={() =>
              setCategories((list) => [...list, { name: "", target: "1" }])
            }
          >
            <span aria-hidden="true">+</span> Add category
          </button>
        </div>
      </fieldset>

      <ErrorText>
        {hasDuplicates ? "Each category needs a different name." : error}
      </ErrorText>
      <div className="row end form-foot">
        <Button variant="secondary" onClick={() => navigate("/")}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy || hasDuplicates}>
          {busy ? "Creating…" : "Create event"}
        </Button>
      </div>
    </form>
  );
}

// Outlined circle with a − or + inside, for the "how many" stepper.
function StepIcon({ plus }: { plus: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="26"
      height="26"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10.2" />
      <path d={plus ? "M7.5 12h9M12 7.5v9" : "M7.5 12h9"} />
    </svg>
  );
}
