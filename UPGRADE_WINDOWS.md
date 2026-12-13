# QUICK START (read this first)

## If the TypeScript step failed with "Prisma types are missing"
**Cause:** the Prisma Client (the generated database types) was never created. npm normally creates it while installing, but it looks for `prisma\schema.prisma` relative to the folder where `npm install` was *started*; installing from the project root skipped it silently. **This package fixes that at the source:** the backend now generates the client on install (`postinstall`), before every type-check and build, and `prisma.schema` is set explicitly; `prisma` and `@prisma/client` are pinned to the same exact version (5.22.0). The run script also has two required steps (generate, then check) before the type-check.

Run these in **Command Prompt**, one line at a time (close any running `npm run dev:backend` window first: Windows cannot replace Prisma's engine file while it is in use, and `prisma generate` then reports EPERM):
```
cd /d C:\skillbridge-final
cd backend
npm install
npx prisma generate
npm run check:prisma
npm run typecheck
cd ..
```
`check:prisma` must print `ok Prisma Client is generated and matches the schema (41 models... enums)`. If `npx prisma generate` cannot download its engine, check your internet connection or proxy and try again.

## Then run the application
```
setup-windows.bat
npm run dev:backend
```
and in a second Command Prompt window:
```
npm run dev:frontend
```
Open http://localhost:5173. Accounts: `student@skillbridge.local`, `employer@skillbridge.local` (password = `SEED_DEMO_PASSWORD` in `backend\.env`) and the administrator at `/admin/login` (`SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`). `setup-windows.bat` applies the migrations and the idempotent seed to your existing database; it never resets or deletes anything.

## The complete check (optional, about 10 to 25 minutes)
```
run-all-checks-windows.bat --install
```
Everything below describes that run.

---

# One final installation and test session (Windows, keeps your database)

Nothing here deletes, resets or recreates your database. The run records the row count of every table before it changes anything and proves afterwards that none lost a row. Open **Command Prompt** and run the numbered commands in order.

## Before you start (2 minutes)
1. Unzip `skillbridge-final-package.zip` into a **new** folder, for example `C:\skillbridge-final`.
2. Copy your existing `backend\.env` into `C:\skillbridge-final\backend\.env`. It keeps your database address, passwords and keys. **Never send this file to anyone.**
3. Open `backend\.env`. It must contain (copy any missing name from `.env.example`):
   - `DATABASE_URL` (your real database), `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_DEMO_PASSWORD`.
   - `SHADOW_DATABASE_URL` and `TEST_DATABASE_URL`: each must be a **separate, empty** database (for example `skillbridge_shadow` and `skillbridge_test`). The tools refuse to run if either points at your real database, however the address is written.
   - Optional: `MAIL_DRIVER=smtp` with the `SMTP_*` lines (`docs\EMAIL_SETUP.md`); `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY` (`docs\AI_SETUP.md`). Leave them off if you do not want them tested.
4. Make sure PostgreSQL is running and that port 4000 (backend) and 5173 (website) are free (close any old SkillBridge windows).

## 1. Go to the folder
```
cd /d C:\skillbridge-final
```

## 2. Run everything with ONE command
```
run-all-checks-windows.bat --install
```
It takes roughly 10 to 25 minutes (the first run downloads dependencies and Chromium; Windows may ask to allow Node.js through the firewall: choose Allow). It runs these steps in this order and **stops safely at the first failure of a required step**:

| # | Step | Touches the database? |
|---|---|---|
| 1 | Node and npm versions; install dependencies; create the three lockfiles; check they match `package.json` | no |
| 2 | **Configuration check** of `backend\.env` (names only, never values) | no |
| 3 | **TypeScript type check**, **all logic tests**, wiring check, SQLite structure test, **production build** (the Vite output shows the real chunk sizes) | no |
| 4 | PostgreSQL connection check; `prisma validate` | read only |
| 5 | **Row counts of every table recorded** | read only |
| 6 | `prisma migrate status` (read only), then `prisma migrate deploy` (applies **only pending** migrations; with your database it should report nothing pending), then `db:seed` (adds the new courses and assessments; never overwrites) | additive |
| 7 | **Row counts compared: no table may have lost a row or vanished**; the seed is run a second time and must add nothing | read only |
| 8 | `db:verify` and the 13 real PostgreSQL tests, on the **separate** shadow and test databases | not your data |
| 9 | The **real backend and website are started**; the **API check** (student, employer, admin; access control; learning; PDFs; application flow; admin screens) and the **real-browser check in Chromium** (about 96 checks: pages, forms, enrolment, lessons, assessment, applications, portfolio, registration, admin panels, search, notifications, logout, on desktop and phone size) run against them; then both are stopped | adds test records, below |
| 9b | **Visual check on the real CSS**: screenshots of every page at desktop, tablet and phone width plus objective design checks (background colour, gradient button, glass blur, fonts loaded, hero start and end, reduced motion, overflow) | no |
| 10 | AI probe and email probe (only if configured); dependency security audit | no |

At the end it prints a SUMMARY (PASS, FAIL, WARN or SKIPPED per step) and writes `final-results.txt`. **Passwords, keys and database passwords are removed from that file automatically.**

**Test records it adds** (the run never edits or deletes anything else): one student account "New Test Student" (random password) and one "E2E Test Student", one internship "E2E smoke test internship" (closed again), and up to two applications by the demo student (applications cannot be removed; each run uses a listing that has none yet). Lesson completion, a saved listing and a test portfolio project are put back as they were.

## 3. Optional: test real email
After setting `MAIL_DRIVER=smtp` and the `SMTP_*` lines:
```
set E2E_MAIL_TO=your-own-address@example.com
run-all-checks-windows.bat
```

## 4. Look at it yourself (10 minutes; nothing can judge this for you)
```
npm run dev:backend
```
and in a second window
```
npm run dev:frontend
```
**First open `e2e-screenshots\visual\index.html`** (created by step 9b) and look through the pages: that is the visual acceptance step. Then open http://localhost:5173. Log in as `student@skillbridge.local` or `employer@skillbridge.local` (your `SEED_DEMO_PASSWORD`) or as the administrator at `/admin/login`. Check: the look of the pages and the scroll animation; the layout at phone width (press F12, then the device toolbar); the four new courses at `/courses`.

## What to send back
`final-results.txt` (open it first) and the `e2e-screenshots` folder (including `visual`), zipped, if it exists.

## If something fails
- **"STOPPING SAFELY"**: a required step failed; everything after it was skipped and your database was not changed by later steps. The step name and its output are in the report.
- **Configuration check fails**: it names the variable. Fix `backend\.env` and run again.
- **"Refusing to run: ... same database"**: `TEST_DATABASE_URL` or `SHADOW_DATABASE_URL` points at your real database. Create a separate empty database and change the setting.
- **Port already in use**: close the other SkillBridge window, or change `PORT` in `backend\.env`.
- **Chromium could not be downloaded**: connect to the internet once and run `npx playwright install chromium`, then run the command in step 2 again.
- **Never run** `prisma migrate reset`; it deletes all data.
