// Every poll in one event, with the actions on them. Used by the event
// page's menu (each dish shows its own polls) and by PollsPanel.
//
// Votes show at once and are sent in the background; if the server says no,
// the list reloads. Refreshes every `refreshMs` so others' votes come in.
import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "../dietary/api";
import { pollsApi, type PollsApi } from "./api";
import { applyVote, replacePoll } from "./polls";
import type { CreatePollBody, PollDetail } from "./types";
import { usePolling } from "./usePolling";

export type PollsState = ReturnType<typeof usePolls>;

// `api` defaults to the real endpoints. Pass a stable object.
export function usePolls(
  eventId: number,
  api: PollsApi = pollsApi,
  refreshMs = 30_000,
) {
  const [polls, setPolls] = useState<PollDetail[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  // Requests in flight. A refresh then would undo a vote shown early.
  const pending = useRef(0);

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

  return {
    polls,
    loadError,
    notice,
    busyId,
    load,
    vote(poll: PollDetail, optionId: number) {
      const next = applyVote(poll, optionId);
      if (next === poll) return;
      void mutate(poll.id, () => api.vote(poll.id, optionId), next);
    },
    close(poll: PollDetail) {
      void mutate(poll.id, () => api.close(poll.id));
    },
    remove(poll: PollDetail) {
      void mutate(poll.id, async () => {
        await api.remove(poll.id);
        return null;
      });
    },
    // Throws on failure, so the form can show the error.
    async create(claimId: number, body: CreatePollBody) {
      const poll = await api.create(claimId, body);
      setPolls((list) => replacePoll(list ?? [], poll));
      return poll;
    },
  };
}
