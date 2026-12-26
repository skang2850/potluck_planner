import type { Request, Response, NextFunction } from "express";
import { auth } from "../firebase.js";
import { prisma } from "../db.js";
import { Prisma, type User } from "../generated/prisma/client.js";

declare global {
  namespace Express {
    interface Request {
      // Set by requireAuth. Routes mounted after it can rely on it being present.
      user?: User;
    }
  }
}

// Local development only: lets curl/Postman act as any user by sending
// `X-Dev-Uid: <firebaseUid>` (e.g. seed-alice) instead of a Firebase token.
// Opt-in via its own variable so an unset NODE_ENV on a host can't enable it.
const DEV_AUTH_BYPASS = process.env.DEV_AUTH_BYPASS === "true";
if (DEV_AUTH_BYPASS) {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "DEV_AUTH_BYPASS must not be enabled when NODE_ENV=production",
    );
  }
  console.warn(
    "⚠️  DEV_AUTH_BYPASS is on: X-Dev-Uid header skips token verification",
  );
}

type Identity = { uid: string; email?: string; name?: string; dev?: true };

// Returns who the request is from, or null if it isn't authenticated.
async function identify(req: Request): Promise<Identity | null> {
  const devUid = req.headers["x-dev-uid"];
  if (DEV_AUTH_BYPASS && typeof devUid === "string" && devUid !== "") {
    return { uid: devUid, dev: true };
  }

  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  try {
    const decoded = await auth.verifyIdToken(header.slice(7));
    return { uid: decoded.uid, email: decoded.email, name: decoded.name };
  } catch {
    return null;
  }
}

// Verifies the caller and attaches the matching database user,
// creating the row on the user's first request.
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const identity = await identify(req);
  if (!identity) {
    return res.status(401).json({ error: "Missing or invalid token" });
  }
  req.user = await findOrCreateUser(identity);
  next();
}

// Like requireAuth, but lets signed-out requests through with req.user unset.
// For pages anyone can see, like invite previews. A missing or invalid token counts as signed out.
export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  const identity = await identify(req);
  if (identity) req.user = await findOrCreateUser(identity);
  next();
}

// Returns the database user for this identity, creating the row the first time.
async function findOrCreateUser(identity: Identity): Promise<User> {
  // Only dev-bypass users get a placeholder email; a real Firebase account
  // without one (e.g. phone sign-in) is stored with an empty email.
  const email = identity.dev
    ? `${identity.uid}@dev.local`
    : (identity.email ?? "");

  let user = await prisma.user.findUnique({
    where: { firebaseUid: identity.uid },
  });
  if (!user) {
    // First request from this user. If two first requests race, one create fails on
    // the unique firebaseUid (P2002); that request just reads the row the other made.
    try {
      user = await prisma.user.create({
        data: {
          firebaseUid: identity.uid,
          email,
          name: identity.name || email.split("@")[0] || identity.uid,
        },
      });
    } catch (e) {
      if (!(
        e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002"
      ))
        throw e;
      user = await prisma.user.findUniqueOrThrow({
        where: { firebaseUid: identity.uid },
      });
    }
  } else if (!identity.dev && identity.email && user.email !== email) {
    // Keep email in sync with Firebase; leave name alone so edits made in the app stick.
    // Dev-bypass requests leave existing (seeded) rows untouched.
    user = await prisma.user.update({
      where: { id: user.id },
      data: { email },
    });
  }
  return user;
}

// For use inside handlers: returns req.user, or throws if requireAuth didn't run.
export function currentUser(req: Request): User {
  if (!req.user)
    throw new Error("currentUser() called on a route without requireAuth");
  return req.user;
}
