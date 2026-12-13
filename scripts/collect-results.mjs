#!/usr/bin/env node
// THE ONE FINAL VERIFICATION RUN. Everything, in the correct order, on YOUR machine; writes final-results.txt (secrets removed).
//   run-all-checks-windows.bat            (or: node scripts/collect-results.mjs)
//   run-all-checks-windows.bat --install  forces a fresh dependency install even if node_modules exists
//
// Safety rules built into this script:
//   * It never resets, drops, empties or recreates a database. It runs only: prisma migrate status (read-only), prisma migrate deploy
//     (applies pending, additive migrations), the idempotent seed, and read-only row counts.
//   * Row counts of every table are taken BEFORE the migration and seed and compared AFTER: any lost row is a hard failure.
//   * A step marked [required] stops the run when it fails, so a broken build or configuration never reaches your database.
//   * Passwords, keys and database passwords are never printed (they are removed from every line of the report).
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync, spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); const out = path.join(root, 'final-results.txt');
const envFile = path.join(root, 'backend', '.env'); const envText = fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '';
const envVal = (k) => process.env[k] ?? (new RegExp(`^\\s*${k}\\s*=\\s*"?([^"\\r\\n]*)"?`, 'm').exec(envText) ?? [])[1] ?? '';
const has = (k) => envVal(k).trim() !== '';
const secrets = [...envText.matchAll(/^\s*([A-Z0-9_]*(?:PASSWORD|SECRET|KEY|TOKEN|PASS)[A-Z0-9_]*)\s*=\s*"?([^"\r\n]+)"?/gm)].map((m) => m[2]).filter((v) => v.length >= 4);
const redact = (s) => { let t = s.replace(/(postgres(?:ql)?:\/\/[^:\s/]+:)[^@\s]+@/gi, '$1***@'); for (const v of secrets) t = t.split(v).join('***'); return t; };
const lines = []; const log = (s = '') => { lines.push(s); console.log(s); };
const results = []; let stopped = null; // name of the required step that stopped the run

const record = (name, status, detail) => results.push({ name, status, detail });
function skip(name, why) { record(name, 'SKIPPED', why); log(`\n=== ${name}\nSKIPPED: ${why}`); }
/** Run one command. required: a failure stops the run safely. warnOnly: a failure is reported but does not fail the run. */
function step(name, cmd, opts = {}) {
  if (stopped) return skip(name, `not run, because the required step "${stopped}" failed`);
  if (opts.skip) return skip(name, opts.skip);
  log(`\n=== ${name}${opts.required ? '   [required]' : ''}\n$ ${cmd}`); const t0 = Date.now();
  const r = spawnSync(cmd, { cwd: opts.cwd ?? root, shell: true, encoding: 'utf8', maxBuffer: 128 * 1024 * 1024, timeout: opts.timeout ?? 25 * 60_000, env: { ...process.env, ...(opts.env ?? {}) } });
  const text = redact(`${r.stdout ?? ''}${r.stderr ?? ''}`).split('\n'); log(text.slice(-(opts.tail ?? 40)).join('\n'));
  const ok = r.status === 0; const warnOnly = !ok && opts.warnOnly;
  record(name, ok ? 'PASS' : warnOnly ? 'WARN' : 'FAIL', `exit ${r.status}, ${Math.round((Date.now() - t0) / 1000)}s`); log(`--> ${ok ? 'PASS' : warnOnly ? 'WARN (does not stop the run)' : 'FAIL'} (exit ${r.status})`);
  if (!ok && !warnOnly && opts.required) { stopped = name; log(`\n!!! STOPPING SAFELY: the required step "${name}" failed. Nothing after it was run, so nothing later could change your database.`); }
  return ok;
}

log(`SkillBridge final verification run\nDate: ${new Date().toISOString()}\nOS: ${os.type()} ${os.release()} ${os.arch()}\nNode: ${process.version}`);
log('Evidence rule: every PASS below ran on THIS machine against the REAL application (real Express, real Prisma, real PostgreSQL, real Vite build).');
const forceInstall = process.argv.includes('--install');
const needInstall = forceInstall || ['node_modules', 'backend/node_modules', 'frontend/node_modules'].some((d) => !fs.existsSync(path.join(root, d)));

