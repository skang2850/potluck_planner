import { Router } from "express";
import { prisma } from "../db.js";
import { Prisma } from "../generated/prisma/client.js";
import { UpdateCategoryBody, CreateClaimBody } from "@potluck/shared";
import {
  requireMember,
  fromCategoryParam,
  requireHost,
  requireActiveEvent,
  currentMembership,
} from "../middleware/event.js";
import { toCategoryDetail, toClaimDetail } from "../serializers.js";
import { onDishSaved } from "../hooks/dietary.js";

// Routes for one category: /api/categories/:categoryId, plus creating its claims.
// Creating a category lives in events.ts (POST /api/events/:eventId/categories).
const router = Router();

const hostOfActiveEvent = [
  requireMember(fromCategoryParam),
  requireHost,
  requireActiveEvent,
];

// Rename a category or change its target count.
// The target may go below the number of claims; the category then shows as over-filled.
router.patch("/:categoryId", ...hostOfActiveEvent, async (req, res) => {
  const parsed = UpdateCategoryBody.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Invalid category", issues: parsed.error.issues });
  }
  try {
    const category = await prisma.category.update({
      where: { id: Number(req.params.categoryId) },
      data: parsed.data,
      include: { claims: { orderBy: { id: "asc" } } },
    });
    res.json(toCategoryDetail(category));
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
});

// Claim a dish in this category. Any member can do this, and a category may go
// over its target: the target is a goal, not a cap.
router.post(
  "/:categoryId/claims",
  requireMember(fromCategoryParam),
  requireActiveEvent,
  async (req, res) => {
    const parsed = CreateClaimBody.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: "Invalid claim", issues: parsed.error.issues });
    }
    const membership = currentMembership(req);
    const claim = await prisma.claim.create({
      data: {
        ...parsed.data,
        categoryId: Number(req.params.categoryId),
        eventId: membership.eventId,
        userId: membership.userId,
      },
    });
    await onDishSaved(claim.id);
    res.status(201).json(toClaimDetail(claim));
  },
);

// Delete a category. Its claims are deleted with it (cascade in the schema),
// so the frontend should confirm first when filledCount > 0.
router.delete("/:categoryId", ...hostOfActiveEvent, async (req, res) => {
  await prisma.category.delete({
    where: { id: Number(req.params.categoryId) },
  });
  res.status(204).end();
});

export default router;
