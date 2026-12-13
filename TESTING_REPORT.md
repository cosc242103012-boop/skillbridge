# Testing Report (final package)

> **Prisma fix (latest change):** your Windows run stopped at TypeScript because the Prisma Client was never generated (`@prisma/client` had no types). Root cause: the install hook looks for the schema relative to where `npm install` is started, and `npm install --prefix backend` from the project root skipped it silently; nothing else generated it. Fixed in `backend/package.json` (generate on install, before every type-check and build; explicit schema path; `prisma` and `@prisma/client` pinned to the same exact version) and in the run script (two required steps before the type-check). **Verified here:** the scripts and a new check (`npm run check:prisma`) are covered by 4 new tests using generated-client fixtures. **Not verified here:** running Prisma itself (not installed here), so the real type-check and build still have to run on your PC; no TypeScript setting was weakened and no `any` was added.

Four sections: **(1) executed and passed, (2) failed, (3) not executed and why, (4) needs your Windows PC or external credentials.** Nothing here claims a feature is DONE; see `FEATURE_AUDIT.md`.

**Read this first.** No part of the real application (real Express, real Prisma, real PostgreSQL, real Vite build, real CSS) could be run where this package was built: there was no network, no PostgreSQL and none of those packages. Section 1c shows what *was* possible with a browser and says exactly what it proves and what it does not. **Mock-backend results and real-backend results are never combined; the real-backend results do not exist yet and come from your single run.**

