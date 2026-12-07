import { Router } from "express";
import { prisma } from "../db.js";
import { UpdateClaimBody } from "@potluck/shared";
import {
  requireMember,
  fromClaimParam,
  requireClaimOwnerOrHost,
  requireActiveEvent,
} from "../middleware/event.js";
import { toClaimDetail } from "../serializers.js";
import { onDishSaved } from "../hooks/dietary.js";

// Routes for one claim: /api/claims/:claimId.
// Creating a claim lives in categories.ts (POST /api/categories/:categoryId/claims).
const router = Router();

const ownerOrHostOfActiveEvent = [
  requireMember(fromClaimParam),
  requireClaimOwnerOrHost,
  requireActiveEvent,
];

// Edit a dish. The owner or a host can do this.
router.patch("/:claimId", ...ownerOrHostOfActiveEvent, async (req, res) => {
  const parsed = UpdateClaimBody.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Invalid claim", issues: parsed.error.issues });
  }
  const claimId = Number(req.params.claimId);
  // What the dish contained before, so the reach warning only fires when
  // this edit is what pushed it over the line.
  const before = await prisma.claim.findUniqueOrThrow({
    where: { id: claimId },
    select: { contains: true, containsCustom: true },
  });
  const claim = await prisma.claim.update({
    where: { id: claimId },
    data: parsed.data,
  });
  await onDishSaved(claim.id, before);
  res.json(toClaimDetail(claim));
});

// Remove a dish. The owner or a host can do this.
router.delete("/:claimId", ...ownerOrHostOfActiveEvent, async (req, res) => {
  await prisma.claim.deleteMany({ where: { id: Number(req.params.claimId) } });
  res.status(204).end();
});

export default router;
