# SkillBridge

Learning and career platform: React + TypeScript + Vite + Tailwind + Motion (frontend), Express + TypeScript + Prisma + PostgreSQL (backend).

**Current status: Phase 10 complete as far as the build environment allowed.** Everything that needs a network, PostgreSQL, Express, Vite or a real browser stack is turned into a one-command run on your machine (`run-all-checks-windows.bat`) and is **awaiting your execution**. Nothing has been run end to end yet: read `PROJECT_STATUS.md` (exact status of every Phase 10 requirement and all 28 features) and `TESTING_REPORT.md`.

## Layout
```
skillbridge/
  backend/    Express API, Prisma schema, seed
  frontend/   React app, design tokens, motion tokens
  content/    authoring/*.course.md (edit these) -> courses/*.json (generated, loaded by the seed). See content/README.md
  docs/       ANIMATION_SPEC.md and other design docs
```

## Quick start (Windows or any OS)
Full Windows guide: `docs/WINDOWS_SETUP.md`. Database details: `DATABASE_SETUP.md`, `VISUAL_AUDIT.md` (design vs your reference images and video).
1. Install Node.js 20+ and PostgreSQL 16. Create the database and user (`DATABASE_SETUP.md`, step 2).
2. Copy `.env.example` to `backend/.env` and set `DATABASE_URL` and every `CHANGE_ME`.
3. From the project root: `npm run install:all`, then `npm run db:setup` (applies the two migrations and seeds 3 demo accounts, 15 courses, 11 assessments, demo listings).
4. Start the API: `npm run dev:backend` (http://localhost:4000/api/health). In a second window: `npm run dev:frontend`.
5. Open **http://localhost:5173** (use `localhost`, not `127.0.0.1`). Admin sign-in: http://localhost:5173/admin/login.
Windows shortcut: run `setup-windows.bat`.

## Checks and scripts (from the project root)
| Command | What it does |
|---|---|
| `npm test` | all logic tests, backend and frontend (no database needed) |
| `npm run verify` | static wiring check (frontend calls vs backend routes, links vs routes, migration vs schema) and the SQLite structure test |
| `npm run typecheck` / `npm run build` | needs `install:all` first |
| `npm run check:all` | type check, tests, verify and build in one go |
| `npm run db:verify` | asks Prisma to confirm the migration (needs a shadow database) |
| `npm run lock:create`, `npm run install:ci` | create the lockfiles once, then install exactly |
| `run-all-checks-windows.bat [--install]` / `npm run collect` | runs every check in order and writes `final-results.txt` (secrets removed) to send back |
| `npm run test:db` | 13 real PostgreSQL integration tests against a dedicated test database (`DATABASE_SETUP.md`) |
| `npm run ai:probe`, `npm run mail:probe -- you@example.com` | one real AI request / one real email, with your own settings |
| `npm run content:refresh`, `npm run content:check-videos` | safely update lessons in an older database (dry run first); verify lesson video links |

Seed accounts: admin email and password come from your `.env`; `student@skillbridge.local` and `employer@skillbridge.local` use `SEED_DEMO_PASSWORD`.

## Phase 10: email verification, CJK certificates, real-machine tooling
- **Email verification** for new sign-ups: Admin, Settings & roles. It applies only when switched on **and** `MAIL_DRIVER` is configured, and only to accounts created while it is on. The emailed link opens a page; the person presses a button to confirm.
- **Certificates** now also print Chinese, Japanese and Korean names (and mixes with Latin and Arabic-script). Devanagari and other Indic scripts are still refused.
- The database has **41 tables** and two migrations: `20261201120000_init` and `20261202130000_add_updated_at_defaults`. Neither may be edited.
- `PROJECT_STATUS.md` lists what is verified, what is blocked and what awaits your machine.

## Phase 9: admin tools, contact, real numbers, navigation
- **Admin, Users:** add students, employers and administrators; change roles; issue one-time password-reset links. Nobody ever sees a password.
- **Admin, Settings & roles:** pause student or employer sign-ups, switch the contact form off, show a site announcement, read the role permissions, see the audit log.
- **Admin, Reports & analytics:** five reports built from the database with CSV download. **Contact messages:** read and handle messages sent from `/contact`.
- **Forgot password:** `/forgot-password`. Needs email (`MAIL_DRIVER`, see `.env.example`); without it administrators give out reset links.
- **Home page** shows real counts from the database; course cards show level and hours only. The navbar has dropdowns, a notification bell and an account menu.
- **Lessons** have deeper sections and can play videos (set a YouTube, Vimeo or direct https video link in the lesson editor).
- **Certificates** print Arabic, Urdu, Persian, Cyrillic and Greek names.
- Manual test plan: `docs/MANUAL_TEST_PLAN_PHASE9.md`. Summary: `docs/PHASE9_SUMMARY.md`.

## Learning system (Phase 4)
- Public catalogue and course pages: `/courses`, `/courses/:slug` (search, category, level, sort).
- Enroll as a student, then learn at `/learn/:slug` (resumes at the next unfinished lesson). Lessons, stage quizzes, final exam and projects are all there.
- Downloads (signed-in users): roadmap PDF and full course guide PDF from the course page or the learning header. "Print roadmap" opens the PDF for printing.
- Admin: `/admin` then "Courses & lessons" to publish, archive or edit; the editor changes every part of a course without touching code.
- To change the starter content in files instead: edit `content/authoring/*.course.md`, run `npm run content:build` in `backend`, and re-seed into an empty database (or edit through the admin screen for a live one).

## Assessments and certificates (Phase 5)
- **Skill assessments** at `/assessments` (students): 11 assessments with single-choice, select-all and practical typed-answer questions. They are marked instantly, your skill level (Novice to Expert, from your best score) is saved, and every attempt, including course quizzes and final exams, appears in your history.
- **Certificates:** issued automatically when you finish every lesson, pass every stage quiz and the final exam, and submit the final project. See them at `/certificates`; download a PDF (screen or print version) or copy the public link.
- **Verification:** anyone can check an ID at `/verify` (no login). Example ID format: `SB-2026-7K3M-9QX4-R`.
- **Admin:** Admin dashboard, "Certificates": search, revoke (with a reason) and reinstate.
- The final exam shows no answers after a failed attempt and has a 5-minute wait before a retry.
- On a fresh database `npm run db:setup` loads the 11 assessments.

## Jobs, internships, portfolios and showcase (Phase 6)
- **Browse:** `/jobs`, `/internships` (search, category, work mode, sort; filters live in the URL) and `/jobs/:id`, `/internships/:id`. Students can apply, save, and see a skill-match percentage.
- **Students:** `/student/applications` (tracker and saved), `/student/portfolio` (builder), then share `/portfolio/<your-address>`. Portfolios are private until you publish; published projects also appear at `/projects`.
- **Employers:** `/employer/listings` (create, publish, close, reopen), `/employer/listings/:id/applicants` (review, shortlist, interview, offer; students are notified).
- On a fresh database `npm run db:setup` adds demo listings and a demo portfolio.
- Manual test plan: `docs/MANUAL_TEST_PLAN_PHASE6.md`. Summary: `docs/PHASE6_SUMMARY.md`.

## Verification, moderation, candidate search and AI (Phase 7)
- **Employers:** request verification from the dashboard; verified employers get a badge on their listings and can use **Candidate search** (`/employer/candidates`) to find students who opted in, invite them, and save candidates.
- **Admins:** the dashboard has **Employers** (verification queue, verify/revoke) and **Job & internship moderation** (reported listings first; remove, close, restore with a reason the employer sees).
- **Students:** report a listing from its page; turn on "Let verified employers find me" in your profile (off by default); read invitations in `/student/applications?tab=invitations`; ask the **career assistant** (`/student/assistant`) and see **skill recommendations** (`/student/recommendations`).
- **AI is free by default.** With no setup, the assistant gives clearly labelled built-in guidance. To connect a free model see `docs/AI_SETUP.md`. Nothing paid is used.
- Manual test plan: `docs/MANUAL_TEST_PLAN_PHASE7.md`. Summary: `docs/PHASE7_SUMMARY.md`.

## AI provider layer, admin AI panel and assessment editor (Phase 8)
- **AI is free by default.** With no setup the assistant gives clearly labelled built-in guidance. To connect Ollama (free, local), an OpenAI-compatible service, or Google Gemini, see `docs/AI_SETUP.md`. Nothing paid is used, and nothing is called until you configure it.
- **Admins:** Admin dashboard, **AI assistant** (provider status, a safe "Test connection", usage and failure rate) and **Skill assessments** (create, edit, publish, archive; courses keep their own editor).
- **Students:** every assistant answer is labelled "AI answer" or "Built-in guidance"; if a configured provider fails, the answer says so in plain words, and after repeated failures the provider is paused for a minute so answers stay instant.
- Manual test plan: `docs/MANUAL_TEST_PLAN_PHASE8.md`. Summary: `docs/PHASE8_SUMMARY.md`.

## If TypeScript reports missing Prisma types
Run `npm install` and `npx prisma generate` inside the `backend` folder (close any running backend first), then `npm run check:prisma`. Details: the top of `UPGRADE_WINDOWS.md`.

## Latest additions
- **Start here:** `UPGRADE_WINDOWS.md` (the single-session install and test guide), `FEATURE_AUDIT.md` (all 28 features, individually, with the evidence kinds kept separate), `TESTING_REPORT.md` (what was and was not executed), `DATABASE_SETUP.md`.
- **16 learning paths in 9 fields, 136 lessons, 12 assessments**, including data analytics, cybersecurity, cloud and DevOps, and artificial intelligence and machine learning. The recommendation engine and AI assistant know all of them (32 skills, 12 roles).
- `npm run check:config`, `npm run check:lockfiles`, `npm run audit`, `npm run e2e` (API, three roles), `npm run e2e:browser` (Chromium); `run-all-checks-windows.bat` runs everything in order and stops safely at the first required failure.
- Email over SMTP (`docs/EMAIL_SETUP.md`); native Anthropic adapter (`docs/AI_SETUP.md`); error boundaries so one broken page or admin panel cannot blank the app; routes load on demand.
