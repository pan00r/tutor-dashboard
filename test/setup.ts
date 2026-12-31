import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeEach } from "vitest";

const db = env.DB;
type Migrations = Parameters<typeof applyD1Migrations>[1];

beforeEach(async () => {
  await applyD1Migrations(db, (env as unknown as { TEST_MIGRATIONS: Migrations }).TEST_MIGRATIONS);
  // Deleting tutors cascades to everything else.
  await db.batch([db.prepare("DELETE FROM tutors"), db.prepare("DELETE FROM challenges")]);
});
