#!/usr/bin/env node
// Proves the committed migrations produce exactly the structure schema.prisma describes, using Prisma itself.
// Needs a PostgreSQL SERVER the user can create databases on (a throw-away "shadow" database). Works on Windows, macOS and Linux.
//   1. set SHADOW_DATABASE_URL in backend/.env (an empty database, e.g. skillbridge_shadow), or in the environment
//   2. npm run db:verify
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const backend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
import { sameDatabase, describeDb } from './dburl.mjs';
let url = process.env.SHADOW_DATABASE_URL;
const envFile = path.join(backend, '.env');
if (!url && fs.existsSync(envFile)) { const m = /^SHADOW_DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/m.exec(fs.readFileSync(envFile, 'utf8')); if (m) url = m[1]; }
if (!url) { console.error('SHADOW_DATABASE_URL is not set. Create an EMPTY database (for example skillbridge_shadow), put its URL in backend/.env as SHADOW_DATABASE_URL, then run again.'); process.exit(2); }
{ // Prisma applies every migration to the shadow database and wipes what is there, so it must never be a database that holds real data.
  let main = process.env.DATABASE_URL; let test = process.env.TEST_DATABASE_URL;
  if (fs.existsSync(envFile)) { const t = fs.readFileSync(envFile, 'utf8'); const g = (k) => { const m = new RegExp(`^${k}\\s*=\\s*"?([^"\\r\\n]+)"?`, 'm').exec(t); return m ? m[1] : undefined; }; main = main ?? g('DATABASE_URL'); test = test ?? g('TEST_DATABASE_URL'); }
  if (sameDatabase(url, main)) { console.error(`Refusing to run: SHADOW_DATABASE_URL points at the same database as DATABASE_URL (${describeDb(url)}). The shadow database is wiped during verification. Create a separate EMPTY database (for example skillbridge_shadow).`); process.exit(2); }
  if (sameDatabase(url, test)) { console.error('Refusing to run: SHADOW_DATABASE_URL points at the same database as TEST_DATABASE_URL. Use a separate empty database.'); process.exit(2); }
}
const r = spawnSync('npx', ['prisma', 'migrate', 'diff', '--from-migrations', 'prisma/migrations', '--to-schema-datamodel', 'prisma/schema.prisma', '--shadow-database-url', url, '--exit-code'], { cwd: backend, stdio: 'inherit', shell: true });
if (r.status === 0) console.log('\nOK: the migrations match schema.prisma exactly.');
else if (r.status === 2) console.error('\nDRIFT: the migrations and schema.prisma differ. Do NOT delete or edit any migration. Send this output; any correction will be a NEW additive migration.');
process.exit(r.status ?? 1);
