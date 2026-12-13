#!/usr/bin/env node
// npm run test:db  Runs the PostgreSQL integration tests against a DEDICATED TEST database.
//   1. create an empty database, e.g. skillbridge_test
//   2. put its URL in backend/.env as TEST_DATABASE_URL (the database name must contain "test")
// It applies the migration, seeds, then runs src/tests-db/*.db.test.ts. NEVER point it at your real data.
import { sameDatabase, describeDb } from './dburl.mjs';
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const backend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readEnv = (k) => { if (process.env[k]) return process.env[k]; const f = path.join(backend, '.env'); if (!fs.existsSync(f)) return ''; const m = new RegExp(`^${k}\\s*=\\s*"?([^"\\r\\n]+)"?`, 'm').exec(fs.readFileSync(f, 'utf8')); return m ? m[1] : ''; };
const url = readEnv('TEST_DATABASE_URL'), main = readEnv('DATABASE_URL');
if (!url) { console.error('TEST_DATABASE_URL is not set. Create an EMPTY database such as skillbridge_test and put its URL in backend/.env.'); process.exit(2); }
const dbName = (/\/([^/?]+)(\?|$)/.exec(url) ?? [])[1] ?? '';
if (!/test/i.test(dbName)) { console.error(`Refusing to run: the database name "${dbName}" does not contain "test".`); process.exit(2); }
if (url === main || sameDatabase(url, main)) { console.error(`Refusing to run: TEST_DATABASE_URL points at the same database as DATABASE_URL (${describeDb(url)}). These tests create data; they must only ever use a dedicated empty test database.`); process.exit(2); }
const env = { ...process.env, DATABASE_URL: url, SB_DB_TESTS: '1' };
const run = (label, cmd) => { console.log(`\n== ${label}`); const r = spawnSync(cmd, { cwd: backend, env, stdio: 'inherit', shell: true }); if (r.status !== 0) { console.error(`\nSTEP FAILED: ${label}`); process.exit(r.status ?? 1); } };
run('prisma generate', 'npx prisma generate'); run('prisma migrate deploy (applies the init migration to the test database)', 'npx prisma migrate deploy'); run('seed', 'npx tsx prisma/seed.ts');
const r = spawnSync('npx tsx --test src/tests-db/*.db.test.ts', { cwd: backend, env, stdio: 'inherit', shell: true }); process.exit(r.status ?? 1);
