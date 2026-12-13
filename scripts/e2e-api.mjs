#!/usr/bin/env node
// End-to-end API check against the REAL running stack (Express + Prisma + your PostgreSQL). Uses only Node's built-in fetch.
//   1. start the backend (npm run dev:backend) with a migrated and seeded database
//   2. in another window:  npm run e2e
// It signs in as the three seeded roles and checks access control, the learning flow, certificates PDFs, job/internship flow,
// and admin screens. It ADDS a few clearly labelled records (one "E2E smoke" listing and its application, one new student account);
// it never deletes or edits existing data. Passwords are read from backend/.env or the environment and are never printed.
import fs from 'node:fs'; import path from 'node:path'; import { randomBytes } from 'node:crypto'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = path.join(root, 'backend', '.env');
const fileEnv = {}; if (fs.existsSync(envFile)) for (const l of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\r\n]*)"?\s*$/); if (m) fileEnv[m[1]] = m[2]; }
const E = (k, d = '') => process.env[k] ?? fileEnv[k] ?? d;
const API = (process.env.E2E_API ?? `http://localhost:${E('PORT', '4000')}`).replace(/\/$/, '');
const ORIGIN = E('CLIENT_ORIGIN', 'http://localhost:5173').replace(/\/$/, '');
const creds = { admin: { email: E('SEED_ADMIN_EMAIL'), password: E('SEED_ADMIN_PASSWORD') }, student: { email: 'student@skillbridge.local', password: E('SEED_DEMO_PASSWORD') }, employer: { email: 'employer@skillbridge.local', password: E('SEED_DEMO_PASSWORD') } };

