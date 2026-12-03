import type { Request, Response, NextFunction } from "express";
import { prisma } from "../db.js";
import type { Prisma } from "../generated/prisma/client.js";
import { currentUser } from "./auth.js";

type MemberWithEvent = Prisma.EventMemberGetPayload<{
  include: { event: true };
}>;

declare global {
  namespace Express {
    interface Request {
      // Set by requireMember. Read it with currentMembership(req).
      membership?: MemberWithEvent;
    }
  }
}

export async function getMembership(
  userId: number,
  eventId: number,
): Promise<MemberWithEvent | null> {
  const membership = await prisma.eventMember.findUnique({
    where: { eventId_userId: { userId, eventId } },
    include: { event: true },
  });
  return membership;
}

export type EventResolver = (req: Request) => Promise<number | null>;

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function parseId(raw: string | string[] | undefined, name: string): number {
  if (raw === undefined) throw new Error(`Route has no :${name} param`); // your bug → 500
  if (typeof raw !== "string" || !/^\d+$/.test(raw))
    throw new HttpError(400, `Invalid ${name}`);
  const n = Number(raw);
  if (n <= 0 || n > 2147483647) throw new HttpError(400, `Invalid ${name}`);
  return n;
}

export const fromEventParam: EventResolver = async (req) => {
  return parseId(req.params.eventId, "eventId");
};

export const fromCategoryParam: EventResolver = async (req) => {
  const id = parseId(req.params.categoryId, "categoryId");
  const category = await prisma.category.findUnique({
    where: { id },
    select: { eventId: true },
  });
  return category?.eventId ?? null;
};

export const fromClaimParam: EventResolver = async (req) => {
  const id = parseId(req.params.claimId, "claimId");
  const claim = await prisma.claim.findUnique({
    where: { id },
    select: { eventId: true },
  });
  return claim?.eventId ?? null;
};

export const fromPollParam: EventResolver = async (req) => {
  const id = parseId(req.params.pollId, "pollId");
  const poll = await prisma.poll.findUnique({
    where: { id },
    select: { claim: { select: { eventId: true } } },
  });
  return poll?.claim?.eventId ?? null;
};

export function requireMember(resolve: EventResolver) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const eventId = await resolve(req);
    const membership =
      eventId === null
        ? null
        : await getMembership(currentUser(req).id, eventId);
    if (!membership) return res.status(404).json({ error: "Not found" });
    req.membership = membership;
    next();
  };
}

// For use inside handlers: returns req.membership, or throws if requireMember didn't run.
export function currentMembership(req: Request): MemberWithEvent {
  if (!req.membership)
    throw new Error(
      "currentMembership() called on a route without requireMember",
    );
  return req.membership;
}

export function requireHost(req: Request, res: Response, next: NextFunction) {
  if (!req.membership)
    throw new Error("requireHost() called on a route without requireMember");

  if (req.membership.role !== "host") {
    return res
      .status(403)
      .json({ error: "User is not the host of this event" });
  }
  next();
}

// Use after requireMember(fromClaimParam): lets through the claim's owner or any host.
export async function requireClaimOwnerOrHost(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (!req.membership)
    throw new Error(
      "requireClaimOwnerOrHost() called on a route without requireMember",
    );

  if (req.membership.role === "host") return next();

  const claim = await prisma.claim.findUnique({
    where: { id: parseId(req.params.claimId, "claimId") },
    select: { userId: true },
  });
  if (claim?.userId !== req.membership.userId) {
    return res
      .status(403)
      .json({ error: "Only the claim's owner or a host can change it" });
  }
  next();
}

export function requireActiveEvent(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (!req.membership)
    throw new Error(
      "requireActiveEvent() called on a route without requireMember",
    );

  if (req.membership.event.cancelledAt !== null) {
    return res.status(409).json({ error: "Event has been cancelled" });
  }
  next();
}
