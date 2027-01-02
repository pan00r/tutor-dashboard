import { useState } from "react";
import { RATING_LABELS, sameTitle, type Exam, type Rating, type Topic } from "../../src/shared/schemas";
import { sample } from "./data";

export const RATINGS = [1, 2, 3] as const;
let ids = 0;

/** Everything in memory. A reload, another variant or R starts over. */
export function useProto() {
  const [home, setHome] = useState(sample);
  const [asked, setAsked] = useState<ReadonlySet<string>>(new Set());
  const [said, setSaid] = useState("");
  const patch = (p: Partial<typeof home>) => setHome((h) => ({ ...h, ...p }));

  return {
    home, said, asked: asked.size,
    queue: home.topics.filter((t) => !asked.has(t.id) && t.studentRating !== 3).sort((a, b) => (a.studentRating ?? 0) - (b.studentRating ?? 0)),
    rate(topic: Topic, rating: Rating) {
      setAsked((old) => new Set(old).add(topic.id));
      setSaid(`${topic.title} liegt jetzt bei ${RATING_LABELS[rating]}.`);
      setHome((h) => ({
        ...h, activeThisWeek: true, activeWeeks: h.activeWeeks + (h.activeThisWeek ? 0 : 1),
        topics: h.topics.map((t) => (t.id === topic.id ? { ...t, studentRating: rating } : t)),
      }));
    },
    /** False if the subject already has it. */
    addTopic(subjectId: string, title: string) {
      if (home.topics.some((t) => t.subjectId === subjectId && sameTitle(t.title, title))) return false;
      patch({ topics: [...home.topics, { id: `n${++ids}`, subjectId, title: title.trim(), studentRating: null, tutorRating: null, createdBy: "student" }] });
      setSaid(`${title.trim()} ist angelegt.`);
      return true;
    },
    addWish: (text: string, subjectId: string | null) => setHome((h) => ({
      ...h, activeThisWeek: true, activeWeeks: h.activeWeeks + (h.activeThisWeek ? 0 : 1),
      requests: [{ id: `n${++ids}`, text, subjectId, createdAt: 0, lessonId: null, photoIds: [] }, ...h.requests],
    })),
    removeWish: (id: string) => patch({ requests: home.requests.filter((r) => r.id !== id) }),
    addExam: (exam: Omit<Exam, "id">) => patch({ exams: [...home.exams, { ...exam, id: `n${++ids}` }].sort((a, b) => a.date.localeCompare(b.date)) }),
    removeExam: (id: string) => patch({ exams: home.exams.filter((e) => e.id !== id) }),
    setTheme: (theme: typeof home.theme) => patch({ theme }),
  };
}
export type Proto = ReturnType<typeof useProto>;