## 1. Executed and passed
### 1a. Automated checks (build environment of this package)
| Check | Result |
|---|---|
| Backend test suite | **375 passed, 0 failed, 0 skipped** (371 + 4 for the Prisma setup) |
| Frontend logic tests | **30 passed, 0 failed** (26 + 4 design-token guards) |
| Wiring (`scripts/verify-wiring.mjs`) | passed: 128 routes in 28 routers; 108 of 108 frontend calls matched; every one of the 45 endpoints used by the API script exists with the right method; 39 routes and 123 internal links resolve; no npm script can reset or drop a database |
| SQLite structure test | passed: 41 tables, 61 checks (not PostgreSQL) |
| Migrations | the second migration is byte-identical to the supplied file (SHA-256 `eb998867bf88644b37152b4440437ad14a75eadb7fb5b5331fad701780c4b0b3`); the initial migration is identical to the Phase 10 ZIP (`4ac0a9cad99c50988cde09d92060c715526601a1ec6ea3d7f13b364996aa0c44`) |
| Content | 16 courses (136 lessons) and 12 assessments valid; rebuilding reproduces the committed JSON exactly; the original courses and assessments are unchanged; PDF guide for the new AI path: 17 pages, text extracted and checked |
| Strict TypeScript, all backend source | 510 errors in total, **all explained by the six packages that are not installed** (their types are missing); **0 errors that are not**. `lib/`, `services/` and `middleware/` have no error beyond Express and dotenv typings. This is a partial compile, not a replacement for the real one |
| Parse check | 278 TS/TSX files and all `.mjs` files parse; all JSON content parses |
| SMTP | tested against a local fake SMTP server with real TLS handshakes; **mutation-checked** (deliberately breaking the STARTTLS rule and the origin check made the tests fail) |
| Database guards | `db-verify` and `test-db` were run with deliberately dangerous settings (same database spelled differently, shadow equal to test) and **refused every time**, never printing the planted password |
| Collector control flow | run in a throwaway copy with a stand-in `npm` that fails the install step and prints planted secrets: it **stopped at the first required failure, skipped every later step including all database steps, exited non-zero, and the report contained neither planted secret** |
| Configuration checker | accepts the shipped `.env.example` files with no errors; rejects every unsafe case in its tests |
### 1b. Reported by the maintainer for the Phase 10 baseline (run on their Windows PC; not re-run here)
Node 24.14.0 / npm 11.9.0; backend and frontend TypeScript; frontend tests 24/24; production builds; SQLite smoke 41/61; PostgreSQL migration verification (no difference); **real PostgreSQL integration tests 13/13**; `prisma validate`.
### 1c. Mock-backend browser run (real UI components in Chromium; **NOT the real backend**)
| | |
|---|---|
| Result | **96 passed, 0 failed, run twice in a row against the same server state** (so the script is re-runnable). Logs: `docs/evidence/browser-mock-run-1.txt` and `-2.txt` |
| What ran | the project's real `main.tsx` bundled with esbuild and served to real Chromium via Playwright, using the project's real pages, forms, router configuration, route guards and error boundaries |
| What was stand-in | `react-router-dom`, `motion`, `lucide-react`, `recharts` and `lenis` were replaced by small stand-ins; React was 19.2 here (your project pins 18.3); **no CSS was compiled** (Tailwind here is v4, the project uses v3) |
| The mock backend | a small server answering `/api/*` from the real content files; the registration, contact, application, listing and portfolio endpoints validated with the **backend's real Zod schemas**; the assessment graded by the **real grader**; the lesson text produced by the **real markdown converter**; every other endpoint answered with an empty, lenient response (the state of a brand-new account) |
| What it proves | the screens, labels, navigation, route guards, forms, validation messages, search and filters, enrolment, lesson completion, assessment, applications, saving, portfolio, contact, registration, logout and the admin panels (ten present, ten sidebar jumps, suspend/reactivate) work in a real browser with the real components, and that an error in one panel or page is contained |
| What it does NOT prove | anything about the real backend, database, email, AI, or **styling and layout**: with no CSS, its overflow and mobile checks are meaningless, so **responsive layout is unverified** |
**Real defects this exercise found:** the app had no error boundary, so one unexpected response blanked the entire application (fixed: page-level and per-panel boundaries, verified in Chromium). **Everything else it reported turned out to be a mistake in my script or harness** (wrong labels such as "Employer" vs "I'm hiring", the footer's links counted as search results, a router stand-in ranking the catch-all above `/`, a stand-in missing `.at()`, a script that could not be re-run), each traced to the real source or DOM before being changed. No assertion was weakened to obtain a pass.

### 1d. Visual render (approximate; **not the real build**) - full detail in `VISUAL_AUDIT.md`
| | |
|---|---|
| Result | 84 renders (28 pages × 3 widths) with **0 pages wider than their screen**; the pinned hero rendered at five scroll positions; hero buttons verified single-line at 390, 360 and 320 px; the home page compared with your reference image and the video frames |
| Real | the project's components, the project's own `tailwind.config.js` and `index.css`, a genuine Tailwind v3 engine, real Chromium |
| Stand-in | Motion library (functional replacement: timing, easing and smoothness unverified), router, icons (blank), charts (blank), Lenis, Sora font (not installed), external photos, no Vite/PostCSS build, mock data |
| Found and fixed | colours measured from the reference images (page background, gradients), a button-label wrapping defect at phone width, reduced-motion hero parity |
| Not proven | real-CSS layout, typography, icons, charts, photos, animation feel: `npm run visual` on your PC measures 21+ of these and produces screenshots for you to judge |

## 2. Failed
**Nothing failed in the final runs.** Failures seen while developing, and their causes:
- Hard-coded course and lesson totals in five tests (updated to the real new totals), one AI test counting four providers (now five), one recommendation test whose expected list grew by one skill when the Data Analyst role gained a skill.
- A first SMTP test file could hang when an assertion failed (fixed, then mutation-checked).
- The browser runs: see 1c. The first full browser run passed 46 checks and failed 39; the final two full runs each passed 96 of 96. The difference came from fixing my script and harness, plus the one real product fix (the error boundary).

## 3. Not executed, and why
| Not executed | Reason |
|---|---|
| Frontend TypeScript compile; Vite build; bundle sizes | React, Vite and the router are not installed and there is no network |
| Complete backend compile and build | the real Express and Prisma types are not installed (see 1a for the partial strict compile) |
| Dependency install, lockfiles, `npm audit` | no network |
| Real PostgreSQL: migrations, **this package's seed**, `db:verify`, `test:db`, data-preservation snapshot | no PostgreSQL |
| **Real HTTP API check** (`scripts/e2e-api.mjs`) | needs the real backend and database |
| **Real-browser check against the real stack** (`scripts/e2e-browser.mjs`) | needs the real stack (the script itself passed 96/96 against the mock) |
| Responsive layout and typography on the real CSS and fonts | needs the real build; `npm run visual` does it on your PC (84 screenshots plus objective checks) |
| Real email delivery; real AI provider | no credentials |
| Devanagari certificates | investigated; not implementable reliably offline (see `FEATURE_AUDIT.md`) |
| Video playback; resource-link availability | no videos bundled; links not checkable offline |

## 4. Needs your Windows PC or external credentials
Everything in section 3 except Devanagari is done by **one command** (`run-all-checks-windows.bat --install`, see `UPGRADE_WINDOWS.md`), which stops safely at the first required failure. Beyond that:
- **SMTP account** to confirm real email: `set E2E_MAIL_TO=you@example.com` and set `MAIL_DRIVER=smtp` and the `SMTP_*` lines first.
- **AI provider key** to confirm the real assistant (`AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`); the collector then runs `ai:probe`.
- **Your own eyes** at 390 px and 1366 px for layout and for the scroll animation.

---
# Previous report (Phase 10, historical; its statuses are superseded by sections A to C above)


Labels: **REAL** (executed here, no stand-ins) / **STAND-IN** (executed, some libraries replaced) / **WRITTEN, NOT EXECUTED** / **BLOCKED** (cannot run here) / **AWAITING YOUR MACHINE** (command given). Nothing marked BLOCKED or WRITTEN is claimed to have passed. Earlier reports follow below as history.

## Environment capability audit (re-verified at the start of Phase 10; not assumed from Phase 9)
| Capability | Result |
|---|---|
| Network | **UNAVAILABLE.** `getent hosts` and `curl` to registry.npmjs.org, pypi.org, github.com, deb.debian.org and archive.ubuntu.com all fail with "Could not resolve host"; no proxy, mirror or custom registry configured |
| `npm install` / lockfiles | **BLOCKED** (needs the registry; no npm or pip cache on disk; the earlier `ENOTCACHED` still applies) |
| PostgreSQL / Prisma | **UNAVAILABLE.** No `postgres`, `initdb`, `pg_ctl`, `libpq`, Docker or Podman, and no Python or Node PostgreSQL package anywhere on disk |
| Project dependencies present locally | Only 12 of 34 (react, react-dom, zod, pdf-lib, esbuild, tailwind 4, playwright and similar). **Missing:** express, helmet, cors, cookie-parser, express-rate-limit, dotenv, @prisma/client, prisma, vite, react-router-dom, motion, lucide-react, recharts, lenis, typescript (local), @vitejs plugin, postcss, autoprefixer and others |
| Node 22.23, npm 10.9, tsx, esbuild, real Chromium, poppler (`pdftotext`, `pdffonts`, `pdftoppm`), Python with fontTools and Pillow | **AVAILABLE** |
| Fonts on the system | WenQuanYi Zen Hei (TrueType, CJK) found and used. Devanagari fonts exist but need a shaping engine that cannot be installed |

## Results
| Check | Kind | Result |
|---|---|---|
| Backend tests (`npm test`) | REAL | **316 passed, 0 failed**, 36 files (260 original + 37 added in Phase 9 + 19 added in Phase 10) |
| Frontend tests | REAL | **24 passed, 0 failed**, 7 files |
| PostgreSQL integration tests (`src/tests-db`, 13 tests) | **WRITTEN, NOT EXECUTED** | Run here: **13 skipped, 0 passed** (they refuse to run without a test database). **AWAITING YOUR MACHINE:** `npm run test:db` |
| `npm run verify` (wiring and SQLite) | REAL | **passed.** 128 backend routes; **108/108** frontend API calls match a route on path and every method; 39 routes and 124 links resolve; migration `20261201120000_init` matches `schema.prisma` (**41 tables, 20 enums**); SQLite structure test **61 checks** (not PostgreSQL) |
| Syntax check of every TS/TSX/MJS file | REAL | **268 files, 0 errors** |
| Bundles: whole frontend, whole backend from `server.ts` | REAL | both OK (imports and named exports resolve; uninstalled libraries external) |
| Strict `tsc` of 17 of 18 library-level files that do not need Express/Prisma | REAL | **0 errors.** The 18th (`config/env.ts`) fails only because the `dotenv` package is not installed |
| Full `tsc`, Vite production build | BLOCKED | React/Express/Prisma types missing. AWAITING YOUR MACHINE: `npm run check:all` |
| Browser checks, real Chromium, real project components, stand-in libraries, mock API | **STAND-IN** | **181/181 passed** at 360, 768, 1024, 1100, 1280 px (170 earlier + 11 for email verification) |
| Request bodies from the real UI through the real server validators | REAL (cross-layer) | 6 contract tests pass; a **stale fixture was caught by this test** (see below) |
| Subsetter against fontTools | REAL | valid font; identical outlines for all needed glyphs including composites; advance widths kept; all other glyphs empty |
| Real Prisma queries, migration on PostgreSQL, `prisma validate`, seed run | BLOCKED | |
| Real HTTP, cookies, rate limiting | BLOCKED | |
| Real AI provider, real email | BLOCKED | AWAITING YOUR MACHINE: `npm run ai:probe`, `npm run mail:probe -- you@example.com` |
| Real-machine collector `scripts/collect-results.mjs` | REAL (dry run here) | Ran every step in order; reported the environment failures honestly (type check, build, `prisma validate` FAIL; logic tests and wiring PASS); optional steps skipped; planted secrets absent from the report |

## New tests in Phase 10 (19 backend)
- **Email verification (8):** enforcement only when switched on and email deliverable; flagged sign-up cannot log in until the link is confirmed, and a wrong password never reveals the state; raw token never stored; links single-use and expiring; resend is uniform, only for flagged unverified active accounts, with a cooldown; delivery failures logged not shown; the default background runner does not delay the answer; password reset also verifies; admin-created accounts never flagged; turning the setting on never locks out existing users.
- **Certificates (4):** subsetter correctness; CJK font coverage and licence; CJK/mixed PDFs (text extracted, fonts, size); very long Chinese title wraps. Plus updated assertions (CJK now supported; Devanagari, Tamil and emoji still refused).
- **Content refresh (5):** update only untouched text; keep admin edits; idempotent; line endings; all 104 real lessons round-trip.
- **Video check (1, fake fetch only), contract (+1).**

## Problems found and fixed in Phase 10
1. **Contract test caught a real bug:** the server's settings schema required the new `requireEmailVerification` field but the admin Settings panel did not send it, so saving settings would have failed with a 400. Frontend fixed and fixture regenerated.
2. **Registration flow assumed a session:** `AuthContext.register` assumed every response contains a user. With verification on there is no session; the function and the Register page now handle a "check your email" result without signing in.
3. **Forgot-password timing channel** closed.
4. Test mistakes of my own, caught by running them: an ambiguous browser selector (two elements contained the same phrase), a wrong role-tab label, a space glyph assumed to have an outline.
5. **Stray build output appeared again** (`backend/dist`, 103+ compiled files): my dry run of the results collector executes `npm run build`, and `tsc` emits JavaScript even when it reports errors. The final package scan caught it; it was deleted before packaging and the scan is clean. (On your machine `dist/` is normal and git-ignored.)

## What this phase could NOT do (exact)
Install packages, generate lockfiles, run PostgreSQL/Prisma/Express/Vite, run the real browser stack, call a real AI provider or email service, or run `npm audit`. All of these are one command on your machine: `run-all-checks-windows.bat --install` then `run-all-checks-windows.bat`.

---

# Phase 9 testing report (history)

**How to read this:** every result is labelled **REAL** (executed here, no stand-ins), **STAND-IN** (executed, but some libraries were
replaced by minimal substitutes, so it proves less) or **BLOCKED** (could not run here; exact instructions given). Nothing marked
BLOCKED is claimed to have passed. The Phase 1-8 report is kept at the end as history.

## Environment (what existed)
Node 22, `tsx`, `esbuild`, `zod` 3.25 (found on disk; satisfies the project's `^3.23`), `pdf-lib`, React 19 (project pins 18.3), Tailwind **4.3**
(project pins 3.4), Playwright with a real Chromium, `pdftotext`/`pdffonts`, Python with fontTools. **Absent:** network, `npm install`,
PostgreSQL, Prisma, Express, Vite, react-router, motion, lucide, recharts, lenis, any AI provider, any mail service.

## Results
| Check | Kind | Result |
|---|---|---|
| Backend tests, `npm test` (`tsx --test src/tests/*.test.ts`) | REAL | **297 passed, 0 failed** in 33 files (260 earlier + **37 new**) |
| Frontend tests, `npm test` | REAL | **24 passed, 0 failed** in 7 files (18 earlier + 6 new) |
| `npm run verify` (wiring check + SQLite smoke) | REAL | **passed.** 125 backend routes; 106 distinct frontend API calls, **all 106 match a backend route on path and every HTTP method**; 38 frontend routes and 121 internal links, **0 unresolved**; migration matches schema |
| Wiring check can fail | REAL | Proved on a sabotaged scratch copy (renamed a route, deleted a page route): it reported both |
| `db:check` | REAL | init migration identical to what the generator makes from `schema.prisma` (40 tables, 20 enums) |
| `db:smoke` (in-memory SQLite) | REAL | 58 checks: every foreign key resolves, unique email and enum values enforced, defaults correct, orphan rows rejected, deleting a user cascades to sessions and reset tokens. **Not PostgreSQL** |
| Syntax check of all 253 TypeScript/TSX/MJS files (esbuild) | REAL | **0 errors** |
| Whole-frontend bundle (esbuild; every relative import and named export resolves; uninstalled libraries external) | REAL | OK (about 534 KB) |
| Whole-backend bundle from `server.ts`, plus `seed.ts` and `build-content.ts` | REAL | OK |
| Strict `tsc` over the Phase 9 library files that do not need Express/Prisma (services, CSV, mailer, video, shaping, font embedder, certificate generator, validation, course schema) with real zod and pdf-lib types | REAL | **0 errors** |
| Full `tsc`, backend and frontend | BLOCKED | Express/Prisma/React/router/motion types missing. The remaining errors are all missing-module or the implicit-`any` cascades they cause. No confirmed genuine error, but no clean pass is claimed |
| Prisma field and enum references in the new repositories | REAL (mechanical) | Every model, field, relation and enum value used exists in `schema.prisma` |
| Content build | REAL | 12 courses and 8 assessments valid; without enrichment the build reproduces the committed JSON **byte for byte** |
| Browser checks, real Chromium, real project components | **STAND-IN** | **170/170 passed** (details below) |
| Request bodies from the real UI through the real backend validators | REAL (cross-layer) | 5 contract tests pass |
| PostgreSQL, `prisma validate`, `migrate deploy`, `db:verify`, seed run, every Prisma query | BLOCKED | See `DATABASE_SETUP.md` |
| Express over HTTP, real rate limiting, real cookies | BLOCKED | |
| `npm install`, `npm run build`, `npm run check:all`, `install:ci` | BLOCKED | |
| Real AI provider; real email delivery | BLOCKED | Tested with fake `fetch` only |

## New backend tests (37)
- **Admin users and password reset (15 in `phase9.test.ts`):** CSV quoting and formula-injection protection; mailer drivers (none, console never in production, webhook JSON and https rule); account creation with a hash-only, 72-hour, single-use link and login afterwards; employer needs a company; duplicates; expiry; role-change rules, session revocation and audit; last administrator cannot be demoted; reset link clears lockout, ends sessions and kills other open links; forgot-password answers identically for known, unknown and suspended emails and swallows delivery failures; settings defaults, validation, audit only on change, corrupt-value fallback, registration gate; contact validation, honeypot, switch-off, notification and status workflow; public stats cache; report builders (Monday-based weeks, boundaries, rates, empty data, division by zero); every report builds from a repo and its CSV round-trips.
- **Video (3):** accepted YouTube/Vimeo/file forms, 11 refused forms (http, look-alike hosts, javascript:, credentials in URL), course schema behaviour.
- **Unicode certificates (6):** font parsing and full Urdu coverage; joining forms; bidirectional ordering; support check (CJK, Devanagari and emoji refused); a real PDF whose text extraction returns the Urdu name and Arabic title; Latin names stay small.
- **Contract (5):** real request bodies for contact, forgot/reset password, admin create user (no password field), role change, settings, reset link.
- **Content and enrichment (8):** merge is non-destructive and idempotent; a wrong lesson title is an error; all 12 courses valid; all 104 lessons have the three new sections and render to headings and lists; median over 150 words and none under 100; each enrichment file matches its course.

## Browser checks (STAND-IN): what they are and are not
**What ran:** the project's real React components (`App.tsx` and everything under it) were bundled with esbuild and loaded in a real
Chromium with real React and a real Tailwind 4 stylesheet generated from the project's CSS and config. Stand-ins replaced only the
uninstalled libraries: `motion` (settles every animation at its end state; interpolation hooks evaluate real values at a chosen scroll
position), `react-router-dom` (flat route matching), `lucide-react` (placeholder icons), `recharts` (empty boxes) and `lenis`. Every
`/api` response was a mock written by me from reading the server code, so the pages were never talking to the real backend.
**170 checks passed:** no sideways scrolling and no runtime errors at 360, 768, 1024, 1100 and 1280 px (home, contact, admin); real
numbers shown and no invented ones; one `<h1>`; every image has `alt`, every button and link has an accessible name; first Tab stop is the
skip link; dropdowns open on hover and on Enter (chevron), close on Escape, and list exactly the intended links; bell shows the unread
count, lists items, closes on Escape; avatar menu; mobile menu; contact page validation, server-error display, success, honeypot
off-screen and `aria-hidden`; forgot and reset pages (honest no-email message, invalid link, weak/mismatched password, token posted);
register shows the paused notice; admin: create user (validation, one-time link, body without a password), role change, reset link,
settings save, reports tab switching and CSV link, messages; hero track measured at 280vh, Skip intro jumps, reduced-motion hero;
**27 measured overlap checks** (9 widths x 3 scroll positions) between hero chips and text/buttons.
**What this does not prove:** the real animation library, real scroll-driven motion, real router behaviour, Tailwind 3.4 output, real
icons and charts, real API behaviour. Screenshots were inspected by eye at 360, 768, 1024, 1100 and 1280 px.

## Problems found and fixed this phase
1. **Invented numbers on every course card** (`rating`, `learners`) and a marketing `stats` array on the home page. Removed; live counts added.
2. **Audit trail bug:** the role-change service read the old role after writing the new one (visible with repositories that return live objects). Fixed; test added.
3. **Empty video field failed validation** before it could become "no video". Fixed.
4. **Three `<h1>` elements in the hero** (one per animation phase). Now one accessible heading.
5. **Hero chips overlapped text and buttons** at 768 and again at 1024-1199 px. Found by measurement; chips now appear from 1200 px; re-measured at 9 widths.
6. **Hero scroll track was 440vh.** Now 280vh with a visible Skip intro.
7. **A stale assertion** in the certificate test (Arabic names refused) updated to the new, intended behaviour.
8. **My own mistakes, caught by checking:** wrong expected values in two new tests; a regex that could not see compressed PDF objects; a build-script edit that briefly corrupted `build-content.ts` (restored from the baseline and re-verified byte for byte); a shell loop that reported 253 false syntax errors (tooling misuse, redone correctly).
9. **Stray build output found in the final integrity review and removed:** my own failed `npm run build` attempts left `backend/dist/` (103 compiled files, emitted despite type errors) and `frontend/tsconfig.tsbuildinfo` in the tree. Both deleted before packaging; the package scan now finds no `dist`, `node_modules`, `.env`, lockfile or `tsbuildinfo`.
10. **Pre-existing limitation documented, not fixed:** the seed never refreshes existing courses, so databases seeded before Phase 9 do not receive the deeper lessons.

## Known limits of the Unicode certificate font support
Vowel marks (harakat) are dropped; the bidirectional logic handles one paragraph of names or short titles, not arbitrary documents;
kerning and mark positioning are not applied; the bundled font is FreeSerif (GPLv3 or later with the font-embedding exception; the licence
file ships next to it), subset to Latin, Cyrillic, Greek and Arabic-script blocks. Set `CERT_UNICODE_FONT` to use another `.ttf`.

## Exact output of the blocked steps (so you know it is the environment, not the code)
- `npm install --offline --prefix backend` -> `npm error code ENOTCACHED ... request to https://registry.npmjs.org/@prisma%2fclient failed: cache mode is 'only-if-cached' but no cached response is available.`
- `npm run build --prefix frontend` -> stops in `tsc -b` with thousands of `TS7026: JSX element implicitly has type 'any' because no interface 'JSX.IntrinsicElements' exists` (React type packages are not installed) before Vite is reached.
- `npm run build --prefix backend` with the only TypeScript available here (6.0) -> `TS5107: Option 'moduleResolution=node10' is deprecated`. The project pins TypeScript `^5.6.3`, where this option is valid, so this does not apply after `npm install`.
- The browser harness (stand-in libraries, mock API) and the request-body fixture `backend/src/tests/fixtures/frontend-requests.json` it produced are **not shipped**: the harness depends on this environment's paths. The fixture is plain JSON and the contract test reads it as-is; regenerate it when a form changes, ideally with the Playwright suite planned for Phase 10.

## Exact instructions for what was BLOCKED
```
npm run install:all          # then: npm run lock:create   (commit the two package-lock.json files)
# create backend\.env and the database, see DATABASE_SETUP.md
npm run db:setup
npm run db:verify            # needs SHADOW_DATABASE_URL
npm run check:all            # type check, tests, wiring check, production build
```
Then follow `docs/MANUAL_TEST_PLAN_PHASE9.md`.

---

# Phase 1-8 testing report (history, unchanged)

Everything below was executed in a sandbox with **no network, no PostgreSQL and no browser session against the app**. Tests ran with Node's built-in runner through `tsx`, using the `zod` 3.25.76 and `pdf-lib` 1.17.1 that were preinstalled there, and poppler's `pdftotext`/`pdftoppm` for reading PDFs back. This is not a fresh `npm install` of the project's own dependency versions.

## What was executed

| Check | Result |
|---|---|
| Backend tests (`tsx --test src/tests/*.test.ts`) | **260 passed, 0 failed, 0 skipped** across 28 files (141 from Phases 1-5, 42 from Phase 6, 50 from Phase 7, 27 from Phase 8, of which 10 re-test behaviours another file already covers; see the measured disclosure below) |
| Frontend tests (`tsx --test src/lib/*.test.ts`) | **18 passed, 0 failed** (8 + 7 + 2 + 1 new in Phase 8) |
| Strict `tsc` over every backend module that does not need Express or Prisma, plus all tests and scripts: **82 modules** | **0 errors** |
| Partial `tsc` of the Phase 6 frontend files (pages, components, dashboards, App, Home) against hand-written stubs for react, react-router and motion | **0 errors in Phase 6 files**; a deliberately inserted type error was caught, so the check does detect mistakes. Not a substitute for the real `vite build`. |
| Syntax check of all 213 TypeScript/TSX files | **0 errors** |
| Import/export cross-check of routes, repos and seed against the modules they import | **0 problems** |
| Content build | **20 of 20 valid** (12 courses, 8 skill assessments) |
| Prisma schema structural lint (my own script: balanced braces, known types, relations point at real fields, indexes use real fields) | **no problems** (this is NOT `prisma validate`) |
| True syntax check of every frontend and backend file | **0 syntax errors** |
| PDFs generated and read back | 24 course PDFs plus 4 certificate variants |

### Phase 5 tests (54 new backend, 3 new frontend)
- **Grading rules (8):** single choice; select-all with partial credit where wrong picks cancel right ones and the score never goes negative; practical answers compared ignoring case, spaces and wrapping backticks; topic breakdown and weak topics; empty and unknown answers; pass-mark boundary; all level boundaries (0, 39, 40, 54, 55, 69, 70, 84, 85, 100); question objects shown to students contain no answer fields.
- **Certificate IDs (5):** format and round trip; forgiving parsing (case, spaces, missing hyphens, O/I/L look-alikes); **every single-character substitution in every position detected (exhaustive, 400+ cases)**; garbage rejected; 20,000 random IDs without a collision.
- **Skill assessment service on the real content (12):** 8 assessments with 10 questions each (7 single, 1 select-all, 2 practical), topics, explanations and a real recommended course; list; answers never leak into the "take" view (checked by searching the serialized response for every field name and explanation text); a perfect submission scores 100% and Expert on all 8; all-wrong scores 0% and Novice and recommends the course; a worse retake never lowers the level; one pass notification only; results saved per student with details; history order and limit; garbage input tolerated; practical answer variants (for example the JavaScript `sort()` output).
- **Certificate service (23):** for **each of the 12 courses**: finishing lessons alone, then stage quizzes without the final exam, then the exam without the final project all issue nothing and a manual claim is refused with a 403; submitting the final project issues exactly one certificate for the right student and course with the right name, title, hours and a valid ID, and one notification; re-claiming returns the same certificate; undoing and redoing a lesson never creates a second; another student cannot claim it. Also: each missing requirement is reported separately; unenrolled students refused; failed quizzes do not count; claiming works when the automatic hook missed; final exam score recorded; ID collisions retried and a clean failure after six; verification (valid, not found, bad format) returns only the printed fields; revoke and reinstate (reason rules, student notified, no reason leaked publicly, revoked certificates never re-issued); the student's list and "ready to claim" list.
- **Final exam integrity (1 of the above):** no answers or per-question results after a failed final exam, a cooldown before retrying (429), answers shown once passed, stage quizzes still show answers; skill assessments cannot be submitted through the course-quiz path.
- **Certificate PDF (6):** one landscape A4 page in both themes, descriptive title; the extracted text contains the student name, course, ID, completion date, hours and final score; very long names and titles fit; accented names print correctly; names in unsupported scripts are detected; optional details omitted cleanly; stable date formatting.
- **Frontend (3):** certificate ID normalisation for the verification box.
- **Earlier phases (unchanged, still passing):** authentication, sessions, roles, progress rules, Markdown parser, course content, course PDFs, learning workflows.

### Certificate visual check
I rendered the certificate to images (dark, light, a 50-character name with a 100-character course title, and "José Ñandú Müller") and viewed each. Layout, auto-shrinking name, two-line course title, gradient rule, seal and ID block all rendered correctly. Text extraction from the PDF returned every field.

## Problems found and fixed this phase
1. **Final exam could be brute-forced.** Showing correct answers after each failed attempt, with unlimited retries, would let anyone learn the exam and earn a certificate by trial. Fixed: no answers after a failed final exam, plus a 5-minute cooldown. Tested.
2. **Skill assessments could be sent through the old single-choice quiz path** and mis-graded. Fixed: that path now accepts course quizzes only. Tested.
3. **Certificate names the built-in PDF fonts cannot print** (Arabic, CJK) would have shown "?". The download now refuses with a clear message instead of printing a wrong name. Detection tested.
4. A visible banding pattern in the certificate background glow and a pale gradient rule were fixed after I viewed them.
5. One of my own tests was too strict (two practical questions share a prompt but have different code); the check now compares prompt plus code.

## What was NOT run (and why)
| Check | Reason |
|---|---|
| `npm install`, `vite build`, frontend type check | No network |
| Express startup and every HTTP endpoint (assessments, certificates, verification, PDF download, admin certificates, dashboard changes) | Express not installable |
| `prisma validate`, **the migration for the new fields**, the seed import of assessments, every Prisma query, the unique constraints that prevent duplicate certificates | No Prisma, no PostgreSQL |
| Automatic certificate issuing through the real database hook | Only the in-memory repository was exercised |
| All pages: assessments, assessment taker and results, certificates, verification, dashboard panels, admin certificates | Never opened in a browser |
| Animations (score ring, skill meters, certificate reveal), responsive layouts, reduced motion | No browser |
| Rate limit on the public verification route | Needs the server |

## Known limitations
- **Lesson completion and project submission are self-reported.** Quizzes and exams are marked by the server, but marking a lesson done or a project submitted is a click. Certificates therefore prove that a student met the platform's requirements, not that a human reviewed their project.
- "Practical" assessment questions are auto-marked typed answers (what does this code print, which command or keyword). There is no code execution and no human marking.
- Certificate PDFs use built-in Latin-1 fonts: Arabic, Urdu or CJK names are refused for PDF download (the on-screen certificate and verification still work). Fixing this needs a bundled Unicode font and the fontkit package, which could not be installed or tested here.
- No QR code on the certificate (no library available); the ID and verification address are printed instead.
- Skill assessments are managed as content files plus the seed; there is no admin editor for them yet.
- If a course's content is changed after a certificate was issued, the existing certificate stays valid.
- The Phase 5 schema changes need a new migration (see DATABASE_SETUP.md).

## Expect on first run
Type errors in the Express, Prisma and React wiring are likely because those files were never compiled. Send the output and they will be fixed. `docs/MANUAL_TEST_PLAN_PHASE5.md` lists the exact steps to verify the parts I could not run.


---
# Phase 6 additions

_Snapshot: the numbers in this section are the results at the end of that phase. The current totals are in the table at the top of this file and in the Phase 8 section._

### New tests (42 backend, 7 frontend)
- `opportunityRules.test.ts` (11): http(s)-only links incl. 9 bad schemes; regression on the Phase 3 profile schema; skill de-duplication; whole-day deadlines; match scoring; full employer status matrix; withdraw rules; listing/query/status validation.
- `opportunityService.test.ts` (17): public listing and filters, drafts hidden, deadlines, creation limits, apply/duplicate/closed, withdraw and re-apply, employer status flow and notifications, private note never reaching the student, applicant list and portfolio permission, editing/deleting/reopening rules, saving, match sort and pagination.
- `portfolioService.test.ts` (14): starter portfolio and addresses, settings, visibility matrix (owner, admin, employer with/without a shared application, withdrawn application), no email leak, suspended owners, toggles, project CRUD and ownership, limits, reorder, course import, skills locking, showcase, checklist, and validation of the shipped demo content with the same schemas the API uses.
- `frontend/src/lib/opportunities.test.ts` (7): deadlines, pay line, query strings, tag parsing, safe links, display helpers.

### Mutation check (do the tests actually catch mistakes?)
I broke five important rules on purpose, one at a time, and re-ran the Phase 6 tests:
| Deliberate break | Caught? |
|---|---|
| Allow a duplicate application | Yes |
| Let an employer change another employer's application | Yes |
| Treat private portfolios as public | Yes |
| Let a student edit another student's project | **No at first.** The test used a student with no portfolio, so an earlier line returned 404 and the ownership check was never reached. I fixed the test (the other student now has a portfolio) and re-ran the break: caught. |
| Accept any URL scheme | Yes |
All sources were restored and verified identical afterwards.

### Problems found and fixed while building
1. Phase 3 `optUrl` accepted `javascript:` links; profile links are now public, so it was tightened (http/https only).
2. Portfolio default address could exceed the 40-character limit for very long names; now capped, tested with long, non-Latin, empty and reserved-looking names.
3. Duplicate skills kept the first spelling but the last level; now first entry wins for both (found by a test).
4. A note on a brand-new application could not be saved because the schema rejected `SUBMITTED`; now accepted for note-only edits while moving back to Submitted stays refused (found by reviewing the page against the API; test added).
5. A deadline that passed earlier the same day displayed "Closes today" (`Math.ceil(-0.4)` is `-0`); fixed and tested.
6. The employer's private note was initially included in the student's application view; removed and asserted absent.
7. Two of my own editing slips (truncating `Home.tsx` and `data.ts`) were caught by the type check and a diff against Phase 5, and repaired. The final diff against Phase 5 shows only intended changes.

### What was NOT run (and why)
- **Express routes, Prisma repositories, the migration and the seed.** No PostgreSQL or Prisma in the sandbox. The in-memory repositories implement the same interfaces, so the *rules* are tested, but the real queries (search `where` clauses, case-insensitive skill matching, the unique-index duplicate protection, `nulls: 'last'` ordering, transactions) have never executed.
- **Any page in a browser**: layout at 360/768/1280 px, animation, keyboard focus, reduced motion, skeleton and error states. Manual test plan: `docs/MANUAL_TEST_PLAN_PHASE6.md`.
- **`vite build` and the real frontend type check** (react, react-router, motion not installed here).

### Known limitations
- Unverified employers can post; students see an "Unverified" label. Whether to hold their listings for approval is a product decision for the Phase 7 admin work.
- Skill match compares skill names only (levels are self-rated). Sort-by-match covers the newest 200 matching listings.
- The showcase technology filter is case-sensitive ("React" vs "react").
- Screenshots are links to images hosted elsewhere; there is no upload.
- Notifications are in-app only. No messaging between employer and student.
- `GET /api/portfolio/me` creates a private starter portfolio on first call.
- Deadlines are whole days in UTC.
- `PortfolioProject.hiddenByAdmin` is enforced everywhere it is read, but there is no admin screen to set it yet (Phase 7).

### Expect on first run
`npm install`, then a **new migration** (see DATABASE_SETUP.md), then `npm run db:seed`. Because the Prisma repositories and routes were never compiled against the real Prisma client or Express types, expect to see some type errors on the first `npm run build`; send them to me and I will fix them.


---
# Phase 7 additions

_Snapshot: the numbers in this section are the results at the end of that phase. The current totals are in the table at the top of this file and in the Phase 8 section._

All of the following ran in the same sandbox: no network, no PostgreSQL, no browser, no Express/Prisma/Vite, no AI provider.

### New automated tests (50 backend, 2 frontend)
| File | Tests | Covers |
|---|---|---|
| `verification.test.ts` | 10 | email-domain evidence, readiness, badge reset rule, schemas (reasons required, employers cannot self-verify), submit limits (one open, 3 per 30 days), approve/reject/revoke/direct grant, notifications with valid links, two-admin race |
| `moderation.test.ts` | 5 | report validation, one report per student, daily cap, alert at 3, remove/close/restore/dismiss, hidden from search/detail/apply/save, employer note, close-then-reopen blocked, queue ordering and filters |
| `candidates.test.ts` | 9 | verified-only gating (also after revoke), consent and suspension, no email in any response, all filters, ranking against own listing with pagination, saved list, invitations (listing rules, 14-day cooldown, daily cap, excerpt), student-side ownership |
| `recommend.test.ts` | 9 | knowledge base vs the real course and assessment files (every link exists; every skill-to-course link backed by the course text; no alias claimed twice), demo listing skills known, alias and text detection, ranking, reasons, match lift, resource availability, role anchor, starter set, determinism |
| `assistant.test.ts` | 14 | provider resolution (https rule, local hosts), reply cleaning, request shape and key handling, error classification without leaking bodies, timeout, built-in intents and labels, crisis handling, conversation ownership, daily cap, provider and fallback modes, no name/email in the prompt, prompt-injection hardening, recommendations service |
| `phase7.integration.test.ts` | 3 | cross-module scenarios on one shared world: verification -> search -> invitation -> application -> consent withdrawal -> revoke; reports -> removal -> recommender data -> restore; assistant and recommender agreeing on live listings |
| `frontend/src/lib/ai.test.ts` | 2 | assistant action links can only be same-site paths; prompt chips |

### Mutation check (do the tests actually catch mistakes?)
I deliberately broke 15 important rules, one at a time, and re-ran the Phase 7 tests (sources restored and verified identical afterwards):
| Deliberate break | Caught? |
|---|---|
| Unverified employers can search candidates | Yes |
| No 14-day invitation cooldown | Yes |
| No daily invitation cap | Yes |
| A student can change another student's invitation | Yes |
| A verification request can be decided twice (service check removed) | **No, and correctly so:** the repository's atomic `decide` independently returns the same 409, so this is an *equivalent* mutation (two layers guard one rule). |
| Lost-race guard in the service removed | **Not at first:** no test covered a stale read. I added one (two admins at the same moment); the break is now caught. |
| Renaming a verified company keeps the badge | Yes |
| Incomplete profiles can request verification | Yes |
| Removed listings stay publicly visible | Yes |
| Employer can reopen a removed listing | Yes |
| Admin can remove without a reason | Yes |
| Crisis messages are sent to the AI provider | Yes |
| Listing text can close the `<student_data>` block | Yes |
| Student data may go over plain http to a remote host | Yes |
| Already-owned skills are recommended | Yes |
| No daily limit on assistant messages | Yes |
Result: every non-equivalent break is caught.

### Static verification run on the finished code
| Check | Result |
|---|---|
| Strict `tsc` over 82 backend modules (everything not needing Express/Prisma, incl. all tests) | **0 errors** |
| Partial `tsc` of 68 frontend files against hand-written stubs, with unused-locals on | **0 errors in any Phase 6 or 7 file** (remaining output is stub gaps in older files) |
| esbuild bundle of the whole frontend (third-party packages externalised) | **succeeds, 70 modules**. Proven to fail with "No matching export" on a deliberately bad import (my first attempt at that proof did not fail because esbuild drops unused imports; redone with the import used) |
| Frontend API calls vs mounted backend routes | **89 calls: 86 matched automatically, 3 verified by hand (nested template literals / method in a variable), 0 unmatched** |
| Role guards (Phase 7 snapshot; Phase 8 re-run: 77 calls) | **67 role-scoped frontend calls, 0 mismatches**; every Phase 7 endpoint has a role guard |
| Dashboard navigation | every nav item has a panel; **every notification link the backend can create maps to a real route and, where it has a `#section`, a real anchor** |
| Prisma schema structure (own script, NOT `prisma validate`) | 37 models, 19 enums, relations and back-relations, index fields all valid; every column added to an existing table is optional or has a default (migration safe on data); enum values used in code exist in the schema |
| Content build | unchanged: output byte-identical to Phase 6 except the new `content/ai/` folder |

### Problems found and fixed while building and verifying Phase 7
1. A backend notification linked to `/employer#profile`, an anchor that does not exist (the panel is `#company`). Found by the navigation check; fixed and now asserted in a test.
2. Dashboard pages ignored `#section` links entirely, so every such notification link would have opened the top of the page. Fixed in `DashboardLayout`.
3. `VerifyRes` (Phase 5) used a union-valued discriminant that TypeScript may not narrow, which could break `npm run build`. Rewritten with one member per literal (behaviour unchanged).
4. The 'removed listing cannot be reopened' rule was not testable as first written (the listing was already open); the real loophole (close, then reopen) is now tested and mutation-checked.
5. A race between two admins deciding the same request had no test of its own (see mutation table).
6. Provider hardening added during review: invalid JSON from a provider is classified as a bad response, and listing titles/skill names placed in the prompt have angle brackets removed so they cannot close the data block.
7. Test-fixture mistakes (wrong expected percentages, an unanchored regex, a fixed fake clock) were fixed in the tests, not the code; none hid a code defect.

### What was NOT run (BLOCKED)
- **Express routes, Prisma repositories, the migration and the seed.** This includes the consent filter and AND-of-skills/alias matching in `prismaCandidateRepo`, the unique `pendingKey` and the transaction in `prismaVerificationRepo`, report ordering and counts in `prismaModerationRepo`, and conversation scoping in `prismaAssistantRepo`. The in-memory repositories implement the same interfaces, so the rules are tested, but the queries are not.
- **Any real AI provider.** Only a simulated one. Whether Ollama or a hosted free tier works with these settings, and the quality of its answers, is unknown.
- **Any page in a browser:** layout at 360/768/1280 px, animation, keyboard focus, reduced motion, hash scrolling, the chat composer.
- **`vite build` and the real frontend type check** (react, react-router, motion not installed here), and `prisma validate`/`generate`.
- **Rate limiters** (search and chat) in a running server.

### Known limitations
- Candidate skill aliases are expanded in the Prisma query only; the in-memory test repo matches exact names.
- Admin listing queue orders reported listings by *total* reports (Prisma cannot order by a filtered count); the open-report number shown per row is exact.
- The assistant's built-in mode is rule-based guidance, not a language model; it says so.
- Skill match and recommendations use skill names; self-rated levels are not compared.
- Notifications are in-app only. The invitation message is shown to the student as plain text; there is no in-platform reply thread (the student applies or contacts the employer outside the platform).
- Moderation has no separate audit-log table: the last moderator, time and note are stored on the listing, and verification decisions have their own audit rows.
- Course progress used in assistant answers is the share of published lessons completed (it does not include stage quizzes).

### Expect on first run
`npm install`, then the **new migration** (DATABASE_SETUP.md), then `npm run db:seed`. The Prisma repositories and routes were never compiled against the real Prisma client or Express types, so expect some type errors on the first `npm run build`; send them to me and I will fix them.


---
# Phase 8 additions

Same sandbox limits as before: no network, no PostgreSQL, no browser, no Express/Prisma/Vite, no AI provider.

### Exact test numbers (reconciled)
The full run reports 260 and the per-file counts sum to 260. The Phase 7 total was 233; Phase 8 added 27: `aiProvider.test.ts` 11, `aiLayer.test.ts` 10, `assessmentAdmin.test.ts` 6. Frontend: 17 to 18 (`ai.test.ts`, +1).

**Disclosure about the count (measured, corrected):** Two test files, `aiProvider.test.ts` (11 tests) and `aiLayer.test.ts` (10 tests), exercise the same provider-layer behaviours with different fixtures and assertions. Measured by comparing normalised test bodies: every `aiLayer` test has a same-topic counterpart in `aiProvider`, but only 1 of the 10 is a near-textual copy (similarity at least 0.60); 5 are partly different and 4 are distinct in structure. They are therefore overlapping coverage, not duplicates and not 10 extra behaviours. Counting each behaviour once, the suite has about 250 distinct behavioural checks (260 tests, minus the 10 that re-test an already-covered behaviour). All 260 genuinely run and pass; I kept both files because each asserts things the other does not. Every mutation below is also caught by `aiProvider.test.ts` and the other files without `aiLayer.test.ts`.

| File | Tests | Covers |
|---|---|---|
| `aiProvider.test.ts` | 11 | provider registry; Gemini needs a key, native URL, key in a header never in the URL, system text and merged turns, blocked or empty answers, error bodies not leaked; same service code on both wire formats; circuit breaker state machine; connection test (latency, codes, fixed sentences, no secrets, nothing called when unconfigured, timeout); service with breaker (three failures open it, instant built-in answers, recovery, reason stored); local mode never touches the breaker; admin status without secrets; usage statistics |
| `aiLayer.test.ts` | 10 | the same ten provider-layer behaviours as `aiProvider.test.ts` from a second angle, with different fixtures (see the measured disclosure above) |
| `assessmentAdmin.test.ts` | 6 | validation with per-question error paths; create (draft, unique address, related course); edit (ids preserved, unknown ids treated as new, dropped questions removed, address immutable, mismatched ids refused); publish (only complete content), archive, repeat; delete guard when attempted; all 8 shipped assessments pass the editor schema |
| `frontend/src/lib/ai.test.ts` | +1 | student-facing fallback notes are short, specific to the reason, and contain no technical detail |

### Mutation check (14 deliberate breaks, one at a time)
| Deliberate break | Caught? |
|---|---|
| Breaker never opens | Yes |
| Breaker lets every request through as a trial after the cool-down | Yes |
| Gemini key is not sent | Yes |
| A key-requiring provider is accepted without a key | Yes |
| A successful provider call does not close the breaker | Yes |
| Provider failures are not counted by the breaker | Yes |
| The reason for a fallback is not stored | Yes |
| Admin status leaks the API key | Yes |
| Fallback rate computed against the wrong total | Yes |
| Assessment address can be changed | Yes |
| An assessment students attempted can be deleted | Yes |
| Incomplete content can be published | Yes |
| Mismatched question ids are accepted | Yes |
| Duplicate assessment addresses are allowed | Yes |
All sources were restored and verified identical afterwards.

### Static verification on the finished code
| Check | Result |
|---|---|
| Strict `tsc`, 82 backend modules | **0 errors** |
| Partial `tsc` of 70 frontend files against stubs | **0 errors in Phase 6-8 files** |
| Syntax, 213 files | **0 errors** |
| esbuild bundle of the whole frontend | **succeeds** |
| API calls vs backend routes | **99 calls: 96 matched automatically, 3 by hand, 0 unmatched.** Also verified by hand: the 8 call sites whose path is built from a variable, and a search for raw `fetch`, `window.open` and `location.href` (none exist) |
| Roles | **77 role-scoped calls, 0 mismatches** |
| Internal links (nesting- and wildcard-aware; the `*` route must exist but never counts as a valid target) | **105 link uses, 40 distinct targets, 0 unresolved.** 40 real routes including nested `/learn/...`; the 404 fallback exists; the five Home feature tiles and every other Home link resolve; `/api` download links match backend routes. **Proven to detect a planted broken link** (`/student/assistent`), then restored (file identical to Phase 7) |
| Dashboard navigation | 9 admin nav items all have panels; no problems |
| Prisma schema (own structural script, NOT `prisma validate`) | 0 problems; every field the new repos use exists (36 checked); the new column is optional |

### Problems found and fixed during Phase 8
1. **Plan gap from Phase 7:** assessments could only be edited as JSON files; the plan says content editing from the UI. Closed with the admin assessment editor.
2. **Home-page strip tiles were dead cards** although the design sheet names the AI Career Assistant. Now linked.
3. **React key bug in my own editor** (new questions keyed by prompt length would have remounted and lost focus on every keystroke), caught on review before it ever ran; fixed with stable keys.
4. **My API-call check undercounted:** its pattern swallowed text after a call, so a second call close by was skipped (the assessment editor's `PUT` was missing from the list). Pattern fixed; the count rose from 98 to 99 and everything still matches.
5. **My first handling of the `*` route was wrong** (skipping it). A wildcard-aware, nesting-aware checker replaced it.
6. Two assertions in my own tests were wrong (latency arithmetic; an earlier regex) and were corrected in the tests, not the code.
7. One script bug (a "278 files deleted" false alarm from a wrong directory) was caught because the number equalled the total file count; the corrected check shows 0 deleted.

### What was NOT run (BLOCKED)
- **Any real AI provider.** Ollama, an OpenAI-compatible API and Google Gemini were only simulated. The Gemini adapter is written from my knowledge of its documented REST format and has never contacted Google; if it misbehaves, use `openai-compatible`.
- **Express routes, Prisma repositories, the migration and the seed** (new: `AiMessage.providerError`, the id-preserving assessment update transaction, the usage query, the assessment list counts).
- **Any page in a browser**, including the assessment editor, the AI panel, the chat and the Home tiles; the `vite build`, `prisma validate` and real frontend type check; the rate limiters.

### Known limitations
- The circuit breaker lives in server memory: it resets on restart and is per process.
- Usage statistics read at most 20,000 assistant messages in the period.
- The assistant has no streaming; an answer appears when complete.
- The editor has no preview mode and no undo beyond not saving.
- Question ids are only preserved if the editor sends them back, which it does; another client that omits them would recreate all questions (history is unaffected because attempts store their own details).

### Expect on first run
Migration `phase8_ai_provider_layer_and_assessment_editor` (one optional column), then `npm run db:seed`. As before, expect some type errors on the first real `npm run build` in the Prisma repositories and Express routes.
