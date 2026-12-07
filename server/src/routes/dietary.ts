import { Router } from "express";
import { prisma } from "../db.js";
import { DishReachBody, type DietarySummary } from "@potluck/shared";
import {
  requireMember,
  fromEventParam,
  currentMembership,
} from "../middleware/event.js";
import {
  avoidListForViewer,
  dietGapsForViewer,
  dishReach,
  dishConflictsForViewer,
  slotGaps,
  toMemberRestrictions,
  type Dish,
} from "../dietary/conflicts.js";

// Dietary routes that belong to an event: /api/events/:eventId/dietary-summary.
// Mounted at /api in index.ts (after requireAuth), so the full path lives here.
const router = Router();

const memberSelect = {
  userId: true,
  user: {
    select: {
      restrictions: { select: { tag: true, severity: true } },
      customRestrictions: { select: { label: true, severity: true } },
    },
  },
} as const;

type MemberRow = {
  userId: number;
  user: {
    restrictions: Parameters<typeof toMemberRestrictions>[1];
    customRestrictions: Parameters<typeof toMemberRestrictions>[2];
  };
};

function toRestrictions(m: MemberRow) {
  return toMemberRestrictions(
    m.userId,
    m.user.restrictions,
    m.user.customRestrictions,
  );
}

// Everything the event board needs for dietary badges and gaps, computed for
// the caller. Members only. Works on cancelled events too (read-only).
router.get(
  "/events/:eventId/dietary-summary",
  requireMember(fromEventParam),
  async (req, res) => {
    const {
      eventId,
      userId: viewerId,
      role: viewerRole,
    } = currentMembership(req);

    const [members, claims, categories] = await Promise.all([
      prisma.eventMember.findMany({ where: { eventId }, select: memberSelect }),
      prisma.claim.findMany({
        where: { eventId },
        select: {
          id: true,
          userId: true,
          categoryId: true,
          contains: true,
          containsCustom: true,
        },
        orderBy: { id: "asc" },
      }),
      prisma.category.findMany({
        where: { eventId },
        select: {
          id: true,
          name: true,
          targetCount: true,
          _count: { select: { claims: true } },
        },
        orderBy: { id: "asc" },
      }),
    ]);

    const restrictions = members.map(toRestrictions);
    const viewer = restrictions.find((r) => r.userId === viewerId) ?? {
      userId: viewerId,
      items: [],
    };
    const dishes: Dish[] = claims.map((c) => ({
      claimId: c.id,
      categoryId: c.categoryId,
      contains: c.contains,
      containsCustom: c.containsCustom,
    }));
    const slots = categories.map((c) => ({
      id: c.id,
      name: c.name,
      targetCount: c.targetCount,
      filledCount: c._count.claims,
    }));

    const summary: DietarySummary = {
      dishes: claims.map((c, i) => {
        const d = dishes[i]!;
        const entry: DietarySummary["dishes"][number] = {
          claimId: d.claimId,
          conflicts: dishConflictsForViewer(d, restrictions, viewerId),
        };
        // Counts only go to the people who can act on them.
        if (viewerRole === "host" || c.userId === viewerId) {
          entry.reach = dishReach(d, restrictions);
        }
        return entry;
      }),
      slotGaps: slotGaps(slots),
      dietGaps: dietGapsForViewer(slots, dishes, viewer),
      avoid: avoidListForViewer(restrictions, viewerId),
      customTags: [
        ...new Set(
          restrictions.flatMap((r) =>
            r.items.filter((i) => i.kind === "custom").map((i) => i.item),
          ),
        ),
      ].sort(),
    };
    res.json(summary);
  },
);

// The live "N of M can eat" in the claim form: the reach a draft dish would
// have. Any member can ask, since anyone can claim a dish; like the summary,
// it returns counts per food and never says who.
router.post(
  "/events/:eventId/dish-reach",
  requireMember(fromEventParam),
  async (req, res) => {
    const parsed = DishReachBody.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: "Invalid dish", issues: parsed.error.issues });
    }
    const { eventId } = currentMembership(req);
    const members = await prisma.eventMember.findMany({
      where: { eventId },
      select: memberSelect,
    });
    res.json(dishReach(parsed.data, members.map(toRestrictions)));
  },
);

export default router;
