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
// Two kinds of warning go to a dish's owner:
//   - conflict: the dish contains something a guest asked the WHOLE EVENT to
//     avoid (whole_event restrictions only).
//   - reach: the dish just became one that at least REACH_WARNING_SHARE of the
//     event (owner included) can't eat (either severity). Sent once, when the
//     share crosses the line, by comparing before and after the change.
// They're independent: one change can send both.
// Messages name the food, never the guest, and a person is never notified
// about their own restrictions.

import type { FoodTag, MyRestrictions } from "@potluck/shared";
import { prisma } from "../db.js";
import {
  dishReach,
  eventWideConflicts,
  leavesManyOut,
  toMemberRestrictions,
  type DishContents,
  type MemberRestrictions,
  type RestrictionItem,
} from "../dietary/conflicts.js";
import {
  conflictMessage,
  newWholeEventItems,
  reachMessage,
} from "../dietary/messages.js";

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

type ClaimRow = DishContents & {
  id: number;
  userId: number;
  dishName: string;
  categoryId: number;
};

type LoadedEvent = {
  id: number;
  name: string;
  claims: ClaimRow[];
  members: MemberRestrictions[];
};

const claimSelect = {
  id: true,
  userId: true,
  dishName: true,
  categoryId: true,
  contains: true,
  containsCustom: true,
} as const;

// An active event with its dishes and everyone's restrictions, or null if
// it's missing or cancelled (cancelled events never notify).
async function loadActiveEvent(eventId: number): Promise<LoadedEvent | null> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      name: true,
      cancelledAt: true,
      members: {
        select: {
          userId: true,
          user: { select: restrictionSelect },
          claims: { select: claimSelect },
        },
      },
    },
  });
  if (!event || event.cancelledAt !== null) return null;
  return {
    id: eventId,
    name: event.name,
    claims: event.members.flatMap((m) => m.claims),
    members: event.members.map((m) =>
      toMemberRestrictions(
        m.userId,
        m.user.restrictions,
        m.user.customRestrictions,
      ),
    ),
  };
}

// Conflict warnings: owners of dishes (other than `fromUserId`'s) that
// contain any of `items`, which `fromUserId` asked the whole event to avoid.
function conflictRows(
  event: LoadedEvent,
  items: Item[],
  fromUserId: number,
): NewNotification[] {
  const rows: NewNotification[] = [];
  if (items.length === 0) return rows;
  const asking: MemberRestrictions = {
    userId: fromUserId,
    items: items.map((i) => ({ ...i, severity: "whole_event" as const })),
  };
  for (const claim of event.claims) {
    if (claim.userId === fromUserId) continue;
    const hits = eventWideConflicts({ ...claim, claimId: claim.id }, [asking]);
    if (hits.length === 0) continue;
    rows.push({
      userId: claim.userId,
      eventId: event.id,
      message: conflictMessage(event.name, claim.dishName, hits),
    });
  }
  return rows;
}

// Reach warnings for dishes that crossed the line between `before` and
// `after` (the members' restrictions on each side of the change).
// `before` may also say what a dish contained before it was edited.
function reachRows(
  event: LoadedEvent,
  claims: ClaimRow[],
  before: {
    members: MemberRestrictions[];
    contents?: (claim: ClaimRow) => DishContents | null;
  },
  after: MemberRestrictions[],
): NewNotification[] {
  const rows: NewNotification[] = [];
  for (const claim of claims) {
    const now = dishReach(claim, after);
    if (!leavesManyOut(now)) continue;
    const oldContents = before.contents ? before.contents(claim) : claim;
    const was =
      oldContents !== null &&
      leavesManyOut(dishReach(oldContents, before.members));
    if (was) continue;
    rows.push({
      userId: claim.userId,
      eventId: event.id,
      message: reachMessage(event.name, claim.dishName, now),
    });
  }
  return rows;
}

function wholeEventItems(member: MemberRestrictions | undefined): Item[] {
  return (member?.items ?? [])
    .filter((r) => r.severity === "whole_event")
    .map(({ kind, item }) => ({ kind, item }));
}

// A user just joined an event as a new member: warn owners of dishes that
// contain anything the newcomer asked the whole event to avoid, and owners
// whose dish the newcomer pushed past the reach line.
export async function onMemberJoined(
  eventId: number,
  userId: number,
): Promise<void> {
  await safely("onMemberJoined", async () => {
    const event = await loadActiveEvent(eventId);
    if (!event) return;
    const newcomer = event.members.find((m) => m.userId === userId);
    const conflicts = conflictRows(event, wholeEventItems(newcomer), userId);
    const reach = reachRows(
      event,
      event.claims,
      { members: event.members.filter((m) => m.userId !== userId) },
      event.members,
    );
    await notify([...conflicts, ...reach]);
  });
}

// A claim was created or edited: warn its owner if it contains anything
// another member asked the whole event to avoid, or if it now leaves out at
// least REACH_WARNING_SHARE of the event. Either, both, or neither. `before` is what the dish
// contained before an edit; leave it out for a new claim.
export async function onDishSaved(
  claimId: number,
  before?: { contains: FoodTag[]; containsCustom: string[] },
): Promise<void> {
  await safely("onDishSaved", async () => {
    const found = await prisma.claim.findUnique({
      where: { id: claimId },
      select: { eventId: true },
    });
    if (!found) return;
    const event = await loadActiveEvent(found.eventId);
    const claim = event?.claims.find((c) => c.id === claimId);
    if (!event || !claim) return;

    const others = event.members.filter((m) => m.userId !== claim.userId);
    const hits = eventWideConflicts({ ...claim, claimId: claim.id }, others);
    const conflicts: NewNotification[] =
      hits.length > 0
        ? [
            {
              userId: claim.userId,
              eventId: event.id,
              message: conflictMessage(event.name, claim.dishName, hits),
            },
          ]
        : [];
    const reach = reachRows(
      event,
      [claim],
      { members: event.members, contents: () => before ?? null },
      event.members,
    );
    await notify([...conflicts, ...reach]);
  });
}

// A user's restriction list was replaced. Conflict warnings go out only for
// items that just became whole_event, so re-saving an unchanged list is
// quiet; reach warnings only for dishes that just crossed the line.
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
    const oldMe = toMemberRestrictions(userId, before.tags, before.custom);

    for (const { eventId } of user.memberships) {
      const event = await loadActiveEvent(eventId);
      if (!event) continue;
      const conflicts = conflictRows(event, added, userId);
      // Not their own dishes: nobody is told about their own restrictions.
      const reach = reachRows(
        event,
        event.claims.filter((c) => c.userId !== userId),
        {
          members: event.members.map((m) => (m.userId === userId ? oldMe : m)),
        },
        event.members,
      );
      await notify([...conflicts, ...reach]);
    }
  });
}
