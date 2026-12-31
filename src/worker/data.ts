import { and, asc, desc, eq, isNull } from "drizzle-orm";
import type { Exam, Rating, RequestItem, Topic } from "../shared/schemas";
import { berlinWeek } from "../shared/time";
import {
  activityWeeks, celebrations, examTopics, exams, lessons, lessonTopics, requestPhotos, requests, subjects, topics,
} from "./db/schema";
import { type Db, fail, notFound } from "./http";

export const sameTitle = (a: string, b: string) => a.trim().toLocaleLowerCase("de") === b.trim().toLocaleLowerCase("de");

/** Loads everything that belongs to one student, in a single round trip. */
export async function loadStudentData(db: Db, studentId: string) {
  const [subjectRows, topicRows, lessonRows, lessonLinks, requestRows, photoRows, examRows, examLinks] = await db.batch([
    db.select({ id: subjects.id, name: subjects.name }).from(subjects).where(eq(subjects.studentId, studentId)).orderBy(asc(subjects.name)),
    db.select().from(topics).where(eq(topics.studentId, studentId)).orderBy(asc(topics.createdAt)),
    db.select().from(lessons).where(eq(lessons.studentId, studentId)).orderBy(desc(lessons.date), desc(lessons.time), desc(lessons.createdAt)),
    db.select({ parent: lessonTopics.lessonId, topicId: lessonTopics.topicId }).from(lessonTopics)
      .innerJoin(lessons, eq(lessons.id, lessonTopics.lessonId)).where(eq(lessons.studentId, studentId)),
    db.select().from(requests).where(eq(requests.studentId, studentId)).orderBy(desc(requests.createdAt)),
    db.select({ id: requestPhotos.id, requestId: requestPhotos.requestId }).from(requestPhotos)
      .innerJoin(requests, eq(requests.id, requestPhotos.requestId)).where(eq(requests.studentId, studentId)),
    db.select().from(exams).where(eq(exams.studentId, studentId)).orderBy(asc(exams.date)),
    db.select({ parent: examTopics.examId, topicId: examTopics.topicId }).from(examTopics)
      .innerJoin(exams, eq(exams.id, examTopics.examId)).where(eq(exams.studentId, studentId)),
  ]);
  const linked = (links: { parent: string; topicId: string }[], id: string) => links.filter((l) => l.parent === id).map((l) => l.topicId);
  return {
    subjects: subjectRows,
    topics: topicRows.map(toTopic),
    lessons: lessonRows.map((l) => ({
      id: l.id, date: l.date, time: l.time, status: l.status, summary: l.summary, privateNotes: l.privateNotes, paid: l.paid,
      topicIds: linked(lessonLinks, l.id),
    })),
    requests: requestRows.map((r): RequestItem => ({
      id: r.id, text: r.text, subjectId: r.subjectId, createdAt: r.createdAt, lessonId: r.lessonId,
      photoIds: photoRows.filter((p) => p.requestId === r.id).map((p) => p.id),
    })),
    exams: examRows.map((e): Exam => ({ id: e.id, subjectId: e.subjectId, date: e.date, topicIds: linked(examLinks, e.id) })),
  };
}

export const toTopic = (t: typeof topics.$inferSelect): Topic => ({
  id: t.id, subjectId: t.subjectId, title: t.title, createdBy: t.createdBy,
  tutorRating: t.tutorRating as Rating | null, studentRating: t.studentRating as Rating | null,
});

export async function addTopic(db: Db, studentId: string, by: "tutor" | "student", input: { subjectId: string; title: string }) {
  const subject = await db.select().from(subjects).where(and(eq(subjects.id, input.subjectId), eq(subjects.studentId, studentId))).get();
  if (!subject) throw notFound();
  const existing = await db.select().from(topics).where(eq(topics.subjectId, subject.id));
  if (existing.some((t) => sameTitle(t.title, input.title))) throw fail(409, "Dieses Thema gibt es schon.");
  if (existing.length >= 300) throw fail(409, "Hier sind schon sehr viele Themen.");
  return toTopic(await db.insert(topics).values({ ...input, studentId, createdBy: by }).returning().get());
}

/** Statements for a new tutor rating. Only a real step up earns a celebration; an unseen older one is replaced. */
export function tutorRatingStatements(db: Db, topic: { id: string; studentId: string; tutorRating: number | null }, next: Rating) {
  if (topic.tutorRating === next) return [];
  const update = db.update(topics).set({ tutorRating: next }).where(eq(topics.id, topic.id));
  const clear = db.delete(celebrations).where(and(eq(celebrations.topicId, topic.id), isNull(celebrations.seenAt)));
  const improved = topic.tutorRating !== null && next > topic.tutorRating;
  return improved
    ? [update, clear, db.insert(celebrations).values({ studentId: topic.studentId, topicId: topic.id, rating: next })]
    : [update, clear];
}

export const markActive = (db: Db, studentId: string) =>
  db.insert(activityWeeks).values({ studentId, week: berlinWeek() }).onConflictDoNothing();

export async function deletePhotoObjects(env: Env, keys: string[]) {
  for (let i = 0; i < keys.length; i += 1000) await env.PHOTOS.delete(keys.slice(i, i + 1000));
}

export async function servePhoto(env: Env, key: string | undefined) {
  const object = key ? await env.PHOTOS.get(key) : null;
  if (!object) throw notFound();
  return new Response(object.body, {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "Content-Disposition": "inline" },
  });
}
