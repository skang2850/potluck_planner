// "Polls" section listing every poll in the event, open ones first, plus
// "Start a poll" for guests who have claimed a dish. The event page shows
// polls under each dish instead (DishPolls); this is used by the preview.
//
//   <PollsPanel
//     eventId={event.id}
//     myClaims={myClaims.map((c) => ({ id: c.id, dishName: c.dishName }))}
//     onUseWinner={(poll, label) => renameClaim(poll.claimId, label)}
//   />
import { useId, useState } from "react";
import { AlertIcon } from "../dietary/Chip";
import { type PollsApi } from "./api";
import { CreatePollForm } from "./CreatePollForm";
import { PollCard } from "./PollCard";
import { sortPolls } from "./polls";
import type { PollDetail } from "./types";
import { usePolls } from "./usePolls";
import "../dietary/dietary.css";
import "./social.css";

type Props = {
  eventId: number;
  // The viewer's own dishes in this event; polls hang off a dish.
  myClaims: { id: number; dishName: string }[];
  // Defaults to the real endpoints. Pass a stable object.
  api?: PollsApi;
  refreshMs?: number;
  // The owner tapped "Bring <winner>": rename the dish (PATCH the claim).
  onUseWinner?: (poll: PollDetail, label: string) => void;
  // Opens "Ask the group" for this dish (one of myClaims), e.g. right after
  // the guest claimed a spot with "Let the group decide". onStartDone runs
  // when that form is sent or cancelled.
  startFor?: number;
  onStartDone?: () => void;
};

export function PollsPanel({
  eventId,
  myClaims,
  api,
  refreshMs,
  onUseWinner,
  startFor,
  onStartDone,
}: Props) {
  const state = usePolls(eventId, api, refreshMs);
  const { polls, loadError, notice, busyId } = state;
  const [creating, setCreating] = useState(false);
  const id = useId();

  const showForm = creating || startFor !== undefined;
  function stopCreating() {
    setCreating(false);
    onStartDone?.();
  }

  return (
    <section className="dt dt-polls" aria-labelledby={`${id}-title`}>
      <div className="dt-polls-head">
        <div>
          <h2 className="dt-polls-title" id={`${id}-title`}>
            Polls
          </h2>
          <p className="dt-sub">Help each other decide what to bring.</p>
        </div>
        {myClaims.length > 0 && !showForm && (
          <button
            type="button"
            className="dt-btn secondary sm"
            onClick={() => setCreating(true)}
          >
            + Start a poll
          </button>
        )}
      </div>

      {showForm && (
        <CreatePollForm
          key={startFor ?? "new"}
          claims={myClaims}
          initialClaimId={startFor}
          onCreate={async (claimId, body) => {
            await state.create(claimId, body);
            stopCreating();
          }}
          onCancel={stopCreating}
        />
      )}

      {notice && (
        <div className="dt-alert red" role="alert">
          <AlertIcon />
          <p>{notice}</p>
        </div>
      )}

      {polls === null ? (
        loadError ? (
          <div className="dt-alert red" role="alert">
            <AlertIcon />
            <p>
              Couldn't load polls. {loadError}{" "}
              <button
                type="button"
                className="dt-link"
                onClick={() => void state.load()}
              >
                Try again
              </button>
            </p>
          </div>
        ) : (
          <p className="dt-polls-empty">Loading polls…</p>
        )
      ) : polls.length === 0 ? (
        !showForm && (
          <p className="dt-polls-empty">
            {myClaims.length > 0
              ? "No polls yet. Not sure which drink or dessert to bring? Ask the group."
              : "No polls yet. Not sure what to bring? Save a spot with + and let the group vote."}
          </p>
        )
      ) : (
        <div className="dt-poll-list">
          {sortPolls(polls).map((poll) => (
            <PollCard
              key={poll.id}
              poll={poll}
              busy={busyId === poll.id}
              onVote={(optionId) => state.vote(poll, optionId)}
              onClose={() => state.close(poll)}
              onDelete={() => state.remove(poll)}
              onUseWinner={
                onUseWinner ? (label) => onUseWinner(poll, label) : undefined
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}
