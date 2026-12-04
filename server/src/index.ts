import "dotenv/config";
import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import cors from "cors";
import { HttpError } from "./middleware/event.js";
import { Prisma } from "./generated/prisma/client.js";
import { requireAuth } from "./middleware/auth.js";
import meRouter from "./routes/me.js";
import eventsRouter from "./routes/events.js";
import categoryItemRouter from "./routes/categories.js";
import claimItemRouter from "./routes/claims.js";
import pollsRouter from "./routes/polls.js";
import invitesRouter from "./routes/invites.js";
import restrictionsRouter from "./routes/restrictions.js";
import dietaryRouter from "./routes/dietary.js";
import notificationsRouter from "./routes/notifications.js";

const app = express();
const clientOrigin = process.env.CLIENT_ORIGIN;
if (clientOrigin) {
  app.use(cors({ origin: clientOrigin.split(",") }));
}
app.use(express.json());

// index.ts
app.get("/api/health", (_req, res) => res.json({ ok: true }));
// Mounted before requireAuth: invite previews are public, so the router handles auth per route.
app.use("/api/invites", invitesRouter);
app.use("/api", requireAuth);
app.use("/api/me/restrictions", restrictionsRouter);
app.use("/api/me", meRouter);
app.use("/api/events", eventsRouter);
app.use("/api/categories", categoryItemRouter);
app.use("/api/claims", claimItemRouter);
app.use("/api", pollsRouter); // /api/events/:eventId/polls, /api/claims/:claimId/polls, /api/polls/:pollId
app.use("/api/notifications", notificationsRouter);
app.use("/api", dietaryRouter); // /api/events/:eventId/dietary-summary

// Turns errors thrown by routes and middleware into JSON responses.
// HttpError keeps its status. Prisma P2025 (record vanished, usually a race after
// the middleware check) → 404. Anything else is a bug → 500.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  } else if (
    err instanceof Prisma.PrismaClientKnownRequestError &&
    err.code === "P2025"
  ) {
    return res.status(404).json({ error: "Not found" });
  }
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`API on :${port}`));
