// Pure helpers for polls: checking a new poll, counting votes, and updating
// a poll locally before the server answers. No React, so they're unit-tested.
import type { CreatePollBody, PollDetail } from "./types";

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;
export const MAX_QUESTION = 200;
export const MAX_OPTION = 60;

export type PollDraft = { question: string; options: string[] };

export const EMPTY_DRAFT: PollDraft = { question: "", options: ["", ""] };

function tidy(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

// Blank choices are dropped, so an unused empty row doesn't block the form.
export function validatePollDraft(
  draft: PollDraft,
): { ok: true; body: CreatePollBody } | { ok: false; error: string } {
  const question = tidy(draft.question);
  if (!question) return { ok: false, error: "Write a question first." };
  if (question.length > MAX_QUESTION)
    return {
      ok: false,
      error: `Keep the question under ${MAX_QUESTION} characters.`,
    };

  const options = draft.options.map(tidy).filter(Boolean);
  const long = options.find((o) => o.length > MAX_OPTION);
  if (long)
    return {
      ok: false,
      error: `Keep each choice under ${MAX_OPTION} characters.`,
    };
  const seen = new Set<string>();
  for (const option of options) {
    const key = option.toLowerCase();
    if (seen.has(key))
      return { ok: false, error: `"${option}" is listed twice.` };
    seen.add(key);
  }
  if (options.length < MIN_OPTIONS)
    return { ok: false, error: "Add at least two choices." };
  if (options.length > MAX_OPTIONS)
    return { ok: false, error: `Up to ${MAX_OPTIONS} choices.` };

  return { ok: true, body: { question, options } };
}

export function totalVotes(poll: PollDetail): number {
  return poll.options.reduce((sum, o) => sum + o.votes, 0);
}

export function percent(votes: number, total: number): number {
  return total > 0 ? Math.round((votes / total) * 100) : 0;
}

// Ids of the options with the most votes. Empty when nobody has voted.
export function leaders(poll: PollDetail): number[] {
  const most = Math.max(0, ...poll.options.map((o) => o.votes));
  if (most === 0) return [];
  return poll.options.filter((o) => o.votes === most).map((o) => o.id);
}

// The single most-voted option, or null on a tie or no votes.
export function winner(poll: PollDetail) {
  const top = leaders(poll);
  return top.length === 1
    ? (poll.options.find((o) => o.id === top[0]) ?? null)
    : null;
}

// One line under the options.
export function resultLine(poll: PollDetail): string {
  const total = totalVotes(poll);
  const votes = `${total} vote${total === 1 ? "" : "s"}`;
  if (!poll.closed) return total === 0 ? "No votes yet" : votes;
  if (total === 0) return "Closed with no votes";
  const top = poll.options.filter((o) => leaders(poll).includes(o.id));
  if (top.length === 1) return `Closed · ${top[0].label} won · ${votes}`;
  return `Closed · tie between ${top.map((o) => o.label).join(" and ")}`;
}

// The caller's vote, applied locally (moves an earlier vote). Returns the
// same object when nothing changes, e.g. on a closed poll.
export function applyVote(poll: PollDetail, optionId: number): PollDetail {
  if (poll.closed || poll.myVote === optionId) return poll;
  if (!poll.options.some((o) => o.id === optionId)) return poll;
  return {
    ...poll,
    myVote: optionId,
    options: poll.options.map((o) => ({
      ...o,
      votes:
        o.votes + (o.id === optionId ? 1 : 0) - (o.id === poll.myVote ? 1 : 0),
    })),
  };
}

// Open polls first, newest first within each group.
export function sortPolls(list: PollDetail[]): PollDetail[] {
  return [...list].sort(
    (a, b) => Number(a.closed) - Number(b.closed) || b.id - a.id,
  );
}

export function replacePoll(
  list: PollDetail[],
  poll: PollDetail,
): PollDetail[] {
  return list.some((p) => p.id === poll.id)
    ? list.map((p) => (p.id === poll.id ? poll : p))
    : [...list, poll];
}
