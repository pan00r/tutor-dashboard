import type { BatchItem } from "drizzle-orm/batch";
import { drizzle } from "drizzle-orm/d1";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { z } from "zod";
import * as schema from "./db/schema";

export type App = { Bindings: Env; Variables: { tutorId: string; studentId: string } };
export type Ctx = Context<App>;

export const getDb = (env: Env) => drizzle(env.DB, { schema });
export type Db = ReturnType<typeof getDb>;

export type Statement = BatchItem<"sqlite">;
/** Runs the statements as one transaction. D1 refuses an empty batch. */
export const run = (db: Db, list: Statement[]) => (list.length ? db.batch(list as [Statement, ...Statement[]]) : Promise.resolve([]));

export const fail = (status: 400 | 401 | 403 | 404 | 409 | 413 | 429, message: string) => new HTTPException(status, { message });
export const notFound = () => fail(404, "Das gibt es nicht (mehr).");

export function check<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success) throw fail(400, result.error.issues[0]?.message ?? "Ungültige Eingabe.");
  return result.data;
}

export const body = async <T extends z.ZodType>(c: Ctx, schema: T) => check(schema, await c.req.json().catch(() => null));
