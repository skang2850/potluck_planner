import { Router } from "express";
import { currentUser } from "../middleware/auth.js";

const router = Router({ mergeParams: true });
router.get("/", (req, res) => res.json(currentUser(req)));

export default router;
