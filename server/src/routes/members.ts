import { Router } from "express";
import { requireHost } from "../middleware/event.js";
import { prisma } from "../db.js";

const router = Router({ mergeParams: true }); // needed to read :eventId

// TODO: implement
router.get("/", async (_req, res) => {
  res.status(501).json({ error: "Not implemented" });
});

// TODO: implement
router.post("/", requireHost, async (_req, res) => {
  res.status(501).json({ error: "Not implemented" });
});

export default router;
