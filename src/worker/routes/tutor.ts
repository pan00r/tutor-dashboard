import { and, eq, inArray } from "drizzle-orm";
import { Hono } from "hono";
import {
  lessonInput, newStudent, newSubject, newTopic, paidPatch, renameStudent, resetAccess, sameTitle, topicPatch,
  type Overview, type OverviewStudent, type TutorStudent,
} from "../../shared/schemas";
import { berlinDay } from "../../shared/time";
import { nextLesson, openRequests, upcomingExams } from "../../shared/upcoming";
import { hmac, randomPin, randomToken } from "../auth/crypto";
import { requireTutor } from "../auth/session";
import { addTopic, deletePhotoObjects, loadStudentData, servePhoto, tutorRatingStatements } from "../data";
import { lessons, requestPhotos, requests, sessions, students, subjects, topics } from "../db/schema";
import { type App, body, type Ctx, fail, getDb, notFound, run, type Statement } from "../http";
import { saveLesson } from "../lessons";

async function ownStudent(c: Ctx, id: string) {
  const student = await getDb(c.env).select().from(students).where(and(eq(students.id, id), eq(students.tutorId, c.get("tutorId")))).get();
  if (!student) throw notFound();
  return student;
}

async function ownLesson(c: Ctx, id: string) {
  const row = await getDb(c.env).select({ lesson: lessons }).from(lessons).innerJoin(students, eq(students.id, lessons.studentId))
    .where(and(eq(lessons.id, id), eq(students.tutorId, c.get("tutorId")))).get();
  if (!row) throw notFound();
  return row.lesson;
}

async function ownTopic(c: Ctx, id: string) {
  const row = await getDb(c.env).select({ topic: topics }).from(topics).innerJoin(students, eq(students.id, topics.studentId))
    .where(and(eq(topics.id, id), eq(students.tutorId, c.get("tutorId")))).get();
  if (!row) throw notFound();
  return row.topic;
}

const linkFor = (c: Ctx, token: string) => `${new URL(c.req.url).origin}/s#${token}`;

