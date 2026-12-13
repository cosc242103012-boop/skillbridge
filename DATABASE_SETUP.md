# Database setup (PostgreSQL)

SkillBridge ships **two** database migrations, in this order. Both are already applied to the maintainer's PostgreSQL database; neither may ever be edited, renamed or deleted:

1. `backend/prisma/migrations/20261201120000_init` - the full schema (41 tables, 20 enums, Phases 1 to 10).
2. `backend/prisma/migrations/20261202130000_add_updated_at_defaults` - three additive statements that set `DEFAULT CURRENT_TIMESTAMP` on `updatedAt` for `StudentSkill`, `PortfolioProject` and `AiConversation`. Its SQL is the exact file supplied from the local project (SHA-256 `eb998867...c4b0b3`).

This release adds **no new migration**: the new learning paths are content (seeded as data), not schema.

## Fresh install: one process

1. **Install PostgreSQL 16** (Windows: https://www.postgresql.org/download/windows/; remember the `postgres` password).
2. **Create the database and a user.** In `psql` as the `postgres` user:
   ```sql
   CREATE USER skillbridge_user WITH PASSWORD 'choose-a-strong-password';
   CREATE DATABASE skillbridge OWNER skillbridge_user;
   ```
   Windows `psql`: `"C:\Program Files\PostgreSQL\16\bin\psql.exe" -U postgres`
3. **Create `backend/.env`** from `.env.example` and set `DATABASE_URL` and the three `CHANGE_ME` values
   (`SEED_ADMIN_PASSWORD`, `SEED_DEMO_PASSWORD`, and the database password inside the URL).
4. **Install and set up** from the project root:
   ```
   npm run install:all
   npm run db:setup
   ```
   `db:setup` runs `prisma generate`, `prisma migrate deploy` (applies the committed migration; no prompts, no shadow
   database) and the seed (3 demo accounts, 15 courses, 11 assessments, 8 demo listings, a demo portfolio).
5. Start the app: `npm run dev:backend` and, in a second window, `npm run dev:frontend`.

## Prove the migration is correct (recommended, once)

The init migration was produced by `backend/scripts/dbtools.mjs` (a generator that follows Prisma's naming rules), because
Prisma and PostgreSQL were not available where it was built. Ask Prisma itself to confirm it:

1. Create a second, empty database: `CREATE DATABASE skillbridge_shadow OWNER skillbridge_user;` and give the user
   `ALTER USER skillbridge_user CREATEDB;`.
2. Put its URL in `backend/.env` as `SHADOW_DATABASE_URL`.
3. Run `npm run db:verify`.

- **"OK: the migrations match schema.prisma exactly."** Nothing more to do.
- **"DRIFT"** Prisma found a difference. **Do not delete or edit any migration.** Send the diff output; any correction will be a new, additive migration.

## Checks that need no PostgreSQL

| Command (in `backend`) | What it proves |
|---|---|
| `npm run db:check` | with a single migration: that it matches what the generator produces. With two or more it prints SKIP (use `npm run db:verify`) |
| `npm run db:smoke` | the same structure builds in an in-memory SQLite database (Node 22.5+); foreign keys resolve, unique and enum constraints hold, defaults are right, deleting a user cascades. **Not a PostgreSQL test** |

## Changing the schema later

Edit `schema.prisma`, then, **inside the `backend` folder**, run `npm run db:migrate -- --name what_changed` (creates a NEW migration; never edit an existing one). `npm run db:generate-init` now **refuses to run** once any migration exists, so it can no longer overwrite an applied migration.
Commit the new folder. Other machines get it with `npm run db:setup`.

## Safety tools (all read-only unless stated)
| Command (from the project folder) | What it does |
|---|---|
| `npm run db:ping --prefix backend` | Connects and prints a safe summary: database name and host (never the password), PostgreSQL version, table count, applied migrations |
| `npm run db:snapshot --prefix backend -- save` | Records the **row count of every table** (counts only, no data) to `backend\.snapshot-before.json` |
| `npm run db:snapshot --prefix backend -- compare` | Compares the current counts with the snapshot and **fails if any table lost a row or disappeared**. Session-like tables (sessions, one-time tokens) may shrink without failing, and are named in the output |
| `npm run check:config` | Checks `backend\.env` by variable name only. Refuses a `TEST_DATABASE_URL` or `SHADOW_DATABASE_URL` that points at the real database |

`db:verify` and `test:db` also refuse to run when their database is the same as `DATABASE_URL`. The comparison is by **what the address points at** (host, port, database name, schema), so `localhost` vs `127.0.0.1`, an added `?sslmode=` or an explicit default port cannot fool it. `test:db` additionally requires the name to contain "test". The final run (`run-all-checks-windows.bat`) takes the snapshot, applies pending migrations and the seed, compares, and runs the seed a second time to prove it adds nothing.

## Updating an existing database (the safe path)

Your database keeps its data. Do **not** reset or recreate it.

1. From `backend`: `npx prisma migrate status` - both migrations should be listed as applied. If the second is reported as not yet applied, `npx prisma migrate deploy` applies it (it only sets three column defaults).
2. To receive the new learning paths and assessments: `npm run db:seed`. It is idempotent: users are `upsert` with no update, and existing courses and assessments are skipped by slug, so admin edits and student progress are untouched. Only the three new courses and three new assessments are added.
3. Never run `prisma migrate reset` (the old `db:reset` shortcut was removed): it deletes everything.

## Real PostgreSQL integration tests (13/13 passed on the maintainer's Windows machine)
`npm run test:db` (from the project root) runs 13 tests with the **real Prisma repositories and services** against a dedicated test database: schema (41 tables, 20 enums), unique and foreign-key constraints, registration, login and lockout, cascades, one-time links claimed by exactly one of two simultaneous requests, admin operations, contact, all five reports, enrolment and progress, certificate issue/verify/revoke, job applications and ownership.
1. Create a third empty database: `CREATE DATABASE skillbridge_test OWNER skillbridge_user;`
2. Put its URL in `backend\.env` as `TEST_DATABASE_URL` (the name must contain "test"; the runner refuses anything else or the same URL as `DATABASE_URL`).
3. Run `npm run test:db`. It applies the migration, seeds the test database and runs the tests. **Never point it at real data.**
The maintainer reported 13/13 passing against real PostgreSQL. This release did not re-run them (no PostgreSQL where it was built).

## Re-seeding

`npm run db:seed` is safe to repeat: it skips courses and assessments that already exist, so edits made in the admin
dashboard are never overwritten. Lesson text added in Phase 9 (the "In depth", "Common mistakes" and "Check yourself"
sections) is therefore **not** applied to courses that already exist in an older database. On a fresh database it is
included. To bring an older database up to date **safely**, run `npm run content:refresh` (dry run: prints what would change, changes nothing), then `npm run content:refresh -- --apply`. Only lessons whose text is still the untouched starter text are rewritten; lessons an administrator edited are left alone and listed; student progress, enrolments and certificates are never touched (only the lesson text column is written, guarded by the old text).

## Schema overview

Users, sessions and profiles (student, employer); skills; courses, stages, lessons, exercises, resources, projects;
enrollments and progress; assessments, questions and attempts; certificates; opportunities, applications, saved items;
portfolios and projects; employer verification, listing reports, candidate invitations and saved candidates; AI
conversations and messages; notifications; platform settings; **new in Phase 9:** `ContactMessage`,
`PasswordResetToken` and `EmailVerificationToken` (only a SHA-256 hash of each one-time link is stored) and `AuditLog`. Phase 10 added `User.mustVerifyEmail` and `User.emailVerifiedAt`.
Roles are the `UserRole` enum (STUDENT, EMPLOYER, ADMIN); fine-grained rules are enforced in the backend.

## Status (honest)

| Item | Status |
|---|---|
| `prisma validate` (from `backend`, with `.env` loaded) | **PASS** on the maintainer's machine (41 tables, 20 enums). An earlier failure was a wrong working directory |
| PostgreSQL migration verification (`db:verify`) | **PASS** on the maintainer's machine: no difference detected |
| Real PostgreSQL integration tests (`test:db`) | **PASS 13/13** on the maintainer's machine |
| SQLite structural smoke (`db:smoke`) | **PASS** 41 tables, 61 checks (also re-run in this release's build environment; not PostgreSQL) |
| Second migration present and byte-identical to the supplied file | **VERIFIED** here with `cmp` and SHA-256 |
| Behaviour of this release's seed on a real database | **NOT RUN** here (no PostgreSQL). Reasoned from the code: idempotent, skips existing slugs |
