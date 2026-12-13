#!/usr/bin/env node
// Configuration check:  npm run check:config
// Reads backend/.env (and the environment), reports problems by VARIABLE NAME ONLY. It never prints a value, a password or a key.
// Exit code 1 if anything would stop the app working or would be unsafe in production; warnings do not fail the run.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { dbIdentity, sameDatabase, describeDb } from '../backend/scripts/dburl.mjs';

export const AI_PROVIDERS = { none: {}, ollama: { key: false, https: false, model: true }, 'openai-compatible': { key: true, https: true, model: true, base: true }, gemini: { key: true, https: true, model: true }, anthropic: { key: true, https: true, model: true } };
const WEAK = new Set(['password', 'password12345', 'password123', 'admin123', 'changeme', 'change_me', 'change-me', 'letmein', 'qwerty123', 'skillbridge', '12345678', '1234567890']);
const isWeak = (p) => !p || p.length < 10 || WEAK.has(p.toLowerCase()) || /^change.?me/i.test(p);

export function checkConfig(e) {
  const out = []; const add = (level, name, message) => out.push({ level, name, message });
  const prod = e.NODE_ENV === 'production'; const has = (k) => typeof e[k] === 'string' && e[k].trim() !== '';

  // database
  if (!has('DATABASE_URL')) add('error', 'DATABASE_URL', 'is not set.');
  else if (!dbIdentity(e.DATABASE_URL)) add('error', 'DATABASE_URL', 'is not a valid postgresql:// URL.');
  else add('ok', 'DATABASE_URL', `points at ${describeDb(e.DATABASE_URL)}.`);
  for (const k of ['TEST_DATABASE_URL', 'SHADOW_DATABASE_URL']) {
    if (!has(k)) { add('info', k, k === 'TEST_DATABASE_URL' ? 'is not set: the real PostgreSQL integration tests will be skipped.' : 'is not set: the migration-vs-schema comparison will be skipped.'); continue; }
    if (!dbIdentity(e[k])) add('error', k, 'is not a valid postgresql:// URL.');
    else if (sameDatabase(e[k], e.DATABASE_URL)) add('error', k, 'points at the SAME database as DATABASE_URL. Tools that use it create or wipe data. Use a separate empty database.');
    else add('ok', k, `points at ${describeDb(e[k])} (a different database from DATABASE_URL).`);
  }
  if (has('TEST_DATABASE_URL') && has('SHADOW_DATABASE_URL') && sameDatabase(e.TEST_DATABASE_URL, e.SHADOW_DATABASE_URL)) add('error', 'SHADOW_DATABASE_URL', 'is the same database as TEST_DATABASE_URL. Use two separate empty databases.');
  if (has('TEST_DATABASE_URL') && dbIdentity(e.TEST_DATABASE_URL) && !/test/i.test(dbIdentity(e.TEST_DATABASE_URL).name)) add('error', 'TEST_DATABASE_URL', 'database name must contain "test" (a safety rule of the test runner).');

  // server and origin
  if (has('PORT') && !(Number(e.PORT) >= 1 && Number(e.PORT) <= 65535)) add('error', 'PORT', 'must be a number from 1 to 65535.');
  if (has('NODE_ENV') && !['development', 'test', 'production'].includes(e.NODE_ENV)) add('error', 'NODE_ENV', 'must be development, test or production.');
  try { const u = new URL(e.CLIENT_ORIGIN || 'http://localhost:5173'); if (prod && u.protocol !== 'https:') add('error', 'CLIENT_ORIGIN', 'must be an https:// address in production (secure cookies and the origin check depend on it).'); if (prod && u.pathname !== '/' ) add('warn', 'CLIENT_ORIGIN', 'should be just the site address without a path.'); }
  catch { add('error', 'CLIENT_ORIGIN', 'is not a valid URL.'); }
  if (prod && !(Number(e.TRUST_PROXY) > 0)) add('warn', 'TRUST_PROXY', 'is 0 in production. Behind a reverse proxy set it to 1, otherwise rate limits see the proxy address for everyone.');
  if (e.SESSION_TTL_DAYS && !(Number(e.SESSION_TTL_DAYS) >= 1 && Number(e.SESSION_TTL_DAYS) <= 90)) add('error', 'SESSION_TTL_DAYS', 'must be 1 to 90.');

  // seeded accounts
  for (const k of ['SEED_ADMIN_PASSWORD', 'SEED_DEMO_PASSWORD']) { if (!has(k)) add('warn', k, 'is not set: the seed cannot create that account.'); else if (isWeak(e[k])) add(prod ? 'error' : 'warn', k, 'is short or a well-known password. Use at least 10 characters that are not a common word.'); }
  if (prod && has('SEED_DEMO_PASSWORD')) add('warn', 'SEED_DEMO_PASSWORD', 'creates demo accounts with a shared password. Do not run the demo seed on a public production site.');
  if (!has('SEED_ADMIN_EMAIL')) add('warn', 'SEED_ADMIN_EMAIL', 'is not set: there will be no administrator account.');

  // email
  const driver = e.MAIL_DRIVER || 'none';
  if (!['none', 'console', 'webhook', 'smtp'].includes(driver)) add('error', 'MAIL_DRIVER', 'must be none, console, webhook or smtp.');
  else if (driver === 'none') add('info', 'MAIL_DRIVER', 'is none: no email is sent (admins issue password-reset links; email verification is not enforced).');
  else if (driver === 'console') add(prod ? 'warn' : 'info', 'MAIL_DRIVER', prod ? 'is console, which is ignored in production, so no email will be sent.' : 'is console: emails are printed to the backend window only.');
  else if (driver === 'webhook') { if (!has('MAIL_WEBHOOK_URL')) add('error', 'MAIL_WEBHOOK_URL', 'is required for MAIL_DRIVER=webhook.'); else if (prod && !/^https:\/\//i.test(e.MAIL_WEBHOOK_URL)) add('error', 'MAIL_WEBHOOK_URL', 'must be https in production.'); else add('ok', 'MAIL_WEBHOOK_URL', 'is set.'); }
  else {
    if (!has('SMTP_HOST')) add('error', 'SMTP_HOST', 'is required for MAIL_DRIVER=smtp.');
    const sec = e.SMTP_SECURITY || 'starttls';
    if (!['implicit', 'starttls', 'none'].includes(sec)) add('error', 'SMTP_SECURITY', 'must be implicit, starttls or none.');
    if (sec === 'none' && prod) add('error', 'SMTP_SECURITY', 'none is refused in production (credentials would travel unencrypted).');
    if (has('SMTP_USER') !== has('SMTP_PASS')) add('error', has('SMTP_USER') ? 'SMTP_PASS' : 'SMTP_USER', 'is missing: set both SMTP_USER and SMTP_PASS, or neither.');
    if (has('SMTP_PORT') && !(Number(e.SMTP_PORT) >= 1 && Number(e.SMTP_PORT) <= 65535)) add('error', 'SMTP_PORT', 'must be 1 to 65535.');
    if (!has('MAIL_FROM')) add('warn', 'MAIL_FROM', 'is not set: a default sender is used and many providers reject it.');
    if (has('SMTP_HOST') && ['implicit', 'starttls'].includes(sec) && has('SMTP_PORT') && ((sec === 'implicit' && e.SMTP_PORT === '587') || (sec === 'starttls' && e.SMTP_PORT === '465'))) add('warn', 'SMTP_PORT', `${e.SMTP_PORT} does not usually match SMTP_SECURITY=${sec} (465 is implicit TLS, 587 is STARTTLS).`);
    if (has('SMTP_HOST') && !out.some((o) => o.level === 'error' && /SMTP/.test(o.name))) add('ok', 'SMTP', 'settings are complete. Run npm run mail:probe -- you@example.com to confirm delivery.');
  }

  // AI
  const prov = e.AI_PROVIDER || 'none';
  if (!(prov in AI_PROVIDERS)) add('error', 'AI_PROVIDER', `"${prov}" is not supported. Use one of: ${Object.keys(AI_PROVIDERS).join(', ')}.`);
  else if (prov === 'none') add('info', 'AI_PROVIDER', 'is none: the built-in rule-based career guide answers (no external service).');
  else {
    const r = AI_PROVIDERS[prov]; let bad = false;
    if (r.model && !has('AI_MODEL')) { add('error', 'AI_MODEL', `is required for AI_PROVIDER=${prov}.`); bad = true; }
    if (r.key && !has('AI_API_KEY')) { add('error', 'AI_API_KEY', `is required for AI_PROVIDER=${prov}.`); bad = true; }
    if (r.base && !has('AI_BASE_URL')) { add('error', 'AI_BASE_URL', `is required for AI_PROVIDER=${prov}.`); bad = true; }
    if (has('AI_BASE_URL')) { try { const u = new URL(e.AI_BASE_URL); const local = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(u.hostname); if (u.protocol !== 'https:' && !(prov === 'ollama' && local)) { add('error', 'AI_BASE_URL', 'must be https (plain http is accepted only for a local Ollama).'); bad = true; } } catch { add('error', 'AI_BASE_URL', 'is not a valid URL.'); bad = true; } }
    if (!bad) add('ok', 'AI_PROVIDER', `${prov} is configured. Run npm run ai:probe to confirm it answers.`);
  }
  return out;
}

export function readEnvFile(file) {
  const env = {}; if (!fs.existsSync(file)) return null;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/); if (m) env[m[1]] = m[2].replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1'); }
  return env;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); const file = path.join(root, 'backend', '.env');
  const fromFile = readEnvFile(file);
  if (!fromFile) { console.log(`FAIL  backend/.env was not found. Copy .env.example to backend\\.env (or copy your existing one) and run this again.`); process.exit(1); }
  const env = { ...fromFile }; for (const k of Object.keys(fromFile)) if (process.env[k] !== undefined) env[k] = process.env[k];
  const res = checkConfig(env); const tag = { ok: 'ok   ', info: 'info ', warn: 'WARN ', error: 'FAIL ' };
  for (const r of res) console.log(`${tag[r.level]} ${r.name}: ${r.message}`);
  const errs = res.filter((r) => r.level === 'error').length, warns = res.filter((r) => r.level === 'warn').length;
  console.log(`\nConfiguration check: ${errs} problem(s), ${warns} warning(s). Values are never printed.`);
  process.exit(errs ? 1 : 0);
}
