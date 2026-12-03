// Dietary notification hooks (Person 3).
//
// Routes call these AFTER their write has committed. Each hook looks up
// whatever it needs itself, so callers only pass ids.
//
// Hooks never throw: a failed notification must not turn a successful
// join/claim/restriction save into a 500. Errors are logged instead, so
// callers can simply `await` them without a try/catch.
//
// Who calls what:
//   onMemberJoined         POST /api/invites/:code/join   (new members only)
//   onDishSaved            POST /api/categories/:categoryId/claims, PATCH /api/claims/:claimId
//   onRestrictionsChanged  PUT  /api/me/restrictions
//
// Only whole_event restrictions notify anyone: the dish owner is asked to
// reconsider. only_me restrictions are shown as badges to that person only
// (see dietary-summary). Messages name the food, never the guest, and a
// person is never notified about their own restrictions.

import type { MyRestrictions } from "@potluck/shared";
import { prisma } from "../db.js";
import {
  eventWideConflicts,
  toMemberRestrictions,
  type MemberRestrictions,
  type RestrictionItem,
} from "../dietary/conflicts.js";
import { conflictMessage, newWholeEventItems } from "../dietary/messages.js";

type Item = Omit<RestrictionItem, "severity">;
type NewNotification = { userId: number; eventId: number; message: string };

// Runs a hook body and logs instead of throwing.
async function safely(name: string, body: () => Promise<void>): Promise<void> {
  try {
    await body();
  } catch (err) {
    console.error(`[dietary hook] ${name} failed:`, err);
  }
}

const restrictionSelect = {
  restrictions: { select: { tag: true, severity: true } },
  customRestrictions: { select: { label: true, severity: true } },
} as const;

// Saves notifications, skipping any that match an unread one exactly, so
// editing a dish or re-joining doesn't pile up the same warning.
async function notify(rows: NewNotification[]): Promise<void> {
  const keyOf = (r: NewNotification) => `${r.userId}|${r.eventId}|${r.message}`;
  const unique = [...new Map(rows.map((r) => [keyOf(r), r])).values()];
  if (unique.length === 0) return;

  const existing = await prisma.notification.findMany({
    where: {
      isRead: false,
      OR: unique.map((r) => ({
        userId: r.userId,
        eventId: r.eventId,
        message: r.message,
      })),
    },
    select: { userId: true, eventId: true, message: true },
  });
  const seen = new Set(
    existing.map((e) =>
      keyOf({ userId: e.userId, eventId: e.eventId!, message: e.message }),
    ),
  );
  const fresh = unique.filter((r) => !seen.has(keyOf(r)));
  if (fresh.length > 0) await prisma.notification.createMany({ data: fresh });
}

// Tells the owner of every dish in an active event that contains any of
// `items` (which `fromUserId` just asked the whole event to avoid).
async function notifyDishOwners(
  eventId: number,
  items: Item[],
  fromUserId: number,
): Promise<void> {
  if (items.length === 0) return;
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { name: true, cancelledAt: true },
  });
  if (!event || event.cancelledAt !== null) return;
  const claims = await prisma.claim.findMany({
    where: { eventId, userId: { not: fromUserId } },
    select: {
      id: true,
      userId: true,
      dishName: true,
      categoryId: true,
      contains: true,
      containsCustom: true,
    },
  });

  const asking: MemberRestrictions = {
    userId: fromUserId,
    items: items.map((i) => ({ ...i, severity: "whole_event" as const })),
  };
  const rows: NewNotification[] = [];
  for (const claim of claims) {
    const hits = eventWideConflicts({ ...claim, claimId: claim.id }, [asking]);
    if (hits.length === 0) continue;
    rows.push({
      userId: claim.userId,
      eventId,
      message: conflictMessage(event.name, claim.dishName, hits),
    });
  }
  await notify(rows);
}

async function wholeEventItemsOf(userId: number): Promise<Item[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: restrictionSelect,
  });
  if (!user) return [];
  return toMemberRestrictions(
    userId,
    user.restrictions,
    user.customRestrictions,
  )
    .items.filter((r) => r.severity === "whole_event")
    .map(({ kind, item }) => ({ kind, item }));
}

// A user just joined an event as a new member: warn owners of dishes that
// contain anything the newcomer asked the whole event to avoid.
export async function onMemberJoined(
  eventId: number,
  userId: number,
): Promise<void> {
  await safely("onMemberJoined", async () => {
    await notifyDishOwners(eventId, await wholeEventItemsOf(userId), userId);
  });
}

// A claim was created or edited: warn its owner if it contains anything
// another member asked the whole event to avoid.
export async function onDishSaved(claimId: number): Promise<void> {
  await safely("onDishSaved", async () => {
    const claim = await prisma.claim.findUnique({
      where: { id: claimId },
      select: {
        id: true,
        userId: true,
        eventId: true,
        dishName: true,
        categoryId: true,
        contains: true,
        containsCustom: true,
        category: {
          select: {
            event: {
              select: {
                name: true,
                cancelledAt: true,
                members: {
                  select: { userId: true, user: { select: restrictionSelect } },
                },
              },
            },
          },
        },
      },
    });
    if (!claim) return;
    const event = claim.category.event;
    if (event.cancelledAt !== null) return;

    const others = event.members
      .filter((m) => m.userId !== claim.userId)
      .map((m) =>
        toMemberRestrictions(
          m.userId,
          m.user.restrictions,
          m.user.customRestrictions,
        ),
      );
    const hits = eventWideConflicts({ ...claim, claimId: claim.id }, others);
    if (hits.length === 0) return;

    await notify([
      {
        userId: claim.userId,
        eventId: claim.eventId,
        message: conflictMessage(event.name, claim.dishName, hits),
      },
    ]);
  });
}

// A user's restriction list was replaced. Only items that just became
// whole_event notify anyone, so re-saving an unchanged list is quiet.
// `before` is the list as it was before the save.
export async function onRestrictionsChanged(
  userId: number,
  before: MyRestrictions,
): Promise<void> {
  await safely("onRestrictionsChanged", async () => {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        ...restrictionSelect,
        memberships: {
          where: { event: { cancelledAt: null } },
          select: { eventId: true },
        },
      },
    });
    if (!user) return;
    const after: MyRestrictions = {
      tags: user.restrictions,
      custom: user.customRestrictions,
    };
    const added = newWholeEventItems(before, after);
    if (added.length === 0) return;

    for (const { eventId } of user.memberships) {
      await notifyDishOwners(eventId, added, userId);
    }
  });
}
