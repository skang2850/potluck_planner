import { Router } from "express";
import { prisma } from "../db.js";
import type { DietarySummary } from "@potluck/shared";
import {
  requireMember,
  fromEventParam,
  currentMembership,
} from "../middleware/event.js";
import {
  avoidListForViewer,
  dietGapsForViewer,
  dishConflictsForViewer,
  slotGaps,
  toMemberRestrictions,
  type Dish,
} from "../dietary/conflicts.js";

// Dietary routes that belong to an event: /api/events/:eventId/dietary-summary.
// Mounted at /api in index.ts (after requireAuth), so the full path lives here.
const router = Router();

// Everything the event board needs for dietary badges and gaps, computed for
// the caller. Members only. Works on cancelled events too (read-only).
router.get(
  "/events/:eventId/dietary-summary",
  requireMember(fromEventParam),
  async (req, res) => {
    const { eventId, userId: viewerId } = currentMembership(req);

    const [members, claims, categories] = await Promise.all([
      prisma.eventMember.findMany({
        where: { eventId },
        select: {
          userId: true,
          user: {
            select: {
              restrictions: { select: { tag: true, severity: true } },
              customRestrictions: { select: { label: true, severity: true } },
            },
          },
        },
      }),
      prisma.claim.findMany({
        where: { eventId },
        select: {
          id: true,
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

    const restrictions = members.map((m) =>
      toMemberRestrictions(
        m.userId,
        m.user.restrictions,
        m.user.customRestrictions,
      ),
    );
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
      dishes: dishes.map((d) => ({
        claimId: d.claimId,
        conflicts: dishConflictsForViewer(d, restrictions, viewerId),
      })),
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

export default router;
