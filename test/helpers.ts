import { env, exports } from "cloudflare:workers";
import { hmac, randomToken } from "../src/worker/auth/crypto";
import { sessions, tutors } from "../src/worker/db/schema";
import { getDb } from "../src/worker/http";
import type { LessonInput, StudentHome, TutorStudent } from "../src/shared/schemas";

export const ORIGIN = "http://localhost";
export const db = () => getDb(env);

export async function call(cookie: string, method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const form = body instanceof FormData;
  const worker = (exports as unknown as { default: { fetch(request: Request): Promise<Response> } }).default;
  return worker.fetch(new Request(`${ORIGIN}/api${path}`, {
    method,
    headers: { Cookie: cookie, Origin: ORIGIN, ...(body && !form ? { "Content-Type": "application/json" } : {}), ...headers },
    body: form ? body : body ? JSON.stringify(body) : undefined,
  }));
}

export async function newTutor() {
  const t = await db().insert(tutors).values({}).returning().get();
  const token = randomToken();
  await db().insert(sessions).values({
    tokenHash: await hmac(env.HMAC_SECRET, "session", token), tutorId: t.id, expiresAt: Date.now() + 100_000,
  });
  return `tutor_session=${token}`;
}

export const login = (token: string, pin: string) => call("", "POST", "/student/login", { token, pin });
export const cookieOf = (res: Response) => res.headers.get("Set-Cookie")!.split(";")[0]!;

export async function newStudentFor(tutor: string, nickname = "Fuchs", subjects = ["Mathe"]) {
  const res = await call(tutor, "POST", "/tutor/students", { nickname, subjects });
  const { id, link, pin } = await res.json<{ id: string; link: string; pin: string }>();
  const token = link.split("#")[1]!;
  return { id, token, pin, cookie: cookieOf(await login(token, pin)) };
}

export const home = async (cookie: string) => (await call(cookie, "GET", "/student/home")).json<StudentHome>();
export const detail = async (tutor: string, id: string) => (await call(tutor, "GET", `/tutor/students/${id}`)).json<TutorStudent>();

type Done = Extract<LessonInput, { status: "done" }>;
/** A request body, so it may carry fields that a planned lesson has to ignore. */
export const lesson = (over: Partial<Omit<Done, "status"> & { status: LessonInput["status"] }> = {}) => ({
  date: "2026-01-10", time: null, status: "done", summary: "", privateNotes: "", paid: false, topics: [], requestIds: [], ...over,
});

export function requestForm(text: string, photos = 0) {
  const form = new FormData();
  form.set("text", text);
  for (let i = 0; i < photos; i++) form.append("photos", new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, i])], "p.jpg", { type: "image/jpeg" }));
  return form;
}
