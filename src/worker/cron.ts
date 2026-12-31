import { eq, lt, lte } from "drizzle-orm";
import { addDays, berlinDay } from "../shared/time";
import { deletePhotoObjects } from "./data";
import { challenges, lessons, requestPhotos, requests, sessions } from "./db/schema";
import { getDb } from "./http";

const DAY = 86_400_000;

/** Photos go 30 days after the lesson that covered them, or 90 days after upload if none did. */
export async function cleanUp(env: Env, now = Date.now()) {
  const db = getDb(env);
  const lessonLimit = addDays(berlinDay(now), -30);
  const rows = await db.select({ id: requestPhotos.id, key: requestPhotos.r2Key, createdAt: requestPhotos.createdAt, lessonDate: lessons.date })
    .from(requestPhotos).innerJoin(requests, eq(requests.id, requestPhotos.requestId)).leftJoin(lessons, eq(lessons.id, requests.lessonId));
  const due = rows.filter((r) => (r.lessonDate ? r.lessonDate <= lessonLimit : r.createdAt <= now - 90 * DAY));
  await deletePhotoObjects(env, due.map((r) => r.key));
  for (const r of due) await db.delete(requestPhotos).where(eq(requestPhotos.id, r.id));
  await db.batch([
    db.delete(sessions).where(lte(sessions.expiresAt, now)),
    db.delete(challenges).where(lt(challenges.expiresAt, now)),
  ]);
  return due.length;
}
