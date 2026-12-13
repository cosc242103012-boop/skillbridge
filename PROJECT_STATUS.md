# SKILLBRIDGE PROJECT STATUS (read this first in any new chat)

> **Update (final package):** both migrations present and unchanged (`20261201120000_init`; `20261202130000_add_updated_at_defaults` byte-identical to the supplied file). 16 learning paths, 136 lessons, 12 assessments. **Read `FEATURE_AUDIT.md` and `TESTING_REPORT.md` first; install and test with `UPGRADE_WINDOWS.md`.** All 28 features are implemented; none is marked DONE because no part of the real stack (backend, PostgreSQL, real CSS, real browser) could be run where this package was built. A 96-check Chromium run against a mock backend passed twice (`docs/evidence/`); it does not count as real-stack evidence.
> The sections below this line are the Phase 10 status and are kept as history; where they differ (course/lesson counts, the single migration, "AWAITING YOUR MACHINE") the update above and `FEATURE_AUDIT.md` are correct.


**Position:** Phase 10 is complete **as far as this build environment allows**. The environment had **no network, no PostgreSQL, no Prisma, no Express, no Vite and no way to install packages** (re-verified at the start of Phase 10; see `TESTING_REPORT.md`).
Everything that could be built and verified without those was done. Everything that needs them is turned into a **one-command run on your machine** (`run-all-checks-windows.bat`) that writes a single result file for you to send back. **Those runs have not happened yet and are marked AWAITING YOUR MACHINE.**
**Latest ZIP:** `skillbridge-phase10.zip`. **No feature is marked DONE**, because no feature's full workflow has been run against a real database and real HTTP server. This is deliberate, not an oversight.

## Phase 10 requirements, one by one
| # | Requirement | Status | Detail |
|---|---|---|---|
| 2 | Install dependencies, generate and commit **lockfiles**, verify clean install | **BLOCKED** | No network (`ENOTCACHED`; DNS resolves nothing). A lockfile cannot be written by hand (it needs registry integrity hashes). **You run:** `run-all-checks-windows.bat --install` (does `npm install`, then `npm run lock:create`). Then commit the two `package-lock.json` files |
| 2 | Windows scripts, `.env.example`, PostgreSQL instructions | **DONE as files; AWAITING YOUR MACHINE** to prove | `setup-windows.bat`, `test-windows.bat`, `run-all-checks-windows.bat`, `docs/WINDOWS_SETUP.md`, `DATABASE_SETUP.md`. The setup guide now has copy-paste CMD blocks |
| 3 | `prisma validate`, migration on real PostgreSQL, `migrate deploy`, seed, `db:verify`, repositories, FKs, unique, transactions, workflows | **BLOCKED here; AWAITING YOUR MACHINE** | A real PostgreSQL integration suite exists: `npm run test:db` (13 tests: schema 41 tables/20 enums, unique and FK constraints, registration/login/lockout, cascades, simultaneous-claim transactions for reset and verification links, admin operations, contact, all five reports, learning, certificate issue/verify/revoke, job apply/duplicate/ownership/withdraw). **Written but never executed.** It skips itself unless run through `test:db` against a database whose name contains "test" |
| 4 | Real Express HTTP, full `tsc`, Vite production build, all API calls against real backend | **BLOCKED here; AWAITING YOUR MACHINE** | Wiring is verified statically: 128 backend routes, **108/108** frontend API calls match on path and method. Request bodies produced by the real UI pass the real server validators (contract tests). `npm run check:all` does type-check, tests, wiring and build |
| 5 | Real browser stack at 360/768/1024/1100/1280 | **BLOCKED here (real stack); STAND-IN done** | 181/181 Chromium checks with the real components but stand-in libraries. Real-stack Playwright suite not written (it cannot be run or validated here) |
| 6 | **Email verification** | **DONE as code and tests; real email BLOCKED** | See "What was built". 8 backend tests, 11 UI checks, contract tests. Real delivery needs your provider: `npm run mail:probe` |
| 6 | **AI provider test** | **BLOCKED** | `npm run ai:probe` sends one real request with your key and reports success, latency or the exact failure. Adapters, timeout and circuit breaker are unit-tested with a fake `fetch` only |
| 6 | **Certificates: CJK** | **DONE** (verified by PDF text extraction and by looking at the rendered pages) | Chinese, Japanese, Korean, mixed with Latin/Arabic-script |
| 6 | **Certificates: Devanagari** | **NOT DONE** | Needs an Indic shaping engine (reordering, conjuncts, reph). Cannot be installed (no network). Such names are refused with a clear message, never printed wrongly |
| 6 | **Refresh lessons in old databases** | **DONE as code and tests; AWAITING YOUR MACHINE** against a real database | `npm run content:refresh` (dry run) and `-- --apply`. Only untouched starter text is rewritten; admin edits and all progress are never touched |
| 6 | **Verify all 104 lessons and enrichment** | **DONE** | Real tests over the shipped JSON |
| 6 | **Video URLs and player** | **PARTIAL** | Player and allow-list are tested. **No videos exist in the content and none were invented.** `npm run content:check-videos` verifies links against YouTube/Vimeo (needs network) once you add some |
| 8 | Security review and fixes | **DONE (review by code reading and tests; nothing attacked over HTTP)** | See `PROJECT_VERIFICATION.md`. Fixed this phase: timing difference in forgot-password; new verification flow follows the same one-time-link rules |
| 9 | Documentation | **DONE** | This file, `PROJECT_VERIFICATION.md`, `TESTING_REPORT.md`, `README.md`, `DATABASE_SETUP.md`, `docs/WINDOWS_SETUP.md`, `docs/PHASE10_BACKLOG.md` |
| 10 | ZIP with lockfiles | ZIP **DONE**; lockfiles **BLOCKED** | The ZIP contains no lockfiles because none could be generated. Everything else is included, with `SHA256SUMS.txt` |

