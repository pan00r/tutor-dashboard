/** What is still ahead for a student. Server and app both read it from here, so they cannot disagree. */
type Planned = { date: string; time: string | null; status: "planned" | "done" };

/** Earliest first. A lesson without a time comes after the timed ones of its day. */
export const nextLesson = <T extends Planned>(lessons: T[], today: string): T | undefined =>
  lessons
    .filter((l) => l.status === "planned" && l.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "99").localeCompare(b.time ?? "99"))[0];

export const upcomingExams = <T extends { date: string }>(exams: T[], today: string) => exams.filter((e) => e.date >= today);

export const openRequests = <T extends { lessonId: string | null }>(requests: T[]) => requests.filter((r) => !r.lessonId);
