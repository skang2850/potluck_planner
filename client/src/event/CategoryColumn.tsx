import { useId, useState, type ReactNode } from "react";
import type { CategoryDetail } from "@potluck/shared";
import { Button } from "../components/Button";

type Props = {
  category: CategoryDetail;
  nothingForMe: boolean; // it has dishes, but none the viewer can eat
  onClaim?: () => void; // left out when the event is cancelled
  onEdit?: () => void; // hosts only
  children: ReactNode; // the dish cards
};

// One category of the menu as a row that opens like an accordion: the name,
// "1 of 2" and a progress bar; clicking it (or its ⌄) shows the dishes and
// the + to claim one.
export function CategoryColumn({
  category,
  nothingForMe,
  onClaim,
  onEdit,
  children,
}: Props) {
  const { name, filledCount, targetCount } = category;
  const open = targetCount - filledCount;
  const [expanded, setExpanded] = useState(false);
  const bodyId = useId();

  return (
    <section
      className={`card column acc${expanded ? " is-open" : ""}`}
      aria-label={name}
    >
      <div className="acc-head">
        <button
          type="button"
          className="acc-toggle"
          aria-expanded={expanded}
          aria-controls={bodyId}
          onClick={() => setExpanded((x) => !x)}
        >
          <h3 className="acc-title">{name}</h3>
          {/* "1 of 2" sits on top of its progress bar. */}
          <span className="acc-progress">
            <span className="muted">
              {filledCount} of {targetCount}
            </span>
            <span
              className="progress"
              data-level={
                filledCount === 0
                  ? "empty"
                  : filledCount >= targetCount
                    ? "full"
                    : "some"
              }
              aria-hidden="true"
            >
              {/* At 0 the CSS gives it a small red stub instead. */}
              <span
                style={
                  filledCount > 0
                    ? {
                        width: `${Math.min(100, (filledCount / targetCount) * 100)}%`,
                      }
                    : undefined
                }
              />
            </span>
          </span>
          <svg
            className="acc-chevron"
            viewBox="0 0 24 24"
            width="20"
            height="20"
            aria-hidden="true"
          >
            <path
              d="M6 9l6 6 6-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        {onEdit && (
          <Button variant="link" aria-label={`Edit ${name}`} onClick={onEdit}>
            Edit
          </Button>
        )}
      </div>

      {/* Stays in the page so it can slide open; inert while closed. */}
      <div className="acc-body" id={bodyId} inert={!expanded}>
        <div className="acc-inner">
          {nothingForMe && (
            <p className="heads-up">Nothing here fits your diet yet.</p>
          )}
          {children}
          {onClaim && (
            <button
              type="button"
              className="claim-btn"
              aria-label={`Claim a dish in ${name}${open > 0 ? ` (${open} open)` : ""}`}
              title="Claim a dish"
              onClick={onClaim}
            >
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                aria-hidden="true"
              >
                <path
                  d="M12 5v14M5 12h14"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
