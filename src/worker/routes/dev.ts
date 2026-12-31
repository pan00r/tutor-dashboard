import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { startSession } from "../auth/session";
import { students } from "../db/schema";
import { type App, getDb, notFound } from "../http";

/**
 * Development only: open any student's view without their link and PIN.
 * index.ts mounts this only under `vite dev` and in tests; the host check is the second lock.
 */
export const dev = new Hono<App>()
  .use(async (c, next) => {
    if (!["localhost", "127.0.0.1"].includes(new URL(c.req.url).hostname)) throw notFound();
    await next();
  })
  .get("/students", async (c) => c.json(await getDb(c.env).select({ id: students.id, nickname: students.nickname }).from(students).orderBy(students.createdAt)))
  .post("/students/:id", async (c) => {
    const student = await getDb(c.env).select({ id: students.id }).from(students).where(eq(students.id, c.req.param("id"))).get();
    if (!student) throw notFound();
    await startSession(c, "student", student.id);
    return c.json({ ok: true });
  });