## Package contents
**371 project files plus `SHA256SUMS.txt`** (372 entries in the ZIP; the manifest lists a checksum for each of the 371). Relative to the Phase 9 ZIP: 19 files added, 43 modified, **1 removed** (the superseded `20261125120000_init` migration, replaced by the regenerated `20261201120000_init`). All 291 files of Phases 1-8 are still present. No `node_modules`, `.env`, `dist`, build info, lockfiles or secrets.

## What was built in Phase 10
- **Email verification** (new sign-ups). Off by default. Enforced only when an admin switches it on in Settings **and** a mail provider is configured. Only accounts created while it is on are flagged, so existing users are never locked out. Login is refused (code `EMAIL_NOT_VERIFIED`, after the password is checked) until the emailed link is confirmed on a page by pressing a button, so mail scanners cannot use the link up. One-time, expiring, hash-only tokens; resend with a 60-second cooldown and a uniform answer. Seeded accounts, admin-created accounts and password-reset users count as verified. New table `EmailVerificationToken`, new columns `User.mustVerifyEmail` and `User.emailVerifiedAt`, and the single `init` migration was regenerated (**41 tables**, new folder `20261201120000_init`).
- **Forgot-password timing fix:** the response no longer reveals whether an email exists by how long it takes (work happens after the answer is decided).
- **CJK certificates:** Chinese, Japanese, Korean via a bundled TrueType font (WenQuanYi Zen Hei, GPLv2 with the font-embedding exception, licence file included), a **runtime glyph subsetter** (a CJK certificate is about 35 KB instead of 8 MB; verified against fontTools: valid font, identical outlines, composite glyphs followed), multi-font mixing per character, and line-breaking for text without spaces.
- **Safe content refresh** for databases seeded before Phase 9.
- **Real-machine tooling:** `run-all-checks-windows.bat`, `npm run collect`, `test:db`, `db:verify`, `ai:probe`, `mail:probe`, `content:check-videos`, `content:refresh`.

## The 28 features (final audit)
Legend: **DONE** = full workflow run successfully. **PARTIAL** = built; parts verified here, the rest needs a real database/server. **BLOCKED** = cannot be verified in this environment. **NOT DONE** = missing.
No feature reached DONE for the reason stated at the top. The "Verified here" column says what *was* really executed.

