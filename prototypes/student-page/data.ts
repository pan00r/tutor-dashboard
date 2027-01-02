import type { Rating, StudentHome, Topic } from "../../src/shared/schemas";
import { addDays, berlinDay } from "../../src/shared/time";

/** All invented. ?daten=leer has no topics yet, ?daten=ein-fach one subject, ?daten=viel a long list. */
export function sample(): StudentHome {
  const kind = new URLSearchParams(location.search).get("daten");
  const today = berlinDay();
  const subjects = [{ id: "m", name: "Mathe" }, { id: "p", name: "Physik" }, { id: "e", name: "Englisch" }];
  const t = (id: string, subjectId: string, title: string, studentRating: Rating | null, tutorRating: Rating | null = null): Topic =>
    ({ id, subjectId, title, studentRating, tutorRating, createdBy: "tutor" });
  let topics = [
    t("1", "m", "Lineare Gleichungen", 3, 3),
    t("2", "m", "Quadratische Ergänzung", null, 1),
    t("3", "m", "Satz des Pythagoras", 2, 2),
    t("4", "m", "Terme mit Klammern", 1, 2),
    t("5", "m", "Brüche kürzen und erweitern", 3),
    t("6", "m", "Wahrscheinlichkeit beim Würfeln", null),
    t("7", "m", "Parabeln: $y = ax^2 + c$", null),
    t("8", "p", "Geschwindigkeit und Beschleunigung", 1, 1),
    t("9", "p", "Ohmsches Gesetz", null, 2),
    t("10", "p", "Kräfte zeichnen", 2),
    t("11", "e", "Simple past oder present perfect", null),
    t("12", "e", "If-Sätze Typ 2", 2, 1),
    t("13", "e", "Unregelmäßige Verben", 3, 2),
  ];
  if (kind === "leer") topics = [];
  if (kind === "viel") topics = [...topics, ...Array.from({ length: 24 }, (_, i) => t(`v${i}`, "mpe"[i % 3]!, `Übungsthema ${i + 1}`, ([null, 1, 2, 3] as const)[i % 4]!))];
  if (kind === "ein-fach") topics = topics.filter((x) => x.subjectId === "m");
  return {
    nickname: "Fuchs", theme: "blau", today, nextLesson: { date: addDays(today, 3), time: "16:00" },
    subjects: kind === "ein-fach" ? subjects.slice(0, 1) : subjects, topics,
    lessons: [
      { id: "l2", date: addDays(today, -4), time: "16:00", summary: "Quadratische Ergänzung angefangen, Aufgaben 3 und 4.", topicIds: topics.length ? ["2", "4"] : [] },
      { id: "l1", date: addDays(today, -11), time: "16:00", summary: "Pythagoras an der Leiter geübt.", topicIds: topics.length ? ["3"] : [] },
    ],
    requests: kind === "leer" ? [] : [
      { id: "r1", text: "Aufgabe 4b verstehe ich nicht", subjectId: "m", createdAt: 0, lessonId: null, photoIds: [] },
      { id: "r2", text: "Können wir Vokabeln für den Test abfragen?", subjectId: "e", createdAt: 0, lessonId: null, photoIds: [] },
    ],
    exams: kind === "leer" ? [] : [
      { id: "x1", subjectId: "m", date: addDays(today, 9), topicIds: ["2", "3"] },
      ...(kind === "ein-fach" ? [] : [{ id: "x2", subjectId: "e", date: addDays(today, 16), topicIds: ["12"] }]),
    ],
    activeWeeks: kind === "leer" ? 0 : 9, activeThisWeek: false, celebrations: [],
  };
}