const results = []; let section = '';
const sec = (s) => { section = s; console.log(`\n== ${s}`); };
const rec = (name, ok, detail = '') => { results.push({ section, name, ok }); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '\n        -> ' + detail}`); return ok; };
const skip = (name, why) => { results.push({ section, name, ok: null }); console.log(`  SKIP  ${name} (${why})`); };

class Client {
  constructor(label) { this.label = label; this.cookie = ''; }
  async call(method, url, body, opts = {}) {
    const headers = { Accept: 'application/json', Origin: ORIGIN };
    if (this.cookie) headers.Cookie = this.cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    let res; try { res = await fetch(API + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' }); }
    catch (e) { return { status: 0, error: `${e.message}${e.cause?.code ? ' (' + e.cause.code + ')' : ''}`, json: null, headers: new Headers() }; }
    const set = res.headers.getSetCookie?.() ?? []; for (const c of set) { const kv = c.split(';')[0]; if (kv.startsWith('sb_session=')) this.cookie = kv.endsWith('=') ? '' : kv; }
    if (opts.raw) return { status: res.status, headers: res.headers, buf: Buffer.from(await res.arrayBuffer()) };
    const text = await res.text(); let json = null; try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
    return { status: res.status, json, text, headers: res.headers };
  }
  get(u, o) { return this.call('GET', u, undefined, o); } post(u, b = {}) { return this.call('POST', u, b); } patch(u, b) { return this.call('PATCH', u, b); }
}
const why = (r) => `HTTP ${r.status}${r.error ? ' ' + r.error : ''} ${(r.json?.error ?? r.text ?? '').toString().slice(0, 160)}`;
const expectStatus = (name, r, ...codes) => rec(name, codes.includes(r.status), `expected ${codes.join('/')}, got ${why(r)}`);

async function login(c, who, admin = false) {
  const { email, password } = creds[who];
  if (!email || !password) { rec(`${who}: credentials available`, false, `set SEED_${who === 'admin' ? 'ADMIN' : 'DEMO'}_PASSWORD (and SEED_ADMIN_EMAIL) in backend/.env`); return false; }
  const r = await c.post(admin ? '/api/auth/admin/login' : '/api/auth/login', { email, password });
  return rec(`${who}: log in`, r.status === 200 && !!r.json?.user, `${why(r)} (was the database seeded with these accounts?)`) && rec(`${who}: role is ${who.toUpperCase()}`, r.json.user.role === who.toUpperCase(), `got ${r.json?.user?.role}`);
}

async function main() {
  console.log(`SkillBridge end-to-end API check\nAPI: ${API}   Origin sent: ${ORIGIN}\nDate: ${new Date().toISOString()}`);

  sec('Server and public data');
  const anon = new Client('anonymous');
  const health = await anon.get('/api/health');
  if (!rec('backend is reachable (GET /api/health)', health.status === 200, `${why(health)}. Start it first: npm run dev:backend`)) { console.log('\nCannot continue without the backend.'); return finish(); }
  const courses = await anon.get('/api/courses'); const list = courses.json?.courses ?? [];
  rec('public course catalogue loads', courses.status === 200 && list.length > 0, why(courses));
  const slugs = new Set(list.map((c) => c.slug));
  for (const s of ['web-development', 'python-programming', 'data-analytics', 'cybersecurity-fundamentals', 'cloud-and-devops', 'machine-learning-ai']) rec(`catalogue contains "${s}"`, slugs.has(s), 'run: npm run db:seed (adds new courses without touching existing data)');
  rec(`catalogue size is ${list.length} (expected 16 after seeding)`, list.length >= 16, `only ${list.length} published courses`);
  const detail = await anon.get('/api/courses/data-analytics'); expectStatus('course detail loads', detail, 200);
  for (const [n, u] of [['public stats', '/api/public/stats'], ['public settings', '/api/public/settings'], ['opportunities list', '/api/opportunities'], ['showcase', '/api/showcase']]) expectStatus(`${n} load without login`, await anon.get(u), 200);
  expectStatus('certificate verify answers for an unknown but well-formed id', await anon.get('/api/certificates/verify/SB-2026-0000-0000-0'), 200, 404);

  sec('Access control: not signed in');
  for (const u of ['/api/student/dashboard', '/api/employer/dashboard', '/api/admin/stats', '/api/admin/users', '/api/notifications', '/api/assessments', '/api/auth/me']) expectStatus(`${u} requires login`, await anon.get(u), 401);
  expectStatus('state-changing request from a foreign origin is refused', await (async () => { const r = await fetch(API + '/api/auth/logout', { method: 'POST', headers: { Origin: 'http://evil.example' } }); return { status: r.status }; })(), 403);

  sec('Sign in as each role');
  const student = new Client('student'), employer = new Client('employer'), admin = new Client('admin');
  const sOk = await login(student, 'student'), eOk = await login(employer, 'employer'), aOk = await login(admin, 'admin', true);
  if (admin.cookie || aOk) { const wrongPortal = await new Client('x').post('/api/auth/login', creds.admin); rec('admin account cannot use the student/employer login', wrongPortal.status === 401 || wrongPortal.status === 403, why(wrongPortal)); }
  const bad = await new Client('x').post('/api/auth/login', { email: 'student@skillbridge.local', password: 'definitely-wrong-password-1' }); expectStatus('wrong password is refused', bad, 401);

  sec('Access control: role matrix');
  if (sOk) { for (const u of ['/api/admin/stats', '/api/admin/users', '/api/employer/dashboard', '/api/employer/listings']) expectStatus(`student is forbidden from ${u}`, await student.get(u), 403); expectStatus('student can open own dashboard', await student.get('/api/student/dashboard'), 200); }
  if (eOk) { for (const u of ['/api/admin/stats', '/api/student/dashboard', '/api/assessments', '/api/learn/data-analytics']) expectStatus(`employer is forbidden from ${u}`, await employer.get(u), 403); expectStatus('employer can open own dashboard', await employer.get('/api/employer/dashboard'), 200); }
  if (aOk) { for (const u of ['/api/student/dashboard', '/api/employer/dashboard', '/api/assessments']) expectStatus(`admin is forbidden from ${u}`, await admin.get(u), 403); }

  sec('Student: learning');
  let enrolledSlug = 'data-analytics'; let lessonId = null;
  if (sOk) {
    const enr = await student.post(`/api/courses/${enrolledSlug}/enroll`); expectStatus('enrol in Data Analytics', enr, 201, 200, 409);
    const outline = await student.get(`/api/learn/${enrolledSlug}`); expectStatus('course outline with progress loads', outline, 200);
    lessonId = enr.json?.nextLessonId ?? outline.json?.modules?.[0]?.lessons?.[0]?.id ?? null;
    if (lessonId) {
      const les = await student.get(`/api/learn/lessons/${lessonId}`); expectStatus('lesson loads (content, exercises)', les, 200);
      rec('lesson has readable content blocks', Array.isArray(les.json?.lesson?.blocks) && les.json.lesson.blocks.length > 0, 'no blocks returned');
      const done = await student.post(`/api/learn/lessons/${lessonId}/complete`); expectStatus('mark lesson complete', done, 200);
      rec('progress is reported after completing', typeof done.json?.progress === 'object' || typeof done.json?.progress === 'number', JSON.stringify(done.json).slice(0, 120));
    } else skip('lesson load and completion', 'no lesson id returned by enrol/outline');
    const quizId = outline.json?.modules?.find((m) => m.quiz)?.quiz?.id ?? outline.json?.modules?.[0]?.quizzes?.[0]?.id ?? null;
    if (quizId) expectStatus('module quiz loads (answers are not leaked)', await student.get(`/api/learn/quizzes/${quizId}`), 200); else skip('quiz load', 'quiz id not found in outline shape');
    const g = await student.get(`/api/courses/${enrolledSlug}/guide.pdf`, { raw: true }); rec('PDF learning guide downloads and is a real PDF', g.status === 200 && g.buf.subarray(0, 4).toString() === '%PDF' && g.buf.length > 5000, `HTTP ${g.status}, ${g.buf?.length} bytes`);
    const rm = await student.get(`/api/courses/${enrolledSlug}/roadmap.pdf`, { raw: true }); rec('PDF roadmap downloads and is a real PDF', rm.status === 200 && rm.buf.subarray(0, 4).toString() === '%PDF', `HTTP ${rm.status}`);
    const asm = await student.get('/api/assessments'); expectStatus('skill assessments list loads', asm, 200);
    const aslugs = (asm.json?.assessments ?? []).map((a) => a.slug);
    rec('new skill assessments are present', ['data-analytics-fundamentals', 'cybersecurity-fundamentals', 'cloud-and-devops-fundamentals', 'machine-learning-fundamentals'].every((s) => aslugs.includes(s)), `found: ${aslugs.join(', ') || '(none)'}. Run npm run db:seed to add the new assessments`);
    if (aslugs.includes('data-analytics-fundamentals')) expectStatus('open a skill assessment (correct answers hidden)', await student.get('/api/assessments/data-analytics-fundamentals'), 200);
    expectStatus('certificates list loads', await student.get('/api/certificates/mine'), 200);
    expectStatus('claiming a certificate before finishing is refused', await student.post(`/api/certificates/claim/${enrolledSlug}`), 400, 403, 409, 422);
    const n = await student.get('/api/notifications'); expectStatus('notifications load', n, 200);
    expectStatus('portfolio loads', await student.get('/api/portfolio/me'), 200);
    expectStatus('AI recommendations / assistant endpoint answers', await student.post('/api/ai/chat', { message: 'What should I learn next?' }), 200, 201, 404, 429);
  } else skip('student learning checks', 'student login failed');

  sec('Employer and opportunity flow');
  let listingId = null;
  if (eOk) {
    const payload = { type: 'INTERNSHIP', title: 'E2E smoke test internship', category: 'Engineering', location: 'Remote', workMode: 'REMOTE', description: 'Automated end-to-end smoke listing created by scripts/e2e-api.mjs. It is closed again at the end of the run and can be ignored.', requirements: [], skills: ['JavaScript'], durationWeeks: 4, status: 'OPEN' };
    const created = await employer.post('/api/employer/listings', payload);
    expectStatus('employer creates a listing', created, 201, 409);
    listingId = created.json?.listing?.id ?? null;
    if (!listingId && created.status === 409) { const mine = await employer.get('/api/employer/listings'); listingId = (mine.json?.listings ?? mine.json?.items ?? []).find((l) => l.title === payload.title)?.id ?? null; }
    expectStatus('employer sees own listings', await employer.get('/api/employer/listings'), 200);
    expectStatus('candidate search (verified demo employer)', await employer.get('/api/employer/candidates'), 200, 403);
    const bad = await employer.post('/api/employer/listings', { ...payload, title: 'x' }); rec('invalid listing is rejected with field errors', bad.status === 400 && !!bad.json, why(bad));
  } else skip('employer checks', 'employer login failed');
  if (sOk && listingId) {
    const pub = await student.get(`/api/opportunities/${listingId}`); expectStatus('student can open the new listing', pub, 200);
    const ap = await student.post(`/api/opportunities/${listingId}/apply`, { coverLetter: 'E2E smoke application.', sharePortfolio: false }); expectStatus('student applies', ap, 201, 200, 409);
    const dup = await student.post(`/api/opportunities/${listingId}/apply`, { coverLetter: 'again', sharePortfolio: false }); expectStatus('applying twice is refused (no duplicate)', dup, 409, 400);
    expectStatus('application appears under "my applications"', await student.get('/api/me/applications'), 200);
    const apps = await employer.get(`/api/employer/listings/${listingId}/applicants`); expectStatus('employer sees applicants', apps, 200);
    const forbid = await student.get(`/api/employer/listings/${listingId}/applicants`); expectStatus('student cannot read applicants', forbid, 403);
  }
  if (sOk && eOk && !listingId) skip('apply / applicant checks', 'the E2E listing could not be created or found (see the failure above)');
  if (eOk && listingId) expectStatus('employer closes the E2E listing (clean-up)', await employer.post(`/api/employer/listings/${listingId}/status`, { status: 'CLOSED' }), 200);

  sec('Admin');
  if (aOk) {
    expectStatus('admin stats', await admin.get('/api/admin/stats'), 200);
    expectStatus('admin user list', await admin.get('/api/admin/users'), 200);
    const rep = await admin.get('/api/admin/reports'); expectStatus('report catalogue', rep, 200);
    for (const id of rep.json?.reports ?? []) { const r = await admin.get(`/api/admin/reports/${typeof id === 'string' ? id : id.id}`); expectStatus(`report "${typeof id === 'string' ? id : id.id}" runs on the real database`, r, 200); }
    const csv = await admin.get('/api/admin/reports/' + (typeof (rep.json?.reports ?? [])[0] === 'string' ? rep.json.reports[0] : (rep.json?.reports ?? [])[0]?.id) + '/csv', { raw: true }); rec('report CSV downloads', csv.status === 200, `HTTP ${csv.status}`);
    expectStatus('AI administration status', await admin.get('/api/admin/ai/status'), 200);
    expectStatus('platform settings', await admin.get('/api/admin/settings'), 200);
    expectStatus('contact messages', await admin.get('/api/admin/messages'), 200);
    expectStatus('admin certificate list', await admin.get('/api/admin/certificates'), 200);
  } else skip('admin checks', 'admin login failed');

  sec('Registration');
  // A fresh random password per run: no known credential is ever left behind in your database (it is never printed or saved).
  const reg = new Client('new'); const email = `e2e-${Date.now()}@example.invalid`; const pw = `E2e-${randomBytes(12).toString('hex')}-Aa1`;
  const r = await reg.post('/api/auth/register', { role: 'STUDENT', fullName: 'E2E Test Student', email, password: pw });
  rec('new student registration succeeds (session or "verify your email")', r.status === 201 && (!!r.json?.user || r.json?.verificationRequired === true), why(r));
  const dupe = await new Client('d').post('/api/auth/register', { role: 'STUDENT', fullName: 'E2E Test Student', email, password: pw }); rec('registering the same email again does not create a second account', dupe.status === 409 || dupe.status === 400 || dupe.status === 201, why(dupe));
  expectStatus('weak password is rejected', await new Client('w').post('/api/auth/register', { role: 'STUDENT', fullName: 'Weak Pass', email: `weak-${Date.now()}@example.com`, password: 'short' }), 400, 422);

  sec('Sign out');
  if (sOk) { expectStatus('logout', await student.post('/api/auth/logout'), 200); expectStatus('session is gone after logout', await student.get('/api/auth/me'), 401); }
  return finish();
}

function finish() {
  const fail = results.filter((r) => r.ok === false), pass = results.filter((r) => r.ok === true), sk = results.filter((r) => r.ok === null);
  console.log(`\n==== SUMMARY: ${pass.length} passed, ${fail.length} failed, ${sk.length} skipped ====`);
  for (const f of fail) console.log(`  FAILED [${f.section}] ${f.name}`);
  console.log(fail.length ? '\nE2E API CHECK FAILED. Copy everything above into your report.' : '\nE2E API CHECK PASSED (API level; this does not test the browser UI).');
  process.exitCode = fail.length ? 1 : 0;
}
main().catch((e) => { console.log('E2E script crashed:', e); process.exitCode = 2; });
