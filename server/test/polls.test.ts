import { describe, expect, it } from "vitest";
import { toPollDetail, type PollRow } from "../src/social/polls.js";
import { CreatePollBody, UpdatePollBody, VoteBody } from "@potluck/shared";

const ALICE = 1;
const BOB = 2;
const CAROL = 3;

// The cider poll from prisma/seed.ts, owned by Bob, as loaded for `viewerId`.
// `myOption` is the option the viewer voted for (votes are filtered to them).
function ciderPoll(myOption: number | null, closed = false): PollRow {
  const option = (id: number, label: string, votes: number) => ({
    id,
    label,
    _count: { votes },
    votes: id === myOption ? [{ userId: 0 }] : [],
  });
  return {
    id: 7,
    claimId: 30,
    question: "Which cider?",
    closed,
    claim: {
      id: 30,
      userId: BOB,
      dishName: "Cider",
      member: { user: { name: "Bob" } },
    },
    options: [
      option(1, "Dry", 1),
      option(2, "Sweet", 0),
      option(3, "Spiced", 1),
    ],
  };
}

describe("toPollDetail", () => {
  it("builds the response with vote counts and the viewer's vote", () => {
    expect(toPollDetail(ciderPoll(3), ALICE)).toEqual({
      id: 7,
      claimId: 30,
      dishName: "Cider",
      ownerName: "Bob",
      isMine: false,
      question: "Which cider?",
      closed: false,
      options: [
        { id: 1, label: "Dry", votes: 1 },
        { id: 2, label: "Sweet", votes: 0 },
        { id: 3, label: "Spiced", votes: 1 },
      ],
      myVote: 3,
    });
  });

  it("sets isMine for the claim owner and myVote null when not voted", () => {
    const detail = toPollDetail(ciderPoll(null), BOB);
    expect(detail.isMine).toBe(true);
    expect(detail.myVote).toBeNull();
  });

  it("never includes who voted", () => {
    const detail = toPollDetail(ciderPoll(1), CAROL);
    for (const o of detail.options) {
      expect(Object.keys(o).sort()).toEqual(["id", "label", "votes"]);
    }
  });
});

describe("CreatePollBody", () => {
  it("tidies whitespace in the question and choices", () => {
    expect(
      CreatePollBody.parse({
        question: "  Which   cider? ",
        options: [" Dry ", "Sweet  and  spiced"],
      }),
    ).toEqual({
      question: "Which cider?",
      options: ["Dry", "Sweet and spiced"],
    });
  });

  it("needs 2 to 6 choices", () => {
    expect(
      CreatePollBody.safeParse({ question: "Q", options: ["a"] }).success,
    ).toBe(false);
    expect(
      CreatePollBody.safeParse({
        question: "Q",
        options: ["a", "b", "c", "d", "e", "f"],
      }).success,
    ).toBe(true);
    expect(
      CreatePollBody.safeParse({
        question: "Q",
        options: ["a", "b", "c", "d", "e", "f", "g"],
      }).success,
    ).toBe(false);
  });

  it("rejects duplicate choices ignoring case and spaces", () => {
    expect(
      CreatePollBody.safeParse({ question: "Q", options: ["Dry", " dry "] })
        .success,
    ).toBe(false);
  });

  it("rejects blank or too-long text", () => {
    expect(
      CreatePollBody.safeParse({ question: "   ", options: ["a", "b"] })
        .success,
    ).toBe(false);
    expect(
      CreatePollBody.safeParse({
        question: "x".repeat(201),
        options: ["a", "b"],
      }).success,
    ).toBe(false);
    expect(
      CreatePollBody.safeParse({
        question: "Q",
        options: ["a", "x".repeat(61)],
      }).success,
    ).toBe(false);
  });
});

describe("VoteBody and UpdatePollBody", () => {
  it("accept only the right types", () => {
    expect(VoteBody.safeParse({ optionId: 3 }).success).toBe(true);
    expect(VoteBody.safeParse({ optionId: "3" }).success).toBe(false);
    expect(UpdatePollBody.safeParse({ closed: true }).success).toBe(true);
    expect(UpdatePollBody.safeParse({}).success).toBe(false);
  });
});
