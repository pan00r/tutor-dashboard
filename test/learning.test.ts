import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { addDays, berlinDay } from "../src/shared/time";
import { cleanUp } from "../src/worker/cron";
import { activityWeeks, requestPhotos } from "../src/worker/db/schema";
import { call, db, detail, home, lesson, newStudentFor, newTutor, requestForm } from "./helpers";

async function setup() {
  const tutor = await newTutor();
  const s = await newStudentFor(tutor);
  const subjectId = (await home(s.cookie)).subjects[0]!.id;
  const log = (over: Parameters<typeof lesson>[0]) => call(tutor, "POST", `/tutor/students/${s.id}/lessons`, lesson(over));
  return { tutor, s, subjectId, log };
}

it("celebrates each step up exactly once, and only steps up", async () => {
  const { s, subjectId, log } = await setup();
  const rate = (rating: 1 | 2 | 3) => log({ topics: [{ subjectId, title: "brüche", rating }] });
  await log({ topics: [{ subjectId, title: "Brüche", rating: 1 }] });
  expect((await home(s.cookie)).celebrations).toHaveLength(0);
  await rate(2);
  await rate(3);
  const [party, ...rest] = (await home(s.cookie)).celebrations;
  expect(party!.rating).toBe(3);
  expect(rest).toHaveLength(0);
  await call(s.cookie, "POST", "/student/celebrations/seen", { ids: [party!.id] });
  expect((await home(s.cookie)).celebrations).toHaveLength(0);
  await rate(3);
  await rate(2);
  const after = await home(s.cookie);
  expect(after.celebrations).toHaveLength(0);
  expect(after.topics).toHaveLength(1);
});

it("does not celebrate a student's own rating", async () => {
  const { s, subjectId } = await setup();
  const topic = await (await call(s.cookie, "POST", "/student/topics", { subjectId, title: "Terme" })).json<{ id: string }>();
  for (const rating of [1, 3]) await call(s.cookie, "PATCH", `/student/topics/${topic.id}/rating`, { rating });
  const h = await home(s.cookie);
  expect(h.topics[0]).toMatchObject({ studentRating: 3, tutorRating: null });
  expect(h.celebrations).toHaveLength(0);
});

it("counts active weeks once and never loses them after a gap", async () => {
  const { s } = await setup();
  expect(await home(s.cookie)).toMatchObject({ activeWeeks: 0, activeThisWeek: false });
  await db().insert(activityWeeks).values([{ studentId: s.id, week: "2025-W01" }, { studentId: s.id, week: "2025-W20" }]);
  await call(s.cookie, "POST", "/student/requests", requestForm("A"));
  await call(s.cookie, "POST", "/student/requests", requestForm("B"));
  expect(await home(s.cookie)).toMatchObject({ activeWeeks: 3, activeThisWeek: true });
});

it("closes requests with a lesson and reopens them when it is deleted", async () => {
  const { tutor, s, log } = await setup();
  const { id } = await (await call(s.cookie, "POST", "/student/requests", requestForm("Hilfe"))).json<{ id: string }>();
  await log({ status: "planned", date: "2099-01-01", requestIds: [id] });
  expect((await home(s.cookie)).requests[0]!.lessonId).toBeNull();
  const { id: lessonId } = await (await log({ requestIds: [id] })).json<{ id: string }>();
  expect((await home(s.cookie)).requests[0]!.lessonId).toBe(lessonId);
  expect((await call(s.cookie, "DELETE", `/student/requests/${id}`)).status).toBe(404);
  await call(tutor, "DELETE", `/tutor/lessons/${lessonId}`);
  expect((await detail(tutor, s.id)).requests[0]!.lessonId).toBeNull();
});

it("rejects bad photos", async () => {
  const { s } = await setup();
  const png = requestForm("x");
  png.append("photos", new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "x.jpg", { type: "image/jpeg" }));
  expect((await call(s.cookie, "POST", "/student/requests", png)).status).toBe(400);
  expect((await call(s.cookie, "POST", "/student/requests", requestForm("x", 4))).status).toBe(400);
  expect((await env.PHOTOS.list({ prefix: s.id })).objects).toHaveLength(0);
});

it("deletes only photos that are due", async () => {
  const { s, log } = await setup();
  const today = berlinDay();
  const add = async (name: string) => {
    const { id } = await (await call(s.cookie, "POST", "/student/requests", requestForm(name, 1))).json<{ id: string }>();
    return id;
  };
  await log({ date: addDays(today, -30), requestIds: [await add("due lesson")] });
  await log({ date: addDays(today, -29), requestIds: [await add("recent lesson")] });
  const old = await add("old and open");
  await db().update(requestPhotos).set({ createdAt: Date.now() - 91 * 86_400_000 }).where(eq(requestPhotos.requestId, old));
  await add("new and open");

  expect(await cleanUp(env)).toBe(2);
  const left = (await home(s.cookie)).requests.filter((r) => r.photoIds.length).map((r) => r.text).sort();
  expect(left).toEqual(["new and open", "recent lesson"]);
  expect((await env.PHOTOS.list({ prefix: s.id })).objects).toHaveLength(2);
});
