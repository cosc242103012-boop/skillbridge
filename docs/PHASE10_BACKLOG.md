# Phase 10 outcome and what remains

This file replaces the Phase 9 backlog. Items are grouped by *who* can finish them.

## Done in Phase 10
Email verification; forgot-password timing fix; CJK certificates with a runtime glyph subsetter; safe content refresh for old databases; PostgreSQL integration suite (written); one-command Windows results collector; AI, mail and video probes; documentation; security review; final ZIP.

## Awaiting your machine (exact steps in `docs/WINDOWS_SETUP.md`)
1. `run-all-checks-windows.bat --install`: installs, **creates the lockfiles** (commit them), type-checks, tests, builds, validates the Prisma schema. Send `final-results.txt`.
2. Create the shadow and test databases, fill `backend\.env`, run `run-all-checks-windows.bat` again: adds `db:verify` and the **13 PostgreSQL integration tests**. Send the file again.
3. Optional: `npm run ai:probe`, `npm run mail:probe -- you@example.com`, `npm run content:refresh` (dry run), `npm run content:check-videos`.
Expect failures on the first real run (never compiled against the real libraries); each result tells exactly what to fix.

## Not done (needs engineering, not just a run)
- **Devanagari and other Indic/complex scripts on certificates** (an Indic shaping engine such as HarfBuzz is required; refused with a clear message meanwhile).
- **Video lessons:** none exist in the content. Add real links in the admin lesson editor, then run `content:check-videos`.
- **Real-stack browser test suite** (Playwright against the running app) and visual regression, to replace the stand-in checks.
- **`npm audit` and dependency updates.**
- Open decisions: email provider choice, hold listings from unverified employers, real AI model, screenshot uploads, in-platform messaging, admin editing of listing text.