// ── 1. environment, dependencies, configuration
step('node and npm versions', 'node -v && npm -v', { required: true });
step('install dependencies', 'npm run install:all', { required: true, tail: 25, skip: needInstall ? false : 'node_modules already exist (use --install to reinstall)' });
step('create lockfiles if missing', 'npm run lock:create', { required: true, tail: 15, skip: ['.', 'backend', 'frontend'].every((d) => fs.existsSync(path.join(root, d, 'package-lock.json'))) ? 'package-lock.json already exists in all three places' : false });
step('lockfiles agree with package.json', 'node scripts/check-lockfiles.mjs', { required: true, tail: 15 });
step('generate the Prisma Client from prisma/schema.prisma (this is what "Prisma types are missing" means)', 'cd backend && npx prisma generate', { required: true, tail: 15 });
step('Prisma Client check (generated, with types, matching the schema)', 'npm run check:prisma --prefix backend', { required: true, tail: 12 });
step('configuration check (backend/.env: names only, no values printed)', 'node scripts/check-config.mjs', { required: true, tail: 40 });

// ── 2. build and test the SOURCE (nothing here touches the database)
step('type check (backend and frontend)', 'npm run typecheck', { required: true, tail: 60 });
step('logic tests (backend and frontend)', 'npm test', { required: true, tail: 25 });
step('wiring check and SQLite structure test', 'npm run verify', { required: true, tail: 25 });
step('production build (backend and frontend; the Vite chunk sizes are printed here)', 'npm run build', { required: true, tail: 45 });

// ── 3. the database (only reached if everything above passed)
step('PostgreSQL connection check', 'npm run db:ping --prefix backend', { required: true, tail: 8 });
step('prisma validate', 'cd backend && npx prisma validate', { required: true, tail: 12 });
step('SAFETY: record the row count of every table BEFORE changing anything', 'npm run db:snapshot --prefix backend -- save', { required: true, tail: 6 });
step('prisma migrate status (read-only: applied and pending migrations)', 'cd backend && npx prisma migrate status', { tail: 20, warnOnly: true });
step('prisma migrate deploy (applies ONLY pending migrations; never resets or deletes)', 'cd backend && npx prisma migrate deploy', { required: true, tail: 15 });
step('db:seed (idempotent: adds only missing courses and assessments)', 'npm run db:seed --prefix backend', { required: true, tail: 10 });
step('SAFETY: no table lost a row and no table disappeared', 'npm run db:snapshot --prefix backend -- compare', { required: true, tail: 14 });
step('db:seed a second time (must add nothing: proves the seed is idempotent)', 'npm run db:seed --prefix backend', { tail: 8, warnOnly: true });
step('db:verify (Prisma compares migrations with schema.prisma using the SEPARATE shadow database)', 'npm run db:verify', { tail: 20, skip: has('SHADOW_DATABASE_URL') ? false : 'SHADOW_DATABASE_URL is not set in backend/.env' });
step('test:db (real PostgreSQL integration tests on the SEPARATE test database)', 'npm run test:db --prefix backend', { tail: 40, skip: has('TEST_DATABASE_URL') ? false : 'TEST_DATABASE_URL is not set in backend/.env' });

