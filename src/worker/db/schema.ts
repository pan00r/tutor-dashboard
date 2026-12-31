import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { THEMES } from "../../shared/schemas";

const id = () => text().primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => integer().notNull().$defaultFn(() => Date.now());

export const tutors = sqliteTable("tutors", { id: id(), createdAt: createdAt() });
const tutorId = () => text().notNull().references(() => tutors.id, { onDelete: "cascade" });

export const passkeys = sqliteTable("passkeys", {
  id: text().primaryKey(),
  tutorId: tutorId(),
  publicKey: text().notNull(),
  counter: integer().notNull(),
  transports: text({ mode: "json" }).$type<string[]>(),
  createdAt: createdAt(),
});

export const recoveryCodes = sqliteTable("recovery_codes", {
  codeHash: text().primaryKey(),
  tutorId: tutorId(),
  usedAt: integer(),
});

export const challenges = sqliteTable("challenges", {
  id: id(),
  challenge: text().notNull(),
  kind: text({ enum: ["register", "login"] }).notNull(),
  expiresAt: integer().notNull(),
});

export const students = sqliteTable("students", {
  id: id(),
  tutorId: tutorId(),
  nickname: text().notNull(),
  theme: text({ enum: THEMES }).notNull().default("blau"),
  linkHash: text().notNull().unique(),
  pinHash: text().notNull(),
  failedAttempts: integer().notNull().default(0),
  lockedUntil: integer().notNull().default(0),
  createdAt: createdAt(),
});
const studentId = () => text().notNull().references(() => students.id, { onDelete: "cascade" });

/** Exactly one of tutorId / studentId is set. */
export const sessions = sqliteTable("sessions", {
  tokenHash: text().primaryKey(),
  tutorId: text().references(() => tutors.id, { onDelete: "cascade" }),
  studentId: text().references(() => students.id, { onDelete: "cascade" }),
  expiresAt: integer().notNull(),
});

export const subjects = sqliteTable(
  "subjects",
  { id: id(), studentId: studentId(), name: text().notNull() },
  (t) => [uniqueIndex("subjects_unique").on(t.studentId, sql`lower(${t.name})`)],
);
const subjectId = () => text().notNull().references(() => subjects.id, { onDelete: "cascade" });

export const lessons = sqliteTable(
  "lessons",
  {
    id: id(),
    studentId: studentId(),
    date: text().notNull(), // YYYY-MM-DD, Berlin calendar day
    time: text(), // HH:MM
    status: text({ enum: ["planned", "done"] }).notNull(),
    summary: text().notNull().default(""),
    privateNotes: text().notNull().default(""),
    paid: integer({ mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("lessons_student").on(t.studentId, t.date)],
);

/** Ratings: 1 wackelig, 2 okay, 3 sitzt, null = not rated yet. */
export const topics = sqliteTable(
  "topics",
  {
    id: id(),
    studentId: studentId(),
    subjectId: subjectId(),
    title: text().notNull(),
    tutorRating: integer(),
    studentRating: integer(),
    createdBy: text({ enum: ["tutor", "student"] }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("topics_unique").on(t.subjectId, sql`lower(${t.title})`)],
);
const topicId = () => text().notNull().references(() => topics.id, { onDelete: "cascade" });

export const lessonTopics = sqliteTable(
  "lesson_topics",
  { lessonId: text().notNull().references(() => lessons.id, { onDelete: "cascade" }), topicId: topicId() },
  (t) => [primaryKey({ columns: [t.lessonId, t.topicId] })],
);

/** A request is done exactly when it is linked to the lesson that covered it. */
export const requests = sqliteTable(
  "requests",
  {
    id: id(),
    studentId: studentId(),
    subjectId: text().references(() => subjects.id, { onDelete: "set null" }),
    text: text().notNull(),
    lessonId: text().references(() => lessons.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("requests_student").on(t.studentId)],
);

export const requestPhotos = sqliteTable("request_photos", {
  id: id(),
  requestId: text().notNull().references(() => requests.id, { onDelete: "cascade" }),
  r2Key: text().notNull(),
  createdAt: createdAt(),
});

export const exams = sqliteTable("exams", {
  id: id(),
  studentId: studentId(),
  subjectId: subjectId(),
  date: text().notNull(),
});

export const examTopics = sqliteTable(
  "exam_topics",
  { examId: text().notNull().references(() => exams.id, { onDelete: "cascade" }), topicId: topicId() },
  (t) => [primaryKey({ columns: [t.examId, t.topicId] })],
);

/** One row per ISO week with activity. Rows are only added, so the count never drops. */
export const activityWeeks = sqliteTable(
  "activity_weeks",
  { studentId: studentId(), week: text().notNull() },
  (t) => [primaryKey({ columns: [t.studentId, t.week] })],
);

export const celebrations = sqliteTable("celebrations", {
  id: id(),
  studentId: studentId(),
  topicId: topicId(),
  rating: integer().notNull(),
  seenAt: integer(),
});
