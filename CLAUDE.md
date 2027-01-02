# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

German-language tutoring dashboard: one tutor, a few students. Runs locally; deployment to Cloudflare is planned for v1.0 and needs the user's go-ahead.

## Commands

- `pnpm dev`: creates `.dev.vars` on first run, applies local migrations, serves http://localhost:5173
- `pnpm test`: API and unit tests inside the Workers runtime. One file: `pnpm vitest run test/access.test.ts`; one test: add `-t "locks after five"`
- `pnpm test:e2e`: browser journey on port 5199 with its own database in `.wrangler/e2e`. Set `SHOTS=<existing dir>` to save screenshots
- `pnpm typecheck`, `pnpm lint`, `pnpm build`
- `pnpm db:generate --name <change>` after editing `src/worker/db/schema.ts`; `pnpm dev` applies the result
- `pnpm db:seed`: adds three invented students to the local database and prints their links and PINs

`@cloudflare/vite-plugin` stays on 1.x: 2.x ignores `wrangler.jsonc`, which the migrations and tests also use. TypeScript stays on 6.0 for `typescript-eslint`.

## Architecture

One Worker (`src/worker/index.ts`) serves the Hono API under `/api` and the React app as static assets. D1 holds data, R2 holds photos, a daily cron runs `cleanUp` in `cron.ts`.

- `src/shared/schemas.ts` is the contract between both sides: Zod input schemas plus response types. `src/shared/upcoming.ts` decides which lesson is next, and which exams and requests are still open. `src/shared/time.ts` handles all dates; days are `YYYY-MM-DD` strings and weeks are ISO weeks, both in Europe/Berlin.
- `src/worker/lessons.ts` `saveLesson` is the only way a lesson is written. `lessonInput` is a union on `status`: only a done lesson can rate topics, be paid or cover requests.
- `src/worker/data.ts` `loadStudentData` loads everything about one student and backs all read endpoints. Pages fetch one payload and call `reload()` after each change; there is no client cache.
- The app is split into two lazy bundles: `/s` for students (`src/app/student`), everything else for the tutor (`src/app/tutor`).

`src/app/dev/Toolbar.tsx` exists only in development, behind `import.meta.env.DEV` in `main.tsx`. It mounts Agentation, which sends notes on the page to the `agentation` MCP server on port 4747. It stores the page address and text, so the toolbar first takes the link token out of the address. `VITE_NO_TOOLBAR=1` turns it off, as the e2e tests do.

The toolbar also has a view switcher (bottom left): it opens any student's page without link or PIN through `/api/dev`, which exists only under `vite dev` and on localhost.

## Rules that must hold

- Student identity comes only from the session. The `/student/home` response lists its fields by hand so `paid` and `privateNotes` never reach students.
- Every tutor query is scoped by `tutorId` (`ownStudent`, `ownLesson`, `ownTopic`), although there is only one tutor today.
- Link tokens, PINs, session tokens and recovery codes are stored only as HMACs keyed with `HMAC_SECRET`. Changing that secret invalidates all of them. The link token sits behind `#` so it never reaches server logs.
- A request is done exactly when `lessonId` is set. Photos are deleted 30 days after that lesson, or 90 days after upload if there is none.
- Celebrations come only from a tutor rating going up (`tutorRatingStatements`), never from a student's own rating. Active weeks are only ever added.
- Store nicknames only: no surnames, schools or contact details.

## Interface

- German, "du" for students. Text never blames a student for a missed week.
- Plain and professional: neutral grey surfaces, thin borders, set in Geist, in light and dark. The one accent is the colour a student chose (`students.theme`, `THEMES` in `schemas.ts`). `data-theme` sets it: on `<html>` for students, around each student's card and pages for the tutor, whose own interface stays grey. `--color-note`, a tint of it, marks the student's wishes and card header.
- Light or dark is `data-mode` on `<html>`, chosen per device and following the system until then. `public/mode.js` sets it before the first paint, `src/app/ui/mode.tsx` changes it. Use the colour tokens, never fixed colours, so both work.
- The student page is a card box (Kartei). Each rating has one compartment colour, set by `data-rating` as `--slot` and `--slot-deep`; `Marked` shows a topic on that colour. Tokens are in `src/app/ui/styles.css`, the student page in `src/app/student/kartei.css`.
- Students use tablets and laptops: design for 1180x820 and 820x1180 first, and keep phones working. Everything that can be dragged also works with the keyboard: 1, 2 and 3 sort the focused card. `src/app/student/motion.ts` holds drag, the number keys, the drop into a compartment, and `useFlip`; `sorting.tsx` beside it holds what screen readers hear about the cards.
- Motion confirms or explains something: presses, dialogs, tab changes, cards moving between compartments, and the celebration. Reduced motion is respected.

## Agent skills

### Issue tracker

Issues and specs live as GitHub issues in `pan00r/tutor-dashboard`, which is public. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels, each named after its role. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.
