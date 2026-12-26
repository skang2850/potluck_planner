// In-memory stand-ins for the notification and poll endpoints, for previews
// and tests. They follow the rules in types.ts: only the claim owner may
// close or delete a poll, and closed polls take no votes.
import { ApiError } from "../dietary/api";
import type { NotificationsApi, PollsApi } from "./api";
import { newestFirst } from "./notifications";
import { validatePollDraft } from "./polls";
import type { NotificationItem, PollDetail } from "./types";

type MockOptions = { delayMs?: number };

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export type MockNotificationsApi = NotificationsApi & {
  // What a server trigger would do: add an unread notification now.
  push(n: Pick<NotificationItem, "message" | "eventId" | "eventName">): void;
};

export function createMockNotificationsApi(
  initial: NotificationItem[] = [],
  { delayMs = 250 }: MockOptions = {},
): MockNotificationsApi {
  const stored = structuredClone(initial);
  let nextId = Math.max(0, ...stored.map((n) => n.id)) + 1;
  return {
    async list() {
      await wait(delayMs);
      return structuredClone(newestFirst(stored));
    },
    async markRead(id) {
      await wait(delayMs);
      const found = stored.find((n) => n.id === id);
      if (!found) throw new ApiError(404, "Notification not found");
      found.isRead = true;
      return structuredClone(found);
    },
    push(n) {
      stored.push({
        ...n,
        id: nextId++,
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    },
  };
}

// ---------------------------------------------------------------------------
// Polls
// ---------------------------------------------------------------------------

// What the mock knows about a claim, to fill in new polls.
export type MockClaim = {
  dishName: string;
  ownerName: string;
  isMine: boolean;
};

export function createMockPollsApi(
  initial: PollDetail[] = [],
  {
    delayMs = 250,
    claim = () => undefined,
  }: MockOptions & { claim?: (claimId: number) => MockClaim | undefined } = {},
): PollsApi {
  let stored = structuredClone(initial);
  let nextPollId = Math.max(0, ...stored.map((p) => p.id)) + 1;
  let nextOptionId =
    Math.max(0, ...stored.flatMap((p) => p.options.map((o) => o.id))) + 1;

  // A copy with current claim details, like the server's join (the dish may
  // have been renamed since the poll started).
  function fresh(poll: PollDetail): PollDetail {
    return structuredClone({ ...poll, ...claim(poll.claimId) });
  }

  function find(pollId: number): PollDetail {
    const poll = stored.find((p) => p.id === pollId);
    if (!poll) throw new ApiError(404, "Poll not found");
    return poll;
  }

  return {
    async list() {
      await wait(delayMs);
      return stored.map(fresh);
    },
    async create(claimId, body) {
      await wait(delayMs);
      const owner = claim(claimId);
      if (!owner) throw new ApiError(404, "Dish not found");
      if (!owner.isMine)
        throw new ApiError(403, "Only the dish's owner can start a poll.");
      const checked = validatePollDraft(body);
      if (!checked.ok) throw new ApiError(400, checked.error);
      const poll: PollDetail = {
        id: nextPollId++,
        claimId,
        ...owner,
        question: checked.body.question,
        closed: false,
        options: checked.body.options.map((label) => ({
          id: nextOptionId++,
          label,
          votes: 0,
        })),
        myVote: null,
      };
      stored.push(poll);
      return fresh(poll);
    },
    async vote(pollId, optionId) {
      await wait(delayMs);
      const poll = find(pollId);
      if (poll.closed) throw new ApiError(409, "This poll is closed.");
      if (!poll.options.some((o) => o.id === optionId))
        throw new ApiError(400, "That choice isn't in this poll.");
      for (const o of poll.options) {
        if (o.id === poll.myVote) o.votes -= 1;
        if (o.id === optionId) o.votes += 1;
      }
      poll.myVote = optionId;
      return fresh(poll);
    },
    async close(pollId) {
      await wait(delayMs);
      const poll = find(pollId);
      if (!poll.isMine)
        throw new ApiError(403, "Only the dish's owner can close this poll.");
      poll.closed = true;
      return fresh(poll);
    },
    async remove(pollId) {
      await wait(delayMs);
      const poll = find(pollId);
      if (!poll.isMine)
        throw new ApiError(403, "Only the dish's owner can delete this poll.");
      stored = stored.filter((p) => p.id !== pollId);
    },
  };
}
