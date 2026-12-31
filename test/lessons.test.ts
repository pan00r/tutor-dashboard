import { expect, it } from "vitest";
import { call, detail, home, lesson, newStudentFor, newTutor } from "./helpers";

async function setup() {
  const tutor = await newTutor();
  const s = await newStudentFor(tutor);
  const subjectId = (await home(s.cookie)).subjects[0]!.id;
  const log = (over: Parameters<typeof lesson>[0]) => call(tutor, "POST", `/tutor/students/${s.id}/lessons`, lesson(over));
  const topic = (rating: 1 | 2 | 3 | null, title = "Brüche") => ({ subjectId, title, rating });
  return { tutor, s, log, topic };
}

it("lets a planned lesson neither rate, celebrate nor count as paid", async () => {
  const { tutor, s, log, topic } = await setup();
  await log({ topics: [topic(1)] });
  await log({ status: "planned", date: "2099-01-01", paid: true, topics: [topic(3), topic(3, "Terme")] });
  const d = await detail(tutor, s.id);
  expect(d.topics.map((t) => [t.title, t.tutorRating])).toEqual([["Brüche", 1], ["Terme", null]]);
  expect(d.lessons.find((l) => l.status === "planned")).toMatchObject({ paid: false, topicIds: expect.any(Array) });
  expect((await home(s.cookie)).celebrations).toHaveLength(0);
});

it("counts rows naming the same topic once, and the last rating wins", async () => {
  const { tutor, s, log, topic } = await setup();
  await log({ topics: [topic(1)] });
  await log({ topics: [topic(3), topic(1, "brüche"), topic(null)] });
  await log({ topics: [topic(2, "Terme"), topic(3, "terme")] });
  const d = await detail(tutor, s.id);
  expect(d.topics.map((t) => [t.title, t.tutorRating])).toEqual([["Brüche", 1], ["Terme", 3]]);
  expect(d.lessons.map((l) => l.topicIds.length)).toEqual([1, 1, 1]);
  expect((await home(s.cookie)).celebrations).toHaveLength(0);
});
