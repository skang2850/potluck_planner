import { Router } from "express";
import { prisma } from "../db.js";
import { Prisma } from "../generated/prisma/client.js";
import { currentUser, optionalAuth, requireAuth } from "../middleware/auth.js";
import { getMembership, HttpError } from "../middleware/event.js";
import { toEventInfo, toEventSummary } from "../serializers.js";
import type { InvitePreview } from "@potluck/shared";
import { onMemberJoined } from "../hooks/dietary.js";

// Anyone with the link can preview; joining requires signing in. The caller isn't a member yet,
// so these routes can't use requireMember. Mounted before the global requireAuth (see index.ts).
const router = Router();

// Looks up the event an invite code belongs to, or throws 404.
// Codes are generated uppercase; accept any case so hand-typed codes still work.
async function findInvitedEvent(code: string | string[] | undefined) {
  if (typeof code !== "string") throw new HttpError(404, "Not found");
  const event = await prisma.event.findUnique({
    where: { inviteCode: code.toUpperCase() },
    include: {
      members: {
        where: { role: "host" },
        include: { user: { select: { name: true } } },
      },
      _count: { select: { members: true } },
    },
  });
  if (!event) throw new HttpError(404, "Not found");
  return event;
}

// What the invite page shows before the user joins. Works signed out, too.
router.get("/:code", optionalAuth, async (req, res) => {
  const event = await findInvitedEvent(req.params.code);
  const membership = req.user
    ? await getMembership(req.user.id, event.id)
    : null;
  const preview: InvitePreview = {
    ...toEventInfo(event),
    hostNames: event.members.map((m) => m.user.name),
    memberCount: event._count.members,
    myRole: membership?.role ?? null,
  };
  res.json(preview);
});

// Join as a guest. Joining an event you're already in is a no-op, so the link is safe to click twice.
router.post("/:code/join", requireAuth, async (req, res) => {
  const user = currentUser(req);
  const event = await findInvitedEvent(req.params.code);
  if (event.cancelledAt !== null) {
    return res.status(409).json({ error: "Event has been cancelled" });
  }

  try {
    await prisma.eventMember.create({
      data: { eventId: event.id, userId: user.id },
    });
  } catch (e) {
    // Already a member (unique eventId + userId).
    if (!(
      e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002"
    ))
      throw e;
    const existing = await prisma.eventMember.findUniqueOrThrow({
      where: { eventId_userId: { eventId: event.id, userId: user.id } },
    });
    return res.json(toEventSummary(event, existing.role));
  }

  await onMemberJoined(event.id, user.id);
  res.status(201).json(toEventSummary(event, "guest"));
});

export default router;
