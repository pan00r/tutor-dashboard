import { eq } from "drizzle-orm";
import { type LessonInput, type Rating, sameTitle } from "../shared/schemas";
import { assertTopicRoom, loadStudentData, tutorRatingStatements } from "./data";
import { lessons, lessonTopics, requests, topics } from "./db/schema";
import { type Db, notFound, run, type Statement } from "./http";

type Row = { subjectId: string; title: string; rating: Rating | null };

/** One row per topic, however often it was entered. The last rating given wins. */
function mergeRows(input: LessonInput) {
  const rows: Row[] = input.status === "done" ? input.topics : input.topics.map((t) => ({ ...t, rating: null }));
  const merged: Row[] = [];
  for (const row of rows) {
    const same = merged.find((m) => m.subjectId === row.subjectId && sameTitle(m.title, row.title));
    if (same) same.rating = row.rating ?? same.rating;
    else merged.push({ ...row });
  }
  return merged;
}

/** Creates the lesson, or replaces it when an id is given, in one transaction. */
export async function saveLesson(db: Db, studentId: string, lessonId: string | null, input: LessonInput) {
  const id = lessonId ?? crypto.randomUUID();
  const data = await loadStudentData(db, studentId);
  const { date, time, status, summary, privateNotes } = input;
  const fields = { date, time, status, summary, privateNotes, paid: input.status === "done" && input.paid };

  const statements: Statement[] = [
    lessonId ? db.update(lessons).set(fields).where(eq(lessons.id, id)) : db.insert(lessons).values({ id, studentId, ...fields }),
    db.delete(lessonTopics).where(eq(lessonTopics.lessonId, id)),
  ];

  const created: Row[] = [];
  for (const row of mergeRows(input)) {
    if (!data.subjects.some((s) => s.id === row.subjectId)) throw notFound();
    const known = data.topics.find((t) => t.subjectId === row.subjectId && sameTitle(t.title, row.title));
    const topicId = known?.id ?? crypto.randomUUID();
    if (!known) {
      assertTopicRoom([...data.topics, ...created].filter((t) => t.subjectId === row.subjectId).length);
      created.push(row);
      statements.push(db.insert(topics).values({
        id: topicId, studentId, subjectId: row.subjectId, title: row.title, tutorRating: row.rating, createdBy: "tutor",
      }));
    } else if (row.rating) {
      statements.push(...tutorRatingStatements(db, { ...known, studentId }, row.rating));
    }
    statements.push(db.insert(lessonTopics).values({ lessonId: id, topicId }));
  }

  const covered = new Set(input.status === "done" ? input.requestIds : []);
  for (const r of data.requests) {
    if (covered.has(r.id) && r.lessonId === null) statements.push(db.update(requests).set({ lessonId: id }).where(eq(requests.id, r.id)));
    if (!covered.has(r.id) && r.lessonId === id) statements.push(db.update(requests).set({ lessonId: null }).where(eq(requests.id, r.id)));
  }
  await run(db, statements);
  return id;
}