| # | Feature | Status | Verified here (real) | Still needs your machine |
|---|---|---|---|---|
| 1 | Student Registration & Login | PARTIAL | Register/login/lockout/sessions, password reset, email verification (service level, tested); forms in Chromium (stand-in) | Real DB + HTTP + cookies; real email |
| 2 | Role-Based Authentication | PARTIAL | Role rules, ownership, last-admin guard (tests); route guards present | Over real HTTP |
| 3 | Student Dashboard | PARTIAL | Wiring 108/108; logic tests | Real run |
| 4 | Employer Dashboard | PARTIAL | same | same |
| 5 | Admin Dashboard | PARTIAL | All panels rendered in Chromium (stand-in), requests match validators | Real API |
| 6 | Online Learning Modules | PARTIAL | 104 lessons deepened and verified; player tested | Real playback; **no videos exist** |
| 7 | Courses & Lessons Management | PARTIAL | Schema/validation tests, video allow-list | Real DB |
| 8 | Skill Assessment | PARTIAL | Grading logic tests | Real DB |
| 9 | Personalized Learning Roadmaps | PARTIAL | Logic tests | Real DB |
| 10 | Learning Progress Tracking | PARTIAL | Progress logic tests | Real DB (`test:db` covers it) |
| 11 | Certificate Generation | PARTIAL | **PDF generation is fully real-tested**: Latin, Arabic-script, Cyrillic, Greek, CJK, mixed; text extraction and visual check | Issuing against a real DB (`test:db`). Devanagari NOT DONE |
| 12 | Student Portfolio Builder | PARTIAL | Logic tests | Real DB |
| 13 | Project Showcase | PARTIAL | Logic tests | Real DB |
| 14 | Job Opportunities | PARTIAL | Logic tests | Real DB (`test:db`) |
| 15 | Internship Opportunities | PARTIAL | same | same |
| 16 | Employer Candidate Search | PARTIAL | Consent/ownership logic tests | Real DB |
| 17 | Student Profile & Skills | PARTIAL | Logic tests | Real DB |
| 18 | AI Career Assistant | PARTIAL / BLOCKED (real provider) | Fallback, adapters, timeout, circuit breaker with fake fetch | `npm run ai:probe` |
| 19 | AI-Based Skill Recommendations | PARTIAL | Deterministic logic tests | Real DB |
| 20 | Notifications | PARTIAL | Bell, unread count, items (Chromium stand-in); service tests | Real DB |
| 21 | Course Management | PARTIAL | Validation tests | Real DB |
| 22 | User Management | PARTIAL | Create, role change, reset link, suspend (tests + UI) | Real DB |
| 23 | Employer Management | PARTIAL | Verification logic tests | Real DB |
| 24 | Job & Internship Management | PARTIAL | Moderation logic tests | Real DB |
| 25 | Certificate Management | PARTIAL | Revoke/reinstate logic tests | Real DB (`test:db`) |
| 26 | Admin Reports & Analytics | PARTIAL | Builders and CSV tested | Real Prisma queries (`test:db`) |
| 27 | Search & Filtering | PARTIAL | Logic tests | Real DB |
| 28 | Responsive UI | PARTIAL | Chromium, 5 widths, stand-in libraries, screenshots inspected | Real Tailwind 3.4 and real animation |

No feature is **NOT DONE** as a whole. **No feature is hidden behind a placeholder.**

## BLOCKED, AWAITING YOUR MACHINE, or NOT DONE (complete list)
1. `npm install` and **lockfiles**: BLOCKED. 2. Full `tsc` (backend and frontend) and the Vite production build: BLOCKED. 3. PostgreSQL, `prisma validate`, `migrate deploy`, seed, `db:verify`, `test:db`: BLOCKED. 4. Real HTTP/Express/cookies/rate limiting: BLOCKED. 5. Real-stack browser tests: BLOCKED. 6. Real AI provider (`ai:probe`) and real email (`mail:probe`): BLOCKED. 7. **Devanagari (and other Indic/complex scripts) on certificates: NOT DONE.** 8. **Video lessons: none exist; checker built.** 9. Dependency vulnerability audit (`npm audit`): BLOCKED.

## Do this on your machine (exact commands: `docs/WINDOWS_SETUP.md`)
1. `run-all-checks-windows.bat --install` then send `final-results.txt`.
2. Create the three databases and fill `backend\.env` (see `DATABASE_SETUP.md`) and run `run-all-checks-windows.bat` again: it adds `db:verify` and `test:db` results.
3. Commit the two `package-lock.json` files it creates.

## Open decisions for you
Email provider (webhook works with any transactional-email API); hold unverified employers' listings; real AI model; screenshot uploads; in-platform messaging; whether admins may edit listing text.
