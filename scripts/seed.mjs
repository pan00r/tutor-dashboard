// Adds three invented students to the local database and prints their links and PINs.
import { execFileSync } from "node:child_process";
import { createHmac, randomBytes, randomInt, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const secret = /^HMAC_SECRET=(.+)$/m.exec(readFileSync(".dev.vars", "utf8"))?.[1];
if (!secret) throw new Error("HMAC_SECRET fehlt. Starte zuerst einmal `pnpm dev`.");
const hmac = (purpose, value) => createHmac("sha256", secret).update(`${purpose}:${value}`).digest("base64url");
const day = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const now = Date.now();

const people = [
  { name: "Fuchs", subjects: { Mathe: [["Lineare Gleichungen", 3, 2], ["Brüche kürzen", 2, 1], ["Satz des Pythagoras $a^2+b^2=c^2$", 1, 1]], Physik: [["Kräfte", 2, 3]] } },
  { name: "Eule", subjects: { Englisch: [["Simple Past", 3, 3], ["If-Sätze", 1, 2]] } },
  { name: "Biber", subjects: { Mathe: [] } },
];
const sql = [`INSERT INTO tutors (id, createdAt) SELECT '${randomUUID()}', ${now} WHERE NOT EXISTS (SELECT 1 FROM tutors);`];
const out = [];
for (const p of people) {
  const id = randomUUID();
  const token = randomBytes(32).toString("base64url");
  const pin = String(randomInt(1_000_000)).padStart(6, "0");
  sql.push(`INSERT INTO students (id, tutorId, nickname, linkHash, pinHash, createdAt) SELECT '${id}', id, '${p.name}', '${hmac("link", token)}', '${hmac(`pin:${id}`, pin)}', ${now} FROM tutors LIMIT 1;`);
  const lesson = randomUUID();
  const hasTopics = Object.values(p.subjects).flat().length > 0;
  if (hasTopics) {
    sql.push(`INSERT INTO lessons (id, studentId, date, status, summary, privateNotes, paid, createdAt) VALUES ('${lesson}', '${id}', '${day(-6)}', 'done', 'Wir haben Aufgaben aus dem Buch gerechnet und die Regeln wiederholt.', 'Braucht mehr Zeit beim Lesen der Aufgabe.', 0, ${now});`);
    sql.push(`INSERT INTO lessons (id, studentId, date, time, status, createdAt) VALUES ('${randomUUID()}', '${id}', '${day(2)}', '16:30', 'planned', ${now});`);
    sql.push(`INSERT INTO requests (id, studentId, text, createdAt) VALUES ('${randomUUID()}', '${id}', 'Können wir die Hausaufgabe von Dienstag durchgehen?', ${now});`);
    for (const week of ["2026-W47", "2026-W48", "2026-W50", "2026-W51"]) sql.push(`INSERT INTO activity_weeks (studentId, week) VALUES ('${id}', '${week}');`);
  }
  for (const [name, topics] of Object.entries(p.subjects)) {
    const subject = randomUUID();
    sql.push(`INSERT INTO subjects (id, studentId, name) VALUES ('${subject}', '${id}', '${name}');`);
    topics.forEach(([title, tutor, own], i) => {
      const topic = randomUUID();
      sql.push(`INSERT INTO topics (id, studentId, subjectId, title, tutorRating, studentRating, createdBy, createdAt) VALUES ('${topic}', '${id}', '${subject}', '${title}', ${tutor}, ${own}, 'tutor', ${now + i});`);
      if (i < 2) sql.push(`INSERT INTO lesson_topics (lessonId, topicId) VALUES ('${lesson}', '${topic}');`);
    });
    if (topics.length) sql.push(`INSERT INTO exams (id, studentId, subjectId, date) VALUES ('${randomUUID()}', '${id}', '${subject}', '${day(12)}');`);
  }
  out.push(`${p.name}: http://localhost:5173/s#${token}  PIN ${pin}`);
}
const dir = mkdtempSync(join(tmpdir(), "seed-"));
const file = join(dir, "seed.sql");
writeFileSync(file, sql.join("\n"));
const persist = process.env.E2E_STATE ? ["--persist-to", process.env.E2E_STATE] : [];
try {
  execFileSync("npx", ["wrangler", "d1", "execute", "DB", "--local", ...persist, "--file", file], { stdio: ["ignore", "ignore", "inherit"] });
} finally {
  rmSync(dir, { recursive: true });
}
console.log(out.join("\n"));
