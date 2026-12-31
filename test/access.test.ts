import { env, exports } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { sessions, students } from "../src/worker/db/schema";
import { call, cookieOf, db, detail, home, lesson, login, newStudentFor, newTutor, ORIGIN, requestForm } from "./helpers";

it("requires the right login for each side", async () => {
  const tutor = await newTutor();
  const a = await newStudentFor(tutor);
  expect((await call("", "GET", "/tutor/overview")).status).toBe(401);
  expect((await call("", "GET", "/student/home")).status).toBe(401);
  expect((await call(a.cookie, "GET", "/tutor/overview")).status).toBe(401);
  expect((await call(a.cookie.replace("student_", "tutor_"), "GET", "/tutor/overview")).status).toBe(401);
  expect((await call(tutor.replace("tutor_", "student_"), "GET", "/student/home")).status).toBe(401);
});

it("refuses writes from another site", async () => {
  const tutor = await newTutor();
  const input = { nickname: "X", subjects: ["Mathe"] };
  expect((await call(tutor, "POST", "/tutor/students", input, { Origin: "https://evil.example" })).status).toBe(403);
  expect((await call(tutor, "POST", "/tutor/students", input, { Origin: ORIGIN })).status).toBe(201);
});

it("keeps students out of each other's data", async () => {
  const tutor = await newTutor();
  const a = await newStudentFor(tutor, "Fuchs");
  const b = await newStudentFor(tutor, "Eule");
  await call(b.cookie, "POST", "/student/requests", requestForm("Geheim", 1));
  const subjectId = (await home(b.cookie)).subjects[0]!.id;
  await call(b.cookie, "POST", "/student/topics", { subjectId, title: "Brüche" });
  await call(b.cookie, "POST", "/student/exams", { subjectId, date: "2099-01-01", topicIds: [] });
  const secret = await home(b.cookie);
  const photo = secret.requests[0]!.photoIds[0]!;

  expect((await call(b.cookie, "GET", `/student/photos/${photo}`)).status).toBe(200);
  expect((await call(tutor, "GET", `/tutor/photos/${photo}`)).status).toBe(200);
  expect((await call(a.cookie, "GET", `/student/photos/${photo}`)).status).toBe(404);
  expect((await call(a.cookie, "DELETE", `/student/requests/${secret.requests[0]!.id}`)).status).toBe(404);
  expect((await call(a.cookie, "PATCH", `/student/topics/${secret.topics[0]!.id}/rating`, { rating: 3 })).status).toBe(404);
  expect((await call(a.cookie, "DELETE", `/student/exams/${secret.exams[0]!.id}`)).status).toBe(404);
  expect((await call(a.cookie, "POST", "/student/topics", { subjectId, title: "Neu" })).status).toBe(404);
  expect(await home(b.cookie)).toEqual(secret);
  expect(JSON.stringify(await home(a.cookie))).not.toContain("Geheim");
});

it("keeps tutors out of each other's data", async () => {
  const one = await newTutor();
  const two = await newTutor();
  const s = await newStudentFor(one);
  const { id: lessonId } = await (await call(one, "POST", `/tutor/students/${s.id}/lessons`, lesson())).json<{ id: string }>();
  expect((await call(two, "GET", `/tutor/students/${s.id}`)).status).toBe(404);
  expect((await call(two, "PUT", `/tutor/lessons/${lessonId}`, lesson())).status).toBe(404);
  expect((await call(two, "PATCH", `/tutor/lessons/${lessonId}/paid`, { paid: true })).status).toBe(404);
  expect((await call(two, "DELETE", `/tutor/students/${s.id}`)).status).toBe(404);
});

it("never sends paid status or private notes to students", async () => {
  const tutor = await newTutor();
  const s = await newStudentFor(tutor);
  await call(tutor, "POST", `/tutor/students/${s.id}/lessons`, lesson({ summary: "Sichtbar", privateNotes: "NUR FÜR MICH", paid: true }));
  await call(tutor, "POST", `/tutor/students/${s.id}/lessons`, lesson({ status: "planned", date: "2099-01-01", privateNotes: "NUR FÜR MICH" }));
  const text = await (await call(s.cookie, "GET", "/student/home")).text();
  expect(text).toContain("Sichtbar");
  expect(text).not.toMatch(/paid|privateNotes|NUR FÜR MICH/);
});

it("saves a student's colour for both sides and leaves other students alone", async () => {
  const tutor = await newTutor();
  const a = await newStudentFor(tutor, "Fuchs");
  const b = await newStudentFor(tutor, "Eule");
  expect((await call(a.cookie, "PATCH", "/student/theme", { theme: "lila" })).status).toBe(200);
  expect((await call(a.cookie, "PATCH", "/student/theme", { theme: "neon" })).status).toBe(400);
  expect((await call("", "PATCH", "/student/theme", { theme: "rot" })).status).toBe(401);
  expect((await home(a.cookie)).theme).toBe("lila");
  expect((await detail(tutor, a.id)).theme).toBe("lila");
  expect((await home(b.cookie)).theme).toBe("blau");
  expect((await home(a.cookie)).activeWeeks).toBe(0);
});

