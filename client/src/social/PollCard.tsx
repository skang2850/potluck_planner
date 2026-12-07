// One poll: the question, a bar per choice that you tap to vote (tap another
// to change your vote), and counts. The dish's owner can close or delete it;
// once closed with a clear winner, "Bring Lemonade" hands the label back so
// the page can rename the dish (hidden once the dish has that name).
import { useId, useState } from "react";
import { leaders, percent, resultLine, totalVotes, winner } from "./polls";
import type { PollDetail } from "./types";

type Props = {
  poll: PollDetail;
  busy?: boolean;
  onVote: (optionId: number) => void;
  onClose: () => void;
  onDelete: () => void;
  // Shown to the owner on a closed poll with a single winner.
  onUseWinner?: (label: string) => void;
  // Off when the poll sits inside its own dish's card.
  showDish?: boolean;
};

export function PollCard({
  poll,
  showDish = true,
  busy = false,
  onVote,
  onClose,
  onDelete,
  onUseWinner,
}: Props) {
  const [confirming, setConfirming] = useState(false);
  const id = useId();
  const total = totalVotes(poll);
  const top = new Set(leaders(poll));
  const won = poll.closed ? winner(poll) : null;

  return (
    <article
      className={`dt dt-poll${poll.closed ? " is-closed" : ""}`}
      aria-labelledby={`${id}-q`}
    >
      <div className="dt-poll-head">
        <div>
          {showDish && (
            <p className="dt-poll-for">
              For {poll.dishName} · {poll.isMine ? "You" : poll.ownerName}
            </p>
          )}
          <h3 className="dt-poll-q" id={`${id}-q`}>
            {poll.question}
          </h3>
        </div>
        {poll.closed && <span className="dt-poll-tag">Closed</span>}
      </div>

      <ul className="dt-poll-options">
        {poll.options.map((o) => {
          const pct = percent(o.votes, total);
          const mine = poll.myVote === o.id;
          const lead = poll.closed && top.has(o.id);
          return (
            <li key={o.id}>
              <button
                type="button"
                className={`dt-poll-option${lead ? " is-top" : ""}`}
                aria-pressed={mine}
                disabled={poll.closed || busy}
                onClick={() => onVote(o.id)}
              >
                <span
                  className="dt-poll-fill"
                  style={{ width: `${pct}%` }}
                  aria-hidden="true"
                />
                <span className="dt-poll-label">
                  {mine && (
                    <span className="dt-check" aria-hidden="true">
                      ✓
                    </span>
                  )}
                  {o.label}
                  {lead && (
                    <span className="dt-poll-win">
                      {top.size > 1 ? "Tied" : "Winner"}
                    </span>
                  )}
                </span>
                <span className="dt-poll-count">
                  {o.votes} · {pct}%
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="dt-poll-foot">
        <span className="dt-poll-total" role="status">
          {resultLine(poll)}
          {!poll.closed &&
            poll.myVote === null &&
            total > 0 &&
            " · tap to vote"}
        </span>
        {poll.isMine &&
          (confirming ? (
            <span className="dt-poll-confirm">
              Delete this poll?
              <button
                type="button"
                className="dt-btn danger sm"
                disabled={busy}
                onClick={onDelete}
              >
                Delete
              </button>
              <button
                type="button"
                className="dt-btn ghost sm"
                onClick={() => setConfirming(false)}
              >
                Keep
              </button>
            </span>
          ) : (
            <span className="dt-poll-actions">
              {won && onUseWinner && won.label !== poll.dishName && (
                <button
                  type="button"
                  className="dt-btn primary sm"
                  disabled={busy}
                  onClick={() => onUseWinner(won.label)}
                >
                  Bring {won.label}
                </button>
              )}
              {!poll.closed && (
                <button
                  type="button"
                  className="dt-btn secondary sm"
                  disabled={busy}
                  onClick={onClose}
                >
                  Close poll
                </button>
              )}
              <button
                type="button"
                className="dt-btn ghost sm"
                disabled={busy}
                onClick={() => setConfirming(true)}
              >
                Delete
              </button>
            </span>
          ))}
      </div>
    </article>
  );
}
