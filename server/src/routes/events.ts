import { Router } from "express";
import { prisma } from "../db.js";
import { Prisma } from "../generated/prisma/client.js";
import { currentUser } from "../middleware/auth.js";
import {
  CreateEventBody,
  CreateCategoryBody,
  UpdateEventBody,
  type EventDetail,
} from "@potluck/shared";
import {
  requireMember,
  fromEventParam,
  currentMembership,
  requireHost,
  requireActiveEvent,
} from "../middleware/event.js";
import { toEventSummary, toCategoryDetail } from "../serializers.js";
import { randomInt } from "node:crypto";

const router = Router();

router.get("/", async (req, res) => {
  const user = currentUser(req);
  const memberships = await prisma.eventMember.findMany({
    where: { userId: user.id, event: { cancelledAt: null } },
    include: { event: true },
    orderBy: { event: { startTime: "asc" } },
  });
  res.json(memberships.map((m) => toEventSummary(m.event, m.role)));
});
// Create an event. The caller becomes its host.
router.post("/", async (req, res) => {
  const user = currentUser(req);
  const parsed = CreateEventBody.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Invalid event", issues: parsed.error.issues });
  }

  // Invite codes are random, so a collision is very unlikely; retry a few times if one happens.
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const event = await prisma.event.create({
        data: {
          ...parsed.data,
          inviteCode: makeInviteCode(),
          // Created together with the event: the database requires every event to have a host.
          members: { create: { userId: user.id, role: "host" } },
        },
      });
      return res.status(201).json(toEventSummary(event, "host"));
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === "P2002"
      )
        continue;
      throw e;
    }
  }
  throw new Error("Could not generate a unique invite code");
});

// 8 characters, no look-alikes (0/O, 1/I/L) so codes are easy to read aloud or type.
const INVITE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function makeInviteCode(): string {
  let code = "";
  for (let i = 0; i < 8; i++)
    code += INVITE_ALPHABET[randomInt(INVITE_ALPHABET.length)];
  return code;
}
// Everything the event page shows. Members only; non-members get 404.
router.get("/:eventId", requireMember(fromEventParam), async (req, res) => {
  const membership = currentMembership(req);
  const event = await prisma.event.findUniqueOrThrow({
    where: { id: membership.eventId },
    include: {
      members: {
        include: { user: { select: { name: true } } },
        orderBy: { userId: "asc" },
      },
      categories: {
        include: { claims: { orderBy: { id: "asc" } } },
        orderBy: { id: "asc" },
      },
    },
  });

  const detail: EventDetail = {
    ...toEventSummary(event, membership.role),
    members: event.members.map((m) => ({
      userId: m.userId,
      name: m.user.name,
      role: m.role,
    })),
    categories: event.categories.map(toCategoryDetail),
  };
  res.json(detail);
});

// Edit name, description, location, or start time. Host only.
router.patch(
  "/:eventId",
  requireMember(fromEventParam),
  requireHost,
  requireActiveEvent,
  async (req, res) => {
    const parsed = UpdateEventBody.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: "Invalid event", issues: parsed.error.issues });
    }
    const membership = currentMembership(req);
    const event = await prisma.event.update({
      where: { id: membership.eventId },
      data: parsed.data,
    });
    res.json(toEventSummary(event, membership.role));
  },
);

// "Deleting" an event cancels it: the data is kept, members can still open it,
// and it becomes read-only (see the event_triggers migration). Host only.
// Cancelling an already-cancelled event is a no-op.
router.delete(
  "/:eventId",
  requireMember(fromEventParam),
  requireHost,
  async (req, res) => {
    await prisma.event.updateMany({
      where: { id: currentMembership(req).eventId, cancelledAt: null },
      data: { cancelledAt: new Date() },
    });
    res.status(204).end();
  },
);

router.post(
  "/:eventId/categories",
  requireMember(fromEventParam),
  requireHost,
  requireActiveEvent,
  async (req, res) => {
    const parsed = CreateCategoryBody.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: "Invalid category", issues: parsed.error.issues });
    }
    try {
      const category = await prisma.category.create({
        data: {
          ...parsed.data,
          eventId: currentMembership(req).eventId,
        },
      });
      return res
        .status(201)
        .json(toCategoryDetail({ ...category, claims: [] }));
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === "P2002"
      ) {
        return res
          .status(409)
          .json({ error: "Category already exists for this event" });
      }
      throw e;
    }
  },
);

export default router;
