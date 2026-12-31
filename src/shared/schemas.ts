import { z } from "zod";

// Zod otherwise probes for eval, which our content security policy blocks.
z.config({ jitless: true });

export const LIMITS = { photos: 3, photoBytes: 4_000_000, openRequests: 20 } as const;

const day = z.iso.date("Bitte gib ein gültiges Datum an.");
const id = z.string().min(1).max(64);
const line = (max: number) => z.string().trim().min(1, "Bitte fülle dieses Feld aus.").max(max, `Höchstens ${max} Zeichen.`);
export const rating = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type Rating = z.infer<typeof rating>;
export const RATING_LABELS: Record<Rating, string> = { 1: "wackelig", 2: "okay", 3: "sitzt" };

/** The colours a student can choose. Their values are in src/app/ui/styles.css. */
export const THEMES = ["blau", "tuerkis", "gruen", "orange", "rot", "pink", "lila", "grau"] as const;
export type Theme = (typeof THEMES)[number];
export const themePatch = z.object({ theme: z.enum(THEMES) });

export const pinLogin = z.object({ token: z.string().min(20).max(100), pin: z.string().regex(/^\d{6}$/, "Die PIN hat 6 Ziffern.") });
export const newStudent = z.object({ nickname: line(40), subjects: z.array(line(40)).min(1, "Gib mindestens ein Fach an.").max(10) });
export const renameStudent = z.object({ nickname: line(40) });
export const resetAccess = z.object({ what: z.enum(["link", "pin"]) });
export const newSubject = z.object({ name: line(40) });
export const newTopic = z.object({ subjectId: id, title: line(120) });
export const topicPatch = z.object({ title: line(120).optional(), rating: rating.optional() });
export const ratingPatch = z.object({ rating });
export const paidPatch = z.object({ paid: z.boolean() });
const lessonFields = {
  date: day,
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(),
  summary: z.string().trim().max(4000),
  privateNotes: z.string().trim().max(4000),
};
const lessonTopic = z.object({ subjectId: id, title: line(120) });
/** Only a lesson that took place can rate topics, be paid or cover requests. A planned one drops all three. */
export const lessonInput = z.discriminatedUnion("status", [
  z.object({ ...lessonFields, status: z.literal("planned"), topics: z.array(lessonTopic).max(20) }),
  z.object({
    ...lessonFields,
    status: z.literal("done"),
    topics: z.array(lessonTopic.extend({ rating: rating.nullable() })).max(20),
    paid: z.boolean(),
    requestIds: z.array(id).max(50),
  }),
]);
export type LessonInput = z.infer<typeof lessonInput>;
export const requestInput = z.object({ text: line(2000), subjectId: id.nullable() });
export const examInput = z.object({ subjectId: id, date: day, topicIds: z.array(id).max(30) });
export const seenInput = z.object({ ids: z.array(id).min(1).max(100) });

/** Topic and subject names are unique without regard to case. */
export const sameTitle = (a: string, b: string) => a.trim().toLocaleLowerCase("de") === b.trim().toLocaleLowerCase("de");

export type Subject = { id: string; name: string };
export type Topic = {
  id: string; subjectId: string; title: string;
  tutorRating: Rating | null; studentRating: Rating | null; createdBy: "tutor" | "student";
};
export type RequestItem = { id: string; text: string; subjectId: string | null; createdAt: number; lessonId: string | null; photoIds: string[] };
export type Exam = { id: string; subjectId: string; date: string; topicIds: string[] };
export type StudentLesson = { id: string; date: string; time: string | null; summary: string; topicIds: string[] };
export type TutorLesson = StudentLesson & { status: "planned" | "done"; privateNotes: string; paid: boolean };

/** Everything a student may see. Never add `paid` or `privateNotes` here. */
export type StudentHome = {
  nickname: string;
  theme: Theme;
  today: string;
  nextLesson: { date: string; time: string | null } | null;
  lessons: StudentLesson[];
  subjects: Subject[];
  topics: Topic[];
  requests: RequestItem[];
  exams: Exam[];
  activeWeeks: number;
  activeThisWeek: boolean;
  celebrations: { id: string; topicId: string; rating: Rating }[];
};

export type TutorStudent = {
  id: string; nickname: string; theme: Theme; today: string;
  subjects: Subject[]; topics: Topic[]; lessons: TutorLesson[]; requests: RequestItem[]; exams: Exam[];
};

export type OverviewStudent = {
  id: string; nickname: string; theme: Theme; subjects: string[];
  lastLesson: { id: string; date: string; paid: boolean; topics: string[]; summary: string } | null;
  nextLesson: { id: string; date: string; time: string | null } | null;
  /** Planned lessons whose day has passed but were never logged. */
  overdueLessons: { id: string; date: string }[];
  unpaidCount: number;
  openRequests: number;
  nextExam: { date: string; subject: string } | null;
};
export type Overview = { today: string; students: OverviewStudent[] };
export type Access = { link?: string; pin?: string };
