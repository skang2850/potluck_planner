// The polls for one dish, shown inside its card on the menu. The dish's
// owner also gets "Ask the group" to start one.
import { AlertIcon } from "../dietary/Chip";
import { CreatePollForm } from "./CreatePollForm";
import { PollCard } from "./PollCard";
import { sortPolls } from "./polls";
import type { PollDetail } from "./types";
import type { PollsState } from "./usePolls";
import "../dietary/dietary.css";
import "./social.css";

type Props = {
  claim: { id: number; dishName: string };
  state: PollsState; // the event's polls, from usePolls
  canStart: boolean; // the viewer owns the dish and the event isn't cancelled
  asking: boolean; // the "Ask the group" form is open
  onAsk: (open: boolean) => void;
  // The owner tapped "Bring <winner>": rename the dish.
  onUseWinner?: (poll: PollDetail, label: string) => void;
};

export function DishPolls({
  claim,
  state,
  canStart,
  asking,
  onAsk,
  onUseWinner,
}: Props) {
  const polls = sortPolls(
    (state.polls ?? []).filter((p) => p.claimId === claim.id),
  );

  if (polls.length === 0 && !canStart) return null;

  return (
    <div className="dt dish-polls">
      {polls.map((poll) => (
        <PollCard
          key={poll.id}
          poll={poll}
          showDish={false}
          busy={state.busyId === poll.id}
          onVote={(optionId) => state.vote(poll, optionId)}
          onClose={() => state.close(poll)}
          onDelete={() => state.remove(poll)}
          onUseWinner={
            onUseWinner ? (label) => onUseWinner(poll, label) : undefined
          }
        />
      ))}

      {canStart &&
        (asking ? (
          <CreatePollForm
            claims={[claim]}
            onCreate={async (claimId, body) => {
              await state.create(claimId, body);
              onAsk(false);
            }}
            onCancel={() => onAsk(false)}
          />
        ) : (
          <button
            type="button"
            className="dt-link dish-ask"
            onClick={() => onAsk(true)}
          >
            {polls.length > 0
              ? "+ Ask another question"
              : "Not sure? Ask the group"}
          </button>
        ))}
    </div>
  );
}

// Shown once above the menu when a vote, close or delete failed.
export function PollsNotice({ state }: { state: PollsState }) {
  const message =
    state.notice ??
    (state.polls === null && state.loadError
      ? `Couldn't load polls. ${state.loadError}`
      : null);
  if (!message) return null;
  return (
    <div className="dt">
      <div className="dt-alert red" role="alert">
        <AlertIcon />
        <p>{message}</p>
      </div>
    </div>
  );
}
