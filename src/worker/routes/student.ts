import { and, count, eq, inArray, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import {
  examInput, LIMITS, newTopic, pinLogin, ratingPatch, requestInput, seenInput, themePatch, type Rating, type StudentHome,
} from "../../shared/schemas";
import { berlinDay, berlinWeek } from "../../shared/time";
import { hmac, sameHash } from "../auth/crypto";
import { endSession, requireStudent, startSession } from "../auth/session";
import { addTopic, deletePhotoObjects, loadStudentData, markActive, servePhoto } from "../data";
import { activityWeeks, celebrations, exams, examTopics, requestPhotos, requests, students, subjects, topics } from "../db/schema";
import { type App, body, check, fail, getDb, notFound } from "../http";

const QUARTER_HOUR = 900_000;

const publicRoutes = new Hono<App>()
  .post("/login", async (c) => {
    const { token, pin } = await body(c, pinLogin);
    const db = getDb(c.env);
    const now = Date.now();
    const linkHash = await hmac(c.env.HMAC_SECRET, "link", token);
    // Count the attempt before checking it, in one statement, so parallel guesses can't slip past the lock.
    // Every fifth attempt locks for 15 minutes, doubling each time up to 16 hours.
    const student = await db.update(students).set({
      failedAttempts: sql`${students.failedAttempts} + 1`,
      lockedUntil: sql`CASE WHEN (${students.failedAttempts} + 1) % 5 = 0
        THEN ${now} + ${QUARTER_HOUR} * (1 << min((${students.failedAttempts} + 1) / 5 - 1, 6)) ELSE 0 END`,
    }).where(and(eq(students.linkHash, linkHash), sql`${students.lockedUntil} <= ${now}`)).returning().get();

    if (!student) {
      const locked = await db.select({ until: students.lockedUntil }).from(students).where(eq(students.linkHash, linkHash)).get();
      if (!locked) throw fail(401, "Dieser Link gilt nicht mehr. Frag nach einem neuen.");
      throw fail(429, `Zu viele Versuche. Probier es in ${Math.max(1, Math.ceil((locked.until - now) / 60_000))} Minuten noch einmal.`);
    }
    if (!sameHash(student.pinHash, await hmac(c.env.HMAC_SECRET, `pin:${student.id}`, pin))) throw fail(401, "Die PIN stimmt nicht.");
    await db.update(students).set({ failedAttempts: 0, lockedUntil: 0 }).where(eq(students.id, student.id));
    await startSession(c, "student", student.id);
    return c.json({ ok: true });
  })
  .post("/logout", async (c) => {
    await endSession(c, "student");
    return c.json({ ok: true });
  });

const isJpeg = (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

const privateRoutes = new Hono<App>()
  .use(requireStudent)

  .get("/home", async (c) => {
    const db = getDb(c.env);
    const id = c.get("studentId");
    const today = berlinDay();
    const [data, student, weeks, unseen] = await Promise.all([
      loadStudentData(db, id),
      db.select({ nickname: students.nickname, theme: students.theme }).from(students).where(eq(students.id, id)).get(),
      db.select({ week: activityWeeks.week }).from(activityWeeks).where(eq(activityWeeks.studentId, id)),
      db.select().from(celebrations).where(and(eq(celebrations.studentId, id), isNull(celebrations.seenAt))),
    ]);
    if (!student) throw notFound();
    const next = data.lessons.filter((l) => l.status === "planned" && l.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "99").localeCompare(b.time ?? "99"))[0];
    // Every field is listed by hand so paid status and private notes can never slip through.
    return c.json<StudentHome>({
      nickname: student.nickname,
      theme: student.theme,
      today,
      nextLesson: next ? { date: next.date, time: next.time } : null,
      lessons: data.lessons.filter((l) => l.status === "done")
        .map((l) => ({ id: l.id, date: l.date, time: l.time, summary: l.summary, topicIds: l.topicIds })),
      subjects: data.subjects,
      topics: data.topics,
      requests: data.requests,
      exams: data.exams.filter((e) => e.date >= today),
      activeWeeks: weeks.length,
      activeThisWeek: weeks.some((w) => w.week === berlinWeek()),
      celebrations: unseen.map((x) => ({ id: x.id, topicId: x.topicId, rating: x.rating as Rating })),
    });
  })

  .patch("/theme", async (c) => {
    const { theme } = await body(c, themePatch);
    await getDb(c.env).update(students).set({ theme }).where(eq(students.id, c.get("studentId")));
    return c.json({ ok: true });
  })

  .post("/requests", async (c) => {
    const db = getDb(c.env);
    const studentId = c.get("studentId");
    const form = await c.req.formData().catch(() => { throw fail(400, "Ungültige Eingabe."); });
    const input = check(requestInput, { text: form.get("text"), subjectId: form.get("subjectId") || null });
    if (input.subjectId) {
      const subject = await db.select().from(subjects).where(and(eq(subjects.id, input.subjectId), eq(subjects.studentId, studentId))).get();
      if (!subject) throw notFound();
    }
    const open = await db.select({ n: count() }).from(requests).where(and(eq(requests.studentId, studentId), isNull(requests.lessonId))).get();
    if ((open?.n ?? 0) >= LIMITS.openRequests) throw fail(409, "Du hast schon viele offene Wünsche. Lösche erst einen alten.");

    const files = form.getAll("photos") as unknown[];
    if (files.length > LIMITS.photos) throw fail(400, `Höchstens ${LIMITS.photos} Fotos.`);
    const photos: { id: string; key: string; bytes: Uint8Array }[] = [];
    for (const file of files) {
      if (!(file instanceof File)) throw fail(400, "Ungültiges Foto.");
      if (file.size > LIMITS.photoBytes) throw fail(413, "Das Foto ist zu groß.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (!isJpeg(bytes)) throw fail(400, "Dieses Foto-Format geht leider nicht.");
      photos.push({ id: crypto.randomUUID(), key: `${studentId}/${crypto.randomUUID()}.jpg`, bytes });
    }

    const id = crypto.randomUUID();
    try {
      await Promise.all(photos.map((p) => c.env.PHOTOS.put(p.key, p.bytes)));
      await db.batch([
        db.insert(requests).values({ id, studentId, ...input }),
        markActive(db, studentId),
        ...photos.map((p) => db.insert(requestPhotos).values({ id: p.id, requestId: id, r2Key: p.key })),
      ]);
    } catch (error) {
      await deletePhotoObjects(c.env, photos.map((p) => p.key));
      throw error;
    }
    return c.json({ id }, 201);
  })

  .delete("/requests/:id", async (c) => {
    const db = getDb(c.env);
    const own = and(eq(requests.id, c.req.param("id")), eq(requests.studentId, c.get("studentId")), isNull(requests.lessonId));
    if (!(await db.select().from(requests).where(own).get())) throw notFound();
    const photos = await db.select({ key: requestPhotos.r2Key }).from(requestPhotos).where(eq(requestPhotos.requestId, c.req.param("id")));
    await deletePhotoObjects(c.env, photos.map((p) => p.key));
    await db.delete(requests).where(own);
    return c.json({ ok: true });
  })

  .get("/photos/:id", async (c) => {
    const row = await getDb(c.env).select({ key: requestPhotos.r2Key }).from(requestPhotos)
      .innerJoin(requests, eq(requests.id, requestPhotos.requestId))
      .where(and(eq(requestPhotos.id, c.req.param("id")), eq(requests.studentId, c.get("studentId")))).get();
    return servePhoto(c.env, row?.key);
  })

  .post("/topics", async (c) => c.json(await addTopic(getDb(c.env), c.get("studentId"), "student", await body(c, newTopic)), 201))

  .patch("/topics/:id/rating", async (c) => {
    const { rating } = await body(c, ratingPatch);
    const db = getDb(c.env);
    const updated = await db.update(topics).set({ studentRating: rating })
      .where(and(eq(topics.id, c.req.param("id")), eq(topics.studentId, c.get("studentId")))).returning().get();
    if (!updated) throw notFound();
    await markActive(db, c.get("studentId"));
    return c.json({ ok: true });
  })

  .post("/exams", async (c) => {
    const input = await body(c, examInput);
    const db = getDb(c.env);
    const studentId = c.get("studentId");
    if (input.date < berlinDay()) throw fail(400, "Das Datum liegt in der Vergangenheit.");
    const data = await loadStudentData(db, studentId);
    if (!data.subjects.some((s) => s.id === input.subjectId)) throw notFound();
    if (data.exams.length >= 100) throw fail(409, "Hier sind schon sehr viele Prüfungen.");
    const topicIds = data.topics.filter((t) => t.subjectId === input.subjectId && input.topicIds.includes(t.id)).map((t) => t.id);
    const id = crypto.randomUUID();
    await db.batch([
      db.insert(exams).values({ id, studentId, subjectId: input.subjectId, date: input.date }),
      markActive(db, studentId),
      ...topicIds.map((topicId) => db.insert(examTopics).values({ examId: id, topicId })),
    ]);
    return c.json({ id }, 201);
  })

  .delete("/exams/:id", async (c) => {
    const gone = await getDb(c.env).delete(exams)
      .where(and(eq(exams.id, c.req.param("id")), eq(exams.studentId, c.get("studentId")))).returning().get();
    if (!gone) throw notFound();
    return c.json({ ok: true });
  })

  .post("/celebrations/seen", async (c) => {
    const { ids } = await body(c, seenInput);
    await getDb(c.env).update(celebrations).set({ seenAt: Date.now() })
      .where(and(eq(celebrations.studentId, c.get("studentId")), inArray(celebrations.id, ids.slice(0, 90))));
    return c.json({ ok: true });
  });

export const student = new Hono<App>().route("/", publicRoutes).route("/", privateRoutes);
