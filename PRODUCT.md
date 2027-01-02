# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Students, ages 10–16** (roughly Klasse 5–10), a few of them, in German. They use tablets and laptops, sometimes phones. Between lessons they look back at what was covered, rate topics, ask for help (with photos) and note exams.
- **One tutor.** Plans and logs lessons, rates topics, keeps private notes, tracks payments and sees what each student needs next.

## Product Purpose

A working system for one tutor and their students that does two things:

1. **Makes progress visible:** students see topics move towards "sitzt" and feel they are getting somewhere.
2. **Cuts tutor admin:** lessons, notes, requests, exams and payments are in one place and quick to keep current.

Success means the system is actually used and stays reliable, progress is easy to see, and the tutor spends less time on upkeep.

## Positioning

Built around one tutor's own lessons: lesson logs, topic ratings, help requests and exam dates belong to the same record for each student. A student's celebration comes only from the tutor rating a topic higher.

## Operating Context

- Between lessons: a student opens their private link, enters a 6-digit PIN, reviews, rates, asks, adds exams.
- Around lessons: the tutor checks the overview, logs the lesson, rates topics, clears requests and marks payment.
- Runs locally today. Deployment to Cloudflare is planned for v1.0 and needs the tutor's go-ahead.

## Capabilities and Constraints

- Subjects, topics with separate tutor and student ratings (wackelig, okay, sitzt), lessons, help requests with up to 3 photos, exams, payment status, active weeks, celebrations, a colour chosen by each student, light and dark.
- Payment status and private notes are never shown to students.
- Store nicknames only: no surnames, schools or contact details.
- Photos are deleted 30 days after the lesson that handled them, or 90 days after upload if none did.

## Brand Commitments

- No product name beyond "tutor dashboard".
- German interface, "du" for students. Text never blames a student for a missed week.
- Warm and playful in character, never busy and never a generic SaaS dashboard. See `DESIGN.md`, and `CLAUDE.md` for the interface rules already in force.

## Evidence on Hand

Only invented seed students (`pnpm db:seed`). No testimonials, usage data or results; do not fabricate any.

## Product Principles

1. Progress shown to a student must be real: it comes from the tutor's judgement.
2. Never shame or pressure: no penalties for missed weeks.
3. Keeping the record current must cost the tutor as little as possible.
4. A student should be able to see what to do next without being pulled elsewhere.
5. Collect the minimum about children.

## Accessibility & Inclusion

- Design for short attention spans: keep one clear next action per view, short text, little competing content, and motion only where it confirms or explains something.
- Respect reduced motion; everything draggable also works with the keyboard.
- No specific formal standard has been set.
