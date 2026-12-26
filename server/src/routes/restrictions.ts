import { Router } from "express";
import { prisma } from "../db.js";
import { currentUser } from "../middleware/auth.js";
import { onRestrictionsChanged } from "../hooks/dietary.js";
import { PutRestrictionsBody, type MyRestrictions } from "@potluck/shared";

// Mounted at /api/me/restrictions, after requireAuth. Restrictions belong to
// the user, not to an event, so they apply to every event the user is in.
const router = Router();

async function loadRestrictions(userId: number): Promise<MyRestrictions> {
  const [tags, custom] = await Promise.all([
    prisma.userRestriction.findMany({
      where: { userId },
      select: { tag: true, severity: true },
      orderBy: { tag: "asc" },
    }),
    prisma.userCustomRestriction.findMany({
      where: { userId },
      select: { label: true, severity: true },
      orderBy: { label: "asc" },
    }),
  ]);
  return { tags, custom };
}

// My restrictions.
router.get("/", async (req, res) => {
  res.json(await loadRestrictions(currentUser(req).id));
});

// Replace my whole list, mark the survey as filled in, then re-check my
// events for new conflicts.
router.put("/", async (req, res) => {
  const user = currentUser(req);
  const parsed = PutRestrictionsBody.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Invalid restrictions", issues: parsed.error.issues });
  }
  const { tags, custom } = parsed.data;
  const before = await loadRestrictions(user.id);

  await prisma.$transaction([
    prisma.userRestriction.deleteMany({ where: { userId: user.id } }),
    prisma.userCustomRestriction.deleteMany({ where: { userId: user.id } }),
    prisma.userRestriction.createMany({
      data: tags.map((t) => ({ userId: user.id, ...t })),
    }),
    prisma.userCustomRestriction.createMany({
      data: custom.map((c) => ({ userId: user.id, ...c })),
    }),
    // Any save counts as filling in the survey, even an empty list ("none").
    prisma.user.update({
      where: { id: user.id },
      data: { restrictionsSetAt: new Date() },
    }),
  ]);

  await onRestrictionsChanged(user.id, before);
  res.json(await loadRestrictions(user.id));
});

export default router;
