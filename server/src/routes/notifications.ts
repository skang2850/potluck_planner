import { Router } from "express";
import { prisma } from "../db.js";
import { currentUser } from "../middleware/auth.js";
import { HttpError } from "../middleware/event.js";
import { UpdateNotificationBody, type NotificationItem } from "@potluck/shared";
import type { Prisma } from "../generated/prisma/client.js";

// Routes for the caller's own notifications: /api/notifications.
// Mounted after requireAuth. Other people's notifications are 404, not 403,
// so ids can't be probed.
const router = Router();

const withEventName = {
  event: { select: { name: true } },
} satisfies Prisma.NotificationInclude;

type NotificationRow = Prisma.NotificationGetPayload<{
  include: typeof withEventName;
}>;

function toNotificationItem(n: NotificationRow): NotificationItem {
  return {
    id: n.id,
    eventId: n.eventId,
    eventName: n.event?.name ?? null,
    message: n.message,
    isRead: n.isRead,
    createdAt: n.createdAt.toISOString(),
  };
}

function parseNotificationId(raw: string | string[] | undefined): number {
  if (typeof raw !== "string" || !/^\d+$/.test(raw))
    throw new HttpError(400, "Invalid notificationId");
  const n = Number(raw);
  if (n <= 0 || n > 2147483647)
    throw new HttpError(400, "Invalid notificationId");
  return n;
}

// My notifications, newest first. ?unread=true for unread only.
router.get("/", async (req, res) => {
  const user = currentUser(req);
  const rows = await prisma.notification.findMany({
    where: {
      userId: user.id,
      ...(req.query.unread === "true" ? { isRead: false } : {}),
    },
    include: withEventName,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
  });
  res.json(rows.map(toNotificationItem));
});

// Mark one of my notifications read (or unread again).
router.patch("/:notificationId", async (req, res) => {
  const user = currentUser(req);
  const id = parseNotificationId(req.params.notificationId);
  const parsed = UpdateNotificationBody.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Invalid notification", issues: parsed.error.issues });
  }

  // Scoped to the caller, so someone else's id updates nothing → 404.
  const { count } = await prisma.notification.updateMany({
    where: { id, userId: user.id },
    data: { isRead: parsed.data.isRead },
  });
  if (count === 0) return res.status(404).json({ error: "Not found" });

  const row = await prisma.notification.findUniqueOrThrow({
    where: { id },
    include: withEventName,
  });
  res.json(toNotificationItem(row));
});

export default router;