export const tutor = new Hono<App>()
  .use(requireTutor)

  .get("/overview", async (c) => {
    const db = getDb(c.env);
    const today = berlinDay();
    const rows = await db.select().from(students).where(eq(students.tutorId, c.get("tutorId"))).orderBy(students.createdAt);
    const result = await Promise.all(rows.map(async (s): Promise<OverviewStudent> => {
      const data = await loadStudentData(db, s.id);
      const done = data.lessons.filter((l) => l.status === "done");
      // Lessons come newest first; overdue ones are listed oldest first.
      const overdue = data.lessons.filter((l) => l.status === "planned" && l.date < today).reverse();
      const last = done[0];
      const next = nextLesson(data.lessons, today);
      const exam = upcomingExams(data.exams, today)[0];
      return {
        id: s.id, nickname: s.nickname, theme: s.theme, subjects: data.subjects.map((x) => x.name),
        lastLesson: last ? {
          id: last.id, date: last.date, paid: last.paid, summary: last.summary,
          topics: data.topics.filter((t) => last.topicIds.includes(t.id)).map((t) => t.title),
        } : null,
        nextLesson: next ? { id: next.id, date: next.date, time: next.time } : null,
        overdueLessons: overdue.map((l) => ({ id: l.id, date: l.date })),
        unpaidCount: done.filter((l) => !l.paid).length,
        openRequests: openRequests(data.requests).length,
        nextExam: exam ? { date: exam.date, subject: data.subjects.find((x) => x.id === exam.subjectId)?.name ?? "" } : null,
      };
    }));
    return c.json<Overview>({ today, students: result });
  })

  .post("/students", async (c) => {
    const input = await body(c, newStudent);
    const db = getDb(c.env);
    const names = input.subjects.filter((n, i, all) => all.findIndex((m) => sameTitle(m, n)) === i);
    const id = crypto.randomUUID();
    const token = randomToken();
    const pin = randomPin();
    await db.batch([
      db.insert(students).values({
        id, tutorId: c.get("tutorId"), nickname: input.nickname,
        linkHash: await hmac(c.env.HMAC_SECRET, "link", token), pinHash: await hmac(c.env.HMAC_SECRET, `pin:${id}`, pin),
      }),
      db.insert(subjects).values(names.map((name) => ({ studentId: id, name }))),
    ]);
    return c.json({ id, link: linkFor(c, token), pin }, 201);
  })

  .get("/students/:id", async (c) => {
    const student = await ownStudent(c, c.req.param("id"));
    const data = await loadStudentData(getDb(c.env), student.id);
    return c.json<TutorStudent>({ id: student.id, nickname: student.nickname, theme: student.theme, today: berlinDay(), ...data });
  })

  .patch("/students/:id", async (c) => {
    const student = await ownStudent(c, c.req.param("id"));
    await getDb(c.env).update(students).set(await body(c, renameStudent)).where(eq(students.id, student.id));
    return c.json({ ok: true });
  })

  .delete("/students/:id", async (c) => {
    const student = await ownStudent(c, c.req.param("id"));
    const db = getDb(c.env);
    const photos = await db.select({ key: requestPhotos.r2Key }).from(requestPhotos)
      .innerJoin(requests, eq(requests.id, requestPhotos.requestId)).where(eq(requests.studentId, student.id));
    await deletePhotoObjects(c.env, photos.map((p) => p.key));
    await db.delete(students).where(eq(students.id, student.id));
    return c.json({ ok: true });
  })

  .post("/students/:id/access", async (c) => {
    const student = await ownStudent(c, c.req.param("id"));
    const { what } = await body(c, resetAccess);
    const db = getDb(c.env);
    const token = randomToken();
    const pin = randomPin();
    const change = what === "link"
      ? { linkHash: await hmac(c.env.HMAC_SECRET, "link", token) }
      : { pinHash: await hmac(c.env.HMAC_SECRET, `pin:${student.id}`, pin) };
    await db.batch([
      db.update(students).set({ ...change, failedAttempts: 0, lockedUntil: 0 }).where(eq(students.id, student.id)),
      db.delete(sessions).where(eq(sessions.studentId, student.id)),
    ]);
    return c.json(what === "link" ? { link: linkFor(c, token) } : { pin });
  })

  .post("/students/:id/subjects", async (c) => {
    const student = await ownStudent(c, c.req.param("id"));
    const { name } = await body(c, newSubject);
    const db = getDb(c.env);
    const existing = await db.select().from(subjects).where(eq(subjects.studentId, student.id));
    if (existing.some((s) => sameTitle(s.name, name))) throw fail(409, "Dieses Fach gibt es schon.");
    await db.insert(subjects).values({ studentId: student.id, name });
    return c.json({ ok: true }, 201);
  })

  .post("/students/:id/topics", async (c) => {
    const student = await ownStudent(c, c.req.param("id"));
    return c.json(await addTopic(getDb(c.env), student.id, "tutor", await body(c, newTopic)), 201);
  })

  .patch("/topics/:id", async (c) => {
    const topic = await ownTopic(c, c.req.param("id"));
    const input = await body(c, topicPatch);
    const db = getDb(c.env);
    const statements: Statement[] = [];
    if (input.title) {
      const siblings = await db.select().from(topics).where(eq(topics.subjectId, topic.subjectId));
      if (siblings.some((t) => t.id !== topic.id && sameTitle(t.title, input.title!))) throw fail(409, "Dieses Thema gibt es schon.");
      statements.push(db.update(topics).set({ title: input.title }).where(eq(topics.id, topic.id)));
    }
    if (input.rating) statements.push(...tutorRatingStatements(db, topic, input.rating));
    await run(db, statements);
    return c.json({ ok: true });
  })

  .delete("/topics/:id", async (c) => {
    const topic = await ownTopic(c, c.req.param("id"));
    await getDb(c.env).delete(topics).where(eq(topics.id, topic.id));
    return c.json({ ok: true });
  })

  .post("/students/:id/lessons", async (c) => {
    const student = await ownStudent(c, c.req.param("id"));
    return c.json({ id: await saveLesson(getDb(c.env), student.id, null, await body(c, lessonInput)) }, 201);
  })

  .put("/lessons/:id", async (c) => {
    const lesson = await ownLesson(c, c.req.param("id"));
    await saveLesson(getDb(c.env), lesson.studentId, lesson.id, await body(c, lessonInput));
    return c.json({ id: lesson.id });
  })

  .patch("/lessons/:id/paid", async (c) => {
    const lesson = await ownLesson(c, c.req.param("id"));
    await getDb(c.env).update(lessons).set(await body(c, paidPatch)).where(eq(lessons.id, lesson.id));
    return c.json({ ok: true });
  })

  .delete("/lessons/:id", async (c) => {
    const lesson = await ownLesson(c, c.req.param("id"));
    await getDb(c.env).delete(lessons).where(eq(lessons.id, lesson.id));
    return c.json({ ok: true });
  })

  .get("/photos/:id", async (c) => {
    const mine = getDb(c.env).select({ id: students.id }).from(students).where(eq(students.tutorId, c.get("tutorId")));
    const row = await getDb(c.env).select({ key: requestPhotos.r2Key }).from(requestPhotos)
      .innerJoin(requests, eq(requests.id, requestPhotos.requestId))
      .where(and(eq(requestPhotos.id, c.req.param("id")), inArray(requests.studentId, mine))).get();
    return servePhoto(c.env, row?.key);
  });
