import { describe, expect, it } from "vitest";
import {
  EMPTY_DRAFT,
  MAX_OPTIONS,
  applyVote,
  leaders,
  percent,
  replacePoll,
  resultLine,
  sortPolls,
  totalVotes,
  validatePollDraft,
  winner,
} from "../src/social/polls";
import { createMockPollsApi } from "../src/social/mockApi";
import { ApiError } from "../src/dietary/api";
import type { PollDetail } from "../src/social/types";

// Bob's cider poll at Friendsgiving: 2 for hot, 1 for cold, viewer hasn't voted.
const CIDER: PollDetail = {
  id: 1,
  claimId: 3,
  dishName: "Cider",
  ownerName: "Bob",
  isMine: false,
  question: "Hot or cold cider?",
  closed: false,
  options: [
    { id: 10, label: "Hot mulled cider", votes: 2 },
    { id: 11, label: "Cold sparkling cider", votes: 1 },
  ],
  myVote: null,
};

describe("validatePollDraft", () => {
  it("tidies spaces and drops blank choices", () => {
    const result = validatePollDraft({
      question: "  Which   drink? ",
      options: [" Lemonade ", "", "Iced  tea", "   "],
    });
    expect(result).toEqual({
      ok: true,
      body: { question: "Which drink?", options: ["Lemonade", "Iced tea"] },
    });
  });

  it("needs a question and two distinct choices", () => {
    expect(validatePollDraft(EMPTY_DRAFT)).toEqual({
      ok: false,
      error: "Write a question first.",
    });
    expect(
      validatePollDraft({ question: "Which?", options: ["Lemonade", ""] }),
    ).toEqual({ ok: false, error: "Add at least two choices." });
    expect(
      validatePollDraft({ question: "Which?", options: ["Tea", "TEA"] }),
    ).toEqual({ ok: false, error: '"TEA" is listed twice.' });
  });

  it("enforces the length and count limits", () => {
    expect(
      validatePollDraft({ question: "x".repeat(201), options: ["a", "b"] }).ok,
    ).toBe(false);
    expect(
      validatePollDraft({ question: "Which?", options: ["a", "b".repeat(61)] })
        .ok,
    ).toBe(false);
    const many = Array.from(
      { length: MAX_OPTIONS + 1 },
      (_, i) => `drink ${i}`,
    );
    expect(validatePollDraft({ question: "Which?", options: many }).ok).toBe(
      false,
    );
  });
});

describe("counting", () => {
  it("totals, rounds percentages, and finds the leader", () => {
    expect(totalVotes(CIDER)).toBe(3);
    expect(percent(2, 3)).toBe(67);
    expect(percent(0, 0)).toBe(0);
    expect(leaders(CIDER)).toEqual([10]);
    expect(winner(CIDER)?.label).toBe("Hot mulled cider");
  });

  it("has no winner on a tie or with no votes", () => {
    const tie = applyVote(CIDER, 11);
    expect(leaders(tie)).toEqual([10, 11]);
    expect(winner(tie)).toBeNull();
    const none = {
      ...CIDER,
      options: CIDER.options.map((o) => ({ ...o, votes: 0 })),
    };
    expect(leaders(none)).toEqual([]);
  });

  it("describes the result", () => {
    expect(resultLine(CIDER)).toBe("3 votes");
    expect(resultLine({ ...CIDER, closed: true })).toBe(
      "Closed · Hot mulled cider won · 3 votes",
    );
    expect(resultLine({ ...applyVote(CIDER, 11), closed: true })).toBe(
      "Closed · tie between Hot mulled cider and Cold sparkling cider",
    );
  });
});

describe("applyVote", () => {
  it("adds a first vote and moves a changed one", () => {
    const first = applyVote(CIDER, 11);
    expect(first.myVote).toBe(11);
    expect(first.options.map((o) => o.votes)).toEqual([2, 2]);

    const moved = applyVote(first, 10);
    expect(moved.myVote).toBe(10);
    expect(moved.options.map((o) => o.votes)).toEqual([3, 1]);
  });

  it("changes nothing on a closed poll, the same choice, or a bad id", () => {
    const closed = { ...CIDER, closed: true };
    expect(applyVote(closed, 10)).toBe(closed);
    const voted = applyVote(CIDER, 10);
    expect(applyVote(voted, 10)).toBe(voted);
    expect(applyVote(CIDER, 999)).toBe(CIDER);
  });
});

describe("list helpers", () => {
  it("puts open polls first, newest first", () => {
    const list = [
      { ...CIDER, id: 1 },
      { ...CIDER, id: 2, closed: true },
      { ...CIDER, id: 3 },
    ];
    expect(sortPolls(list).map((p) => p.id)).toEqual([3, 1, 2]);
  });

  it("replaces a poll in place or appends a new one", () => {
    const updated = { ...CIDER, question: "Changed?" };
    expect(replacePoll([CIDER], updated)).toEqual([updated]);
    expect(replacePoll([CIDER], { ...CIDER, id: 2 })).toHaveLength(2);
  });
});

describe("createMockPollsApi", () => {
  const mine = { dishName: "Cookies", ownerName: "Carol", isMine: true };

  it("creates, votes, closes and deletes like the server would", async () => {
    const api = createMockPollsApi([CIDER], {
      delayMs: 0,
      claim: (id) => (id === 2 ? mine : undefined),
    });

    const poll = await api.create(2, {
      question: "Which cookies?",
      options: ["Oatmeal", "Chocolate chip"],
    });
    expect(poll).toMatchObject({ claimId: 2, isMine: true, myVote: null });
    expect(poll.options.map((o) => o.votes)).toEqual([0, 0]);

    const voted = await api.vote(poll.id, poll.options[1].id);
    expect(voted.myVote).toBe(poll.options[1].id);
    expect(totalVotes(voted)).toBe(1);

    expect((await api.close(poll.id)).closed).toBe(true);
    await expect(api.vote(poll.id, poll.options[0].id)).rejects.toMatchObject({
      status: 409,
    });

    await api.remove(poll.id);
    expect((await api.list(1)).map((p) => p.id)).toEqual([CIDER.id]);
  });

  it("lets only the dish owner start, close or delete", async () => {
    const api = createMockPollsApi([CIDER], {
      delayMs: 0,
      claim: () => ({ ...mine, isMine: false }),
    });
    await expect(
      api.create(3, { question: "Q?", options: ["a", "b"] }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(api.close(CIDER.id)).rejects.toMatchObject({ status: 403 });
    await expect(api.remove(CIDER.id)).rejects.toBeInstanceOf(ApiError);
  });

  it("rejects invalid polls and unknown choices", async () => {
    const api = createMockPollsApi([CIDER], { delayMs: 0, claim: () => mine });
    await expect(
      api.create(2, { question: "Q?", options: ["only one"] }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(api.vote(CIDER.id, 999)).rejects.toMatchObject({
      status: 400,
    });
  });
});