it("locks after five wrong PINs, even in parallel, and a reset unlocks", async () => {
  const tutor = await newTutor();
  const s = await newStudentFor(tutor);
  const wrong = s.pin === "000000" ? "111111" : "000000";
  const results = await Promise.all(Array.from({ length: 12 }, () => login(s.token, wrong)));
  expect(results.filter((r) => r.status === 401)).toHaveLength(5);
  expect(results.filter((r) => r.status === 429)).toHaveLength(7);
  expect((await login(s.token, s.pin)).status).toBe(429);

  // Once the lock has passed, five more misses lock for twice as long.
  await db().update(students).set({ lockedUntil: 0 }).where(eq(students.id, s.id));
  for (let i = 0; i < 5; i++) await login(s.token, wrong);
  const row = await db().select().from(students).where(eq(students.id, s.id)).get();
  expect(row!.lockedUntil - Date.now()).toBeGreaterThan(25 * 60_000);

  const { pin } = await (await call(tutor, "POST", `/tutor/students/${s.id}/access`, { what: "pin" })).json<{ pin: string }>();
  expect((await call(s.cookie, "GET", "/student/home")).status).toBe(401);
  expect((await login(s.token, pin)).status).toBe(200);
});

it("replaces links and expires sessions", async () => {
  const tutor = await newTutor();
  const s = await newStudentFor(tutor);
  const cookie = (await login(s.token, s.pin)).headers.get("Set-Cookie")!;
  expect(cookie).toContain("Max-Age=2592000");
  expect(cookie).toContain("HttpOnly");
  await db().update(sessions).set({ expiresAt: Date.now() - 1 }).where(eq(sessions.studentId, s.id));
  expect((await call(s.cookie, "GET", "/student/home")).status).toBe(401);
  await call(tutor, "POST", `/tutor/students/${s.id}/access`, { what: "link" });
  expect((await login(s.token, s.pin)).status).toBe(401);
});

it("removes a student completely, photos included", async () => {
  const tutor = await newTutor();
  const s = await newStudentFor(tutor);
  await call(s.cookie, "POST", "/student/requests", requestForm("Hilfe", 2));
  expect((await env.PHOTOS.list({ prefix: s.id })).objects).toHaveLength(2);
  await call(tutor, "DELETE", `/tutor/students/${s.id}`);
  expect((await env.PHOTOS.list({ prefix: s.id })).objects).toHaveLength(0);
  expect((await call(s.cookie, "GET", "/student/home")).status).toBe(401);
  expect(await env.DB.prepare("SELECT count(*) n FROM requests").first("n")).toBe(0);
});

it("only sets up the first passkey with the setup code", async () => {
  const wrong = await call("", "POST", "/auth/register/options", { setupCode: "nope" });
  expect(wrong.status).toBe(403);
  expect((await call("", "POST", "/auth/register/options", { setupCode: env.SETUP_CODE })).status).toBe(200);
  expect((await call("", "POST", "/auth/recovery", { code: "aaaaa-bbbbb" })).status).toBe(401);
});

it("does not mix up students in the tutor view", async () => {
  const tutor = await newTutor();
  const a = await newStudentFor(tutor, "Fuchs", ["Mathe", "Physik", "mathe"]);
  await newStudentFor(tutor, "Eule", ["Englisch"]);
  expect((await detail(tutor, a.id)).subjects.map((s) => s.name)).toEqual(["Mathe", "Physik"]);
});

it("lets development open a student view, on localhost only", async () => {
  const s = await newStudentFor(await newTutor(), "Dachs");
  const res = await call("", "POST", `/dev/students/${s.id}`);
  expect((await home(cookieOf(res))).nickname).toBe("Dachs");
  const worker = (exports as unknown as { default: { fetch(request: Request): Promise<Response> } }).default;
  expect((await worker.fetch(new Request("https://nachhilfe.example/api/dev/students"))).status).toBe(404);
});

it("answers a missing or broken sign-in body with 400", async () => {
  for (const path of ["/auth/register/options", "/auth/register/verify", "/auth/login/verify", "/auth/recovery"]) {
    for (const body of [undefined, { response: "nonsense" }]) {
      const res = await call("", "POST", path, body, { "Content-Type": "application/json" });
      // Options takes no response field, so a body with only that is just a wrong setup code.
      const expected = path === "/auth/register/options" && body ? 403 : 400;
      expect([path, res.status]).toEqual([path, expected]);
    }
  }
});
