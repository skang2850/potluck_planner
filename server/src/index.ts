import "dotenv/config";
import express from "express";
import cors from "cors";
import { prisma } from "./db.js";
import { requireAuth } from "./middleware/auth.js";
import meRouter from "./routes/me.js";
import eventsRouter from "./routes/events.js";
import categoryItemRouter from "./routes/categories.js";
import claimItemRouter from "./routes/claims.js";
import pollsRouter from "./routes/polls.js";

const app = express();
const clientOrigin = process.env.CLIENT_ORIGIN;
if (clientOrigin) {
  app.use(cors({ origin: clientOrigin.split(",") }));
}
app.use(express.json());

// index.ts
app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api", requireAuth);
app.use("/api/me", meRouter);
app.use("/api/events", eventsRouter);
app.use("/api/categories", categoryItemRouter);
app.use("/api/claims", claimItemRouter);
app.use("/api/polls", pollsRouter);

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`API on :${port}`));
