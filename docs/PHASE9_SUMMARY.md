# Phase 9 summary

## What the plan says
`SkillBridge_Plan.xlsx` has **one combined row for phases 9 and 10**: "Polish, test scripts, README, TESTING_REPORT.md,
PROJECT_VERIFICATION.md, Windows setup guide, ZIP". The plan does not split it. This is the split used:

- **Phase 9 (this ZIP):** test and install scripts, one database setup process, the Windows guide, documentation updates,
  the packaged ZIP, plus the improvements from the independent audit (below).
- **Phase 10 (not started):** the first real run on your machine and fixing whatever it reveals, real browser tests of the
  real stack, email verification, final reports and the final ZIP. Details: `docs/PHASE10_BACKLOG.md`.

## Delivered (all as code, tested as far as the environment allows)
| Area | What changed |
|---|---|
| Database | One `init` migration generated from the final schema (40 tables); `db:setup`, `db:check`, `db:smoke`, `db:verify`; rewritten `DATABASE_SETUP.md` |
| Scripts | Root `test`, `verify`, `typecheck`, `build`, `check:all`, `install:ci`, `lock:create`; `setup-windows.bat`, `test-windows.bat`; `scripts/verify-wiring.mjs` |
| Users | Admin can create accounts, change roles (admin <-> student/employer), issue one-time reset links; passwords are never typed or shown; audit trail |
| Password reset | One-time links (hash-only storage, expiry, single use, ends all sessions). Self-service "Forgot password" works when `MAIL_DRIVER` is set |
| Admin | Settings & roles panel (registration switches, contact switch, announcement banner, role matrix, audit log); Reports & analytics (5 reports, CSV export); Contact messages |
| Contact | Public form with validation, honeypot, rate limit, stored messages, admin notification and a handled/read workflow |
| Home page | All invented numbers removed. Live counts from `/api/public/stats`; course cards no longer show ratings or learner counts |
| Navbar | Dropdown menus, notification bell with unread count, avatar menu, admin announcement banner; one shared bell component |
| Hero | Scroll track 440vh to 280vh, visible "Skip intro", one accessible `<h1>`, chips hidden below 1200px where they collided with text |
| Learning | Every lesson (104) gained "In depth", "Common mistakes" and "Check yourself" sections (median 53 to 172 words); video lessons render from allow-listed URLs |
| Certificates | Arabic, Urdu, Persian, Cyrillic and Greek names print correctly (embedded font, own shaping and bidi); CJK/Devanagari still refused |
| Hardening | `TRUST_PROXY` setting for correct rate limiting behind a proxy; registration can be paused; audit log of admin actions |

## Not done (see `PROJECT_STATUS.md` for the full list)
Lockfiles, real PostgreSQL/Prisma/Express/Vite/browser runs, email verification, bundled video lessons, a real-stack browser test suite.
