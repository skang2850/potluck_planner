import {
  Router,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { prisma } from "../db.js";
import {
  CreatePollBody,
  UpdatePollBody,
  VoteBody,
  type PollDetail,
} from "@potluck/shared";
import {
  requireMember,
  fromEventParam,
  fromClaimParam,
  fromPollParam,
  currentMembership,
  requireActiveEvent,
} from "../middleware/event.js";
import { pollInclude, toPollDetail } from "../social/polls.js";

async function loadPollDetail(
  pollId: number,
  viewerId: number,
): Promise<PollDetail> {
  const poll = await prisma.poll.findUniqueOrThrow({
    where: { id: pollId },
    include: pollInclude(viewerId),
  });
  return toPollDetail(poll, viewerId);
}

// Polls: a claim owner asks the event what exactly to bring, members vote.
// Mounted at /api in index.ts (after requireAuth), so full paths live here:
//   GET    /api/events/:eventId/polls   members
//   POST   /api/claims/:claimId/polls   claim owner
//   PUT    /api/polls/:pollId/vote      members (open polls only)
//   PATCH  /api/polls/:pollId           claim owner (close / reopen)
//   DELETE /api/polls/:pollId           claim owner
// Every write is blocked on cancelled events (409), like the rest of the API.
const router = Router();

// Express params are validated by the from*Param resolvers in requireMember,
// so Number() here only sees digit strings.
const idParam = (req: Request, name: string) => Number(req.params[name]);

// Only the person who claimed the dish manages its polls (not hosts).
async function requireClaimOwner(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const claim = await prisma.claim.findUnique({
    where: { id: idParam(req, "claimId") },
    select: { userId: true },
  });
  if (claim?.userId !== currentMembership(req).userId) {
    return res
      .status(403)
      .json({ error: "Only the person who claimed this dish can do this" });
  }
  next();
}

async function requirePollOwner(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const poll = await prisma.poll.findUnique({
    where: { id: idParam(req, "pollId") },
    select: { claim: { select: { userId: true } } },
  });
  if (poll?.claim.userId !== currentMembership(req).userId) {
    return res
      .status(403)
      .json({ error: "Only the person who started this poll can do this" });
  }
  next();
}

// All polls in an event, oldest first. Members only.
router.get(
  "/events/:eventId/polls",
  requireMember(fromEventParam),
  async (req, res) => {
    const { eventId, userId } = currentMembership(req);
    const polls = await prisma.poll.findMany({
      where: { claim: { eventId } },
      include: pollInclude(userId),
      orderBy: { id: "asc" },
    });
    const body: PollDetail[] = polls.map((p) => toPollDetail(p, userId));
    res.json(body);
  },
);

// Start a poll on my claim.
router.post(
  "/claims/:claimId/polls",
  requireMember(fromClaimParam),
  requireActiveEvent,
  requireClaimOwner,
  async (req, res) => {
    const parsed = CreatePollBody.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: "Invalid poll", issues: parsed.error.issues });
    }
    const { userId } = currentMembership(req);
    const poll = await prisma.poll.create({
      data: {
        claimId: idParam(req, "claimId"),
        question: parsed.data.question,
        options: { create: parsed.data.options.map((label) => ({ label })) },
      },
      include: pollInclude(userId),
    });
    res.status(201).json(toPollDetail(poll, userId));
  },
);

// Cast or change my vote.
router.put(
  "/polls/:pollId/vote",
  requireMember(fromPollParam),
  requireActiveEvent,
  async (req, res) => {
    const parsed = VoteBody.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: "Invalid vote", issues: parsed.error.issues });
    }
    const pollId = idParam(req, "pollId");
    const { userId } = currentMembership(req);
    const { optionId } = parsed.data;

    const poll = await prisma.poll.findUniqueOrThrow({
      where: { id: pollId },
      select: { closed: true, options: { where: { id: optionId } } },
    });
    if (poll.closed) {
      return res.status(409).json({ error: "This poll is closed" });
    }
    if (poll.options.length === 0) {
      return res
        .status(400)
        .json({ error: "That choice isn't part of this poll" });
    }

    await prisma.vote.upsert({
      where: { pollId_userId: { pollId, userId } },
      create: { pollId, userId, optionId },
      update: { optionId },
    });
    res.json(await loadPollDetail(pollId, userId));
  },
);

// Close (or reopen) my poll.
router.patch(
  "/polls/:pollId",
  requireMember(fromPollParam),
  requireActiveEvent,
  requirePollOwner,
  async (req, res) => {
    const parsed = UpdatePollBody.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: "Invalid poll", issues: parsed.error.issues });
    }
    const pollId = idParam(req, "pollId");
    await prisma.poll.update({
      where: { id: pollId },
      data: { closed: parsed.data.closed },
    });
    res.json(await loadPollDetail(pollId, currentMembership(req).userId));
  },
);

// Delete my poll and its votes.
router.delete(
  "/polls/:pollId",
  requireMember(fromPollParam),
  requireActiveEvent,
  requirePollOwner,
  async (req, res) => {
    await prisma.poll.delete({ where: { id: idParam(req, "pollId") } });
    res.status(204).end();
  },
);

export default router;
