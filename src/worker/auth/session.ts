import { and, eq, gt } from "drizzle-orm";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { sessions } from "../db/schema";
import { type App, type Ctx, fail, getDb } from "../http";
import { hmac, randomToken } from "./crypto";

const DAYS = { tutor: 14, student: 30 } as const;
type Role = keyof typeof DAYS;
const cookieName = (role: Role) => `${role}_session`;

export async function startSession(c: Ctx, role: Role, id: string) {
  const token = randomToken();
  const maxAge = DAYS[role] * 86_400;
  await getDb(c.env).insert(sessions).values({
    tokenHash: await hmac(c.env.HMAC_SECRET, "session", token),
    tutorId: role === "tutor" ? id : null,
    studentId: role === "student" ? id : null,
    expiresAt: Date.now() + maxAge * 1000,
  });
  setCookie(c, cookieName(role), token, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/api",
    maxAge,
    // Safari drops Secure cookies on http://localhost, so only relax it there.
    secure: new URL(c.req.url).protocol === "https:",
  });
}

export async function endSession(c: Ctx, role: Role) {
  const token = getCookie(c, cookieName(role));
  if (token) await getDb(c.env).delete(sessions).where(eq(sessions.tokenHash, await hmac(c.env.HMAC_SECRET, "session", token)));
  deleteCookie(c, cookieName(role), { path: "/api" });
}

export async function currentUser(c: Ctx, role: Role): Promise<string | null> {
  const token = getCookie(c, cookieName(role));
  if (!token) return null;
  const row = await getDb(c.env).select().from(sessions)
    .where(and(eq(sessions.tokenHash, await hmac(c.env.HMAC_SECRET, "session", token)), gt(sessions.expiresAt, Date.now()))).get();
  return (role === "tutor" ? row?.tutorId : row?.studentId) ?? null;
}

const require = (role: Role) =>
  createMiddleware<App>(async (c, next) => {
    const id = await currentUser(c, role);
    if (!id) throw fail(401, "Bitte melde dich an.");
    c.set(role === "tutor" ? "tutorId" : "studentId", id);
    await next();
  });
export const requireTutor = require("tutor");
export const requireStudent = require("student");
