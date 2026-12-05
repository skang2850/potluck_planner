// "Polls" section for the event page: every poll in the event, open ones
// first, plus "Start a poll" for guests who have claimed a dish.
//
//   <PollsPanel
//     eventId={event.id}
//     myClaims={myClaims.map((c) => ({ id: c.id, dishName: c.dishName }))}
//     onUseWinner={(poll, label) => renameClaim(poll.claimId, label)}
//   />
//
// Votes show at once and are sent in the background; if the server says no,
// the list reloads. Refreshes every `refreshMs` so others' votes come in.
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { errorMessage } from "../dietary/api";
import { AlertIcon } from "../dietary/Chip";
import { pollsApi, type PollsApi } from "./api";
import { CreatePollForm } from "./CreatePollForm";
import { PollCard } from "./PollCard";
import { applyVote, replacePoll, sortPolls } from "./polls";
import type { CreatePollBody, PollDetail } from "./types";
import { usePolling } from "./usePolling";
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
  api = pollsApi,
  refreshMs = 30_000,
  onUseWinner,
  startFor,
  onStartDone,
}: Props) {
  const [polls, setPolls] = useState<PollDetail[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  // Requests in flight. A refresh then would undo a vote shown early.
  const pending = useRef(0);
  const id = useId();

  const load = useCallback(
    () =>
      pending.current > 0
        ? Promise.resolve()
        : api.list(eventId).then(
            (list) => {
              if (pending.current === 0) setPolls(list);
              setLoadError(null);
            },
            (err: unknown) => setLoadError(errorMessage(err)),
          ),
    [api, eventId],
  );

  useEffect(() => {
    void load();
  }, [load]);
  usePolling(() => void load(), refreshMs);

  async function mutate(
    pollId: number,
    action: () => Promise<PollDetail | null>,
    early?: PollDetail,
  ) {
    pending.current += 1;
    setNotice(null);
    setBusyId(pollId);
    if (early) setPolls((list) => list && replacePoll(list, early));
    let failed = false;
    try {
      const result = await action();
      setPolls(
        (list) =>
          list &&
          (result
            ? replacePoll(list, result)
            : list.filter((p) => p.id !== pollId)),
      );
    } catch (err) {
      failed = true;
      setNotice(errorMessage(err));
    } finally {
      pending.current -= 1;
      setBusyId(null);
    }
    if (failed) void load();
  }

  function vote(poll: PollDetail, optionId: number) {
    const next = applyVote(poll, optionId);
    if (next === poll) return;
    void mutate(poll.id, () => api.vote(poll.id, optionId), next);
  }

  async function create(claimId: number, body: CreatePollBody) {
    const poll = await api.create(claimId, body);
    setPolls((list) => replacePoll(list ?? [], poll));
    stopCreating();
  }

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
          onCreate={create}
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
                onClick={() => void load()}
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
              onVote={(optionId) => vote(poll, optionId)}
              onClose={() => void mutate(poll.id, () => api.close(poll.id))}
              onDelete={() =>
                void mutate(poll.id, async () => {
                  await api.remove(poll.id);
                  return null;
                })
              }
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
