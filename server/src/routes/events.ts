import express from "express";
import { Router } from "express";
import { prisma } from "../db.js";
import membersRouter from "./members.js";
import categoriesRouter from "./categories.js";
import claimsRouter from "./claims.js";
import { currentUser } from "../middleware/auth.js";

const router = Router(); 
router.get("/", async (req, res) => { 
    const user = currentUser(req);
    const memberships = await prisma.eventMember.findMany({
        where: { userId: user.id, event: { cancelledAt: null } },
        include: { event: true },
        orderBy: { event: { startTime: "asc" } },
    });
    res.json(memberships.map(m => ({ ...m.event, role: m.role })));
});
router.post("/", async (req, res) => {
    const user = currentUser(req);
    const { inviteCode } = req.body;
});
// router.get("/:eventId", async (req, res) => { ... });
// router.use("/:eventId/members", membersRouter);
// router.use("/:eventId/categories", categoriesRouter);
// router.use("/:eventId/claims", claimsRouter);

export default router;