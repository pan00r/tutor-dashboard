import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { auth } from "./auth/passkey";
import { cleanUp } from "./cron";
import { type App, fail } from "./http";
import { dev } from "./routes/dev";
import { student } from "./routes/student";
import { tutor } from "./routes/tutor";

const app = new Hono<App>()
  .basePath("/api")
  .use(async (c, next) => {
    // Browsers always send Origin on writes; anything from another site is refused.
    if (!["GET", "HEAD"].includes(c.req.method) && c.req.header("Origin") !== new URL(c.req.url).origin) {
      throw fail(403, "Anfrage von einer fremden Seite.");
    }
    await next();
    if (!c.res.headers.has("Cache-Control")) c.res.headers.set("Cache-Control", "no-store");
    c.res.headers.set("X-Content-Type-Options", "nosniff");
    c.res.headers.set("Referrer-Policy", "no-referrer");
  })
  .use(bodyLimit({ maxSize: 13_000_000, onError: (c) => c.json({ error: "Das ist zu groß." }, 413) }))
  .route("/auth", auth)
  .route("/tutor", tutor)
  .route("/student", student);

// Builds replace DEV with false, so the deployed Worker has no such route.
if (import.meta.env.DEV) app.route("/dev", dev);

app.notFound((c) => c.json({ error: "Nicht gefunden." }, 404));
app.onError((error, c) => {
  if (error instanceof HTTPException) return c.json({ error: error.message }, error.status);
  console.error(error);
  return c.json({ error: "Da ist etwas schiefgelaufen. Versuch es gleich noch einmal." }, 500);
});

export default {
  fetch: app.fetch,
  async scheduled(_event, env) {
    await cleanUp(env);
  },
} satisfies ExportedHandler<Env>;