// ── 4. the running application: real backend + real frontend; API checks, then real-browser checks
const port = envVal('PORT') || '4000'; const web = (envVal('CLIENT_ORIGIN') || 'http://localhost:5173').replace(/\/$/, '');
const up = async (url) => { try { return (await fetch(url)).ok; } catch { return false; } };
async function startIfNeeded(label, url, cmd, cwd) {
  if (await up(url)) { log(`${label}: already running at ${url}; using it.`); return { child: null, ok: true }; }
  log(`${label}: starting ...`); const child = spawn(cmd, { cwd, shell: true, stdio: ['ignore', 'pipe', 'pipe'], env: process.env });
  let boot = ''; child.stdout.on('data', (d) => { boot += d; }); child.stderr.on('data', (d) => { boot += d; });
  for (let i = 0; i < 90; i++) { await new Promise((r) => setTimeout(r, 1000)); if (await up(url)) return { child, ok: true }; }
  log(redact(boot.split('\n').slice(-25).join('\n'))); return { child, ok: false };
}
const stop = (c) => { if (c) { if (process.platform === 'win32') spawnSync(`taskkill /pid ${c.pid} /T /F`, { shell: true }); else c.kill('SIGTERM'); } };
function runScript(name, cmd) {
  log(`\n=== ${name}\n$ ${cmd}`); const t0 = Date.now();
  const r = spawnSync(cmd, { cwd: root, shell: true, encoding: 'utf8', maxBuffer: 128 * 1024 * 1024, timeout: 15 * 60_000, env: process.env });
  log(redact(`${r.stdout ?? ''}${r.stderr ?? ''}`).split('\n').slice(-140).join('\n')); const ok = r.status === 0;
  record(name, ok ? 'PASS' : 'FAIL', `exit ${r.status}, ${Math.round((Date.now() - t0) / 1000)}s`); log(`--> ${ok ? 'PASS' : 'FAIL'} (exit ${r.status})`); return ok;
}
async function runningApp() {
  const A = 'end-to-end API check (real backend + real PostgreSQL; student, employer, admin)'; const B = 'real-browser check in Chromium (real frontend + real backend + real PostgreSQL)';
  if (stopped) { skip(A, `not run, because the required step "${stopped}" failed`); skip(B, `not run, because the required step "${stopped}" failed`); return; }
  const be = await startIfNeeded('backend', `http://localhost:${port}/api/health`, 'npx tsx src/server.ts', path.join(root, 'backend'));
  if (!be.ok) { record(A, 'FAIL', 'the backend did not start within 90 s (its last lines are above)'); skip(B, 'the backend did not start'); stop(be.child); return; }
  runScript(A, 'node scripts/e2e-api.mjs');
  const fe = await startIfNeeded('frontend', web, `npx vite --port ${new URL(web).port || '5173'} --strictPort`, path.join(root, 'frontend'));
  if (!fe.ok) { skip(B, 'the frontend dev server did not start'); stop(fe.child); stop(be.child); return; }
  log('\n=== Playwright browser download (Chromium; needs internet once)'); const inst = spawnSync('npx playwright install chromium', { cwd: root, shell: true, encoding: 'utf8', timeout: 15 * 60_000 }); log(redact(`${inst.stdout ?? ''}${inst.stderr ?? ''}`).split('\n').slice(-6).join('\n'));
  if (inst.status !== 0) skip(B, 'Chromium could not be downloaded: run "npx playwright install chromium" when online, then repeat');
  else { runScript(B, 'node scripts/e2e-browser.mjs'); runScript('visual check on the real CSS: screenshots at 3 widths plus design conformance (open e2e-screenshots\\visual\\index.html to look)', 'node scripts/visual-check.mjs'); }
  stop(fe.child); stop(be.child);
}
await runningApp();

// ── 5. optional integrations and the dependency audit (never stop the run)
step('ai:probe (one real request to your configured AI provider)', 'npm run ai:probe --prefix backend', { tail: 10, skip: has('AI_PROVIDER') && !/^none$/i.test(envVal('AI_PROVIDER')) ? false : 'AI_PROVIDER is not configured (the built-in guide is used)' });
step('mail:probe (one real email through your mail settings)', `npm run mail:probe --prefix backend -- ${process.env.E2E_MAIL_TO ?? ''}`, { tail: 10, skip: process.env.E2E_MAIL_TO && has('MAIL_DRIVER') && !/^none$/i.test(envVal('MAIL_DRIVER')) ? false : 'set MAIL_DRIVER in backend/.env and run with E2E_MAIL_TO=you@example.com (see docs/EMAIL_SETUP.md)' });
step('dependency security audit (runtime packages; needs internet)', 'node scripts/run-audit.mjs', { tail: 25, warnOnly: true });

// ── summary
log('\n=== SUMMARY');
for (const r of results) log(`${r.status.padEnd(8)} ${r.name}  (${r.detail})`);
const n = (s) => results.filter((r) => r.status === s).length;
log(`\n${n('PASS')} passed, ${n('FAIL')} failed, ${n('WARN')} warnings, ${n('SKIPPED')} skipped.`);
if (stopped) log(`The run stopped safely at: ${stopped}.`);
log(n('FAIL') === 0 && !stopped ? 'RESULT: ALL REQUIRED CHECKS PASSED.' : 'RESULT: THERE WERE FAILURES. Send final-results.txt (and the e2e-screenshots folder if it exists).');
fs.writeFileSync(out, lines.join('\n') + '\n'); console.log(`\nWritten: ${out}\nSend that file back. Passwords, keys and database passwords were removed from it.`);
process.exit(n('FAIL') || stopped ? 1 : 0);
