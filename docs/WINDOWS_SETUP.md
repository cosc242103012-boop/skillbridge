# Windows setup guide

Everything below uses **Command Prompt**. Folder used in the examples: `C:\skillbridge`.

## 1. Install the tools (once)
1. **Node.js 20 or newer** (LTS) from https://nodejs.org. Check: `node -v`.
2. **PostgreSQL 16** from https://www.postgresql.org/download/windows/. Remember the `postgres` password.
3. Optional: **Git** and **VS Code**.

## 2. Unzip and configure
1. Unzip `skillbridge-phase9.zip` so you have `C:\skillbridge`.
2. Create the database and user (see `DATABASE_SETUP.md`, step 2).
3. Run `setup-windows.bat`. The first run creates `backend\.env` and stops. Open it in Notepad, set `DATABASE_URL` and every
   `CHANGE_ME`, save, and run `setup-windows.bat` again. It installs everything and sets up the database.

## 3. Run
Open two Command Prompt windows in `C:\skillbridge`:
```
npm run dev:backend
npm run dev:frontend
```
Open **http://localhost:5173** (use `localhost`, not `127.0.0.1`). API health: http://localhost:4000/api/health.
Admin sign-in: http://localhost:5173/admin/login.

## 4. Check that everything works
- `test-windows.bat` runs the logic tests, the wiring check and the SQLite structure check (no database needed).
- `npm run check:all` also runs the type check and the production build (needs `npm run install:all` first).
- `npm run db:verify` asks Prisma to confirm the migration (needs the shadow database from `DATABASE_SETUP.md`); `npm run test:db` runs the real PostgreSQL tests (section 6).

## 5. Create the dependency lockfiles (once, then commit them)
The ZIP contains no `package-lock.json` (it could not be generated without network access). On your machine run
`npm run lock:create`, keep the two new files, and from then on use `npm run install:ci` for exact, reproducible installs.

## Optional features
- **Email** (password-reset emails): see `MAIL_DRIVER` in `.env.example`. Without it, administrators give people one-time links.
- **AI model**: `docs/AI_SETUP.md`.
- **Certificates with Urdu/Arabic names**: works out of the box (bundled font). To use a different font, set `CERT_UNICODE_FONT`.

## Common problems
| Symptom | Fix |
|---|---|
| `'node' is not recognized` | Reinstall Node.js and reopen Command Prompt |
| `password authentication failed` | The password in `DATABASE_URL` must match the one you gave `skillbridge_user` |
| Login works but pages show "Not allowed" | Open the site as `localhost:5173`, not `127.0.0.1` |
| `prisma migrate deploy` says the database is not empty | You have an older database; see "If you already ran prisma migrate dev" in `DATABASE_SETUP.md` |
| Port 4000 or 5173 busy | Close the other program, or change `PORT` in `backend\.env` |

## 6. Phase 10 verification: exact commands (awaiting your machine)
These produce one file, `final-results.txt`, which you send back. Passwords, keys and database passwords are removed from it automatically.

**Step A. Install, create lockfiles, check everything that needs no database** (Command Prompt, in `C:\skillbridge`):
```
copy .env.example backend\.env
notepad backend\.env
run-all-checks-windows.bat --install
```
In Notepad, set `DATABASE_URL` and every `CHANGE_ME`, then save. The script runs `npm install`, **creates the two `package-lock.json` files (keep and commit them)**, then type-checks, runs the tests, the wiring check, the production build and `prisma validate`.

**Step B. Create the databases** (use the `postgres` password you chose at install):
```
"C:\Program Files\PostgreSQL\16\bin\psql.exe" -U postgres
```
then, inside `psql`:
```
CREATE USER skillbridge_user WITH PASSWORD 'choose-a-strong-password' CREATEDB;
CREATE DATABASE skillbridge OWNER skillbridge_user;
CREATE DATABASE skillbridge_shadow OWNER skillbridge_user;
CREATE DATABASE skillbridge_test OWNER skillbridge_user;
\q
```
In `backend\.env` set `DATABASE_URL` (skillbridge), `SHADOW_DATABASE_URL` (skillbridge_shadow) and `TEST_DATABASE_URL` (skillbridge_test), all with the same user and password.

**Step C. Set up the real database, then run every database check:**
```
npm run db:setup
run-all-checks-windows.bat
```
This adds `db:verify` (Prisma checks the migration) and `test:db` (13 real PostgreSQL tests). Send the new `final-results.txt`.

**Optional real-service checks:**
```
npm run ai:probe
npm run mail:probe -- you@example.com
npm run content:refresh
npm run content:check-videos
```
`ai:probe` needs `AI_PROVIDER` and your key in `backend\.env` (`docs/AI_SETUP.md`). `mail:probe` needs `MAIL_DRIVER=webhook` and `MAIL_WEBHOOK_URL`. Turn on email verification afterwards in Admin, Settings & roles.

Nothing in this section has been run by me; I cannot reach your computer. A step marked FAIL in the file is information, not a problem: it tells me exactly what to fix.
