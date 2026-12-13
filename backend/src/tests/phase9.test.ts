import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toCsv, csvCell } from '../lib/csv';
import { createMailer } from '../lib/mailer';
import { adminChangeRole, adminCreateUser, adminIssueResetLink, checkResetToken, requestPasswordReset, resetPassword } from '../services/adminUserService';
import { defaultConfig, login, register, resolveSession } from '../services/authService';
import { adminCreateUserSchema, contactSchema, resetPasswordSchema } from '../lib/validation';
import { ROLE_MATRIX, SETTING_DEFAULTS, assertRegistrationOpen, getSettings, settingsInputSchema, updateSettings } from '../services/settingsService';
import { setContactStatus, submitContact } from '../services/contactService';
import { createPublicStats } from '../services/publicStatsService';
import { REPORT_IDS, buildApplicationsReport, buildAssessmentsReport, buildCoursesReport, buildOpportunitiesReport, buildReport, buildUsersReport, weekStart } from '../services/reportService';
import { hashToken } from '../lib/crypto';
import { MemoryAdminRepo, MemoryContactRepo, MemorySettingsRepo } from './phase9Memory';

const cfg = defaultConfig();
const run = (job: () => Promise<void>) => job(); // deterministic stand-in for the background runner
const NOW = new Date('2026-11-25T10:00:00Z'); // a Wednesday
async function world() {
  const repo = new MemoryAdminRepo();
  const admin = (await register(repo, cfg, { role: 'STUDENT', email: 'seed@x.test', password: 'Password123', fullName: 'Seed' })).user;
  repo.users.get(admin.id)!.role = 'ADMIN';
  return { repo, actor: { ...admin, role: 'ADMIN' as const } };
}

// ───────── CSV ─────────
test('csv: quoting, BOM, CRLF, and formula-injection protection', () => {
  assert.equal(csvCell('plain'), 'plain');
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('line\nbreak'), '"line\nbreak"');
  for (const bad of ['=SUM(A1)', '+1+1', '-2+3', '@cmd', '\tx']) assert.ok(csvCell(bad).startsWith("'") || csvCell(bad).startsWith('"\''), bad);
  assert.equal(csvCell(-5), '-5', 'real negative numbers are not text');
  assert.equal(csvCell(null), ''); assert.equal(csvCell(new Date('2026-01-02T03:04:05Z')), '2026-01-02T03:04:05.000Z');
  const out = toCsv([{ key: 'n', label: 'Name' }, { key: 'v', label: 'Value' }], [{ n: 'محمد علي', v: 3 }, { n: '=HYPERLINK("x")', v: 0 }]);
  assert.ok(out.startsWith('\uFEFFName,Value\r\n')); assert.ok(out.includes('محمد علي,3\r\n')); assert.ok(out.includes(`"'=HYPERLINK(""x"")"`)); assert.ok(out.endsWith('\r\n'));
});

// ───────── mailer ─────────
test('mailer: none is honest, console is dev-only, webhook posts JSON and rejects bad config', async () => {
  const none = createMailer({ driver: 'none' }); assert.equal(none.configured, false); await assert.rejects(none.send({ to: 'a@x.test', subject: 's', text: 't' }));
  assert.equal(createMailer({ driver: 'console', production: true }).configured, false, 'console never honoured in production');
  const logs: string[] = []; const con = createMailer({ driver: 'console' }, fetch, (s) => logs.push(s)); await con.send({ to: 'a@x.test', subject: 'S', text: 'T' }); assert.match(logs[0], /to=a@x.test/);
  const calls: { url: string; body: any }[] = [];
  const ok = (async (url: string, init: any) => { calls.push({ url, body: JSON.parse(init.body) }); return { ok: true, status: 200 }; }) as unknown as typeof fetch;
  const hook = createMailer({ driver: 'webhook', webhookUrl: 'https://mail.example/send', from: 'SB <hi@sb.test>' }, ok);
  assert.equal(hook.configured, true); await hook.send({ to: 'a@x.test', subject: 'S', text: 'T' });
  assert.deepEqual(calls[0].body, { from: 'SB <hi@sb.test>', to: 'a@x.test', subject: 'S', text: 'T' });
  assert.equal(createMailer({ driver: 'webhook', webhookUrl: 'http://mail.example/send', production: true }, ok).configured, false, 'http refused in production');
  assert.equal(createMailer({ driver: 'webhook', webhookUrl: 'not a url' }, ok).configured, false);
  assert.equal(createMailer({ driver: 'webhook' }, ok).configured, false);
  const bad = (async () => ({ ok: false, status: 502 })) as unknown as typeof fetch;
  await assert.rejects(createMailer({ driver: 'webhook', webhookUrl: 'https://m.example' }, bad).send({ to: 'a@x.test', subject: 's', text: 't' }), /502/);
});

// ───────── admin creates users ─────────
test('admin create: student gets a one-time setup link, sets own password, then logs in', async () => {
  const { repo, actor } = await world();
  const r = await adminCreateUser(repo, actor, { role: 'STUDENT', email: 'new@x.test', fullName: 'New Student' }, { now: NOW });
  assert.equal(r.user.role, 'STUDENT'); assert.ok(r.setupToken.length >= 40);
  assert.equal(repo.hasRawToken(r.setupToken), false, 'the raw token is never stored');
  assert.ok(repo.tokens.some((t) => t.tokenHash === hashToken(r.setupToken)));
  assert.equal(r.expiresAt.getTime() - NOW.getTime(), 72 * 3_600_000);
  await assert.rejects(login(repo, cfg, { email: 'new@x.test', password: 'anything12345' }, ['STUDENT']), /Invalid email or password/, 'no password exists until the link is used');
  assert.equal(await checkResetToken(repo, r.setupToken, { now: NOW }), true);
  await resetPassword(repo, r.setupToken, 'MyOwnPassw0rd', { now: NOW });
  const session = await login(repo, cfg, { email: 'new@x.test', password: 'MyOwnPassw0rd' }, ['STUDENT']);
  assert.equal(session.user.email, 'new@x.test');
  await assert.rejects(resetPassword(repo, r.setupToken, 'AnotherPassw0rd', { now: NOW }), /invalid or has expired/, 'link works only once');
  assert.equal(await checkResetToken(repo, r.setupToken, { now: NOW }), false);
  assert.ok(repo.auditLog.some((e) => e.action === 'user.create' && e.actorId === actor.id));
});

test('admin create: employer needs a company, duplicates are rejected, admins can be created', async () => {
  const { repo, actor } = await world();
  assert.equal(adminCreateUserSchema.safeParse({ role: 'EMPLOYER', email: 'e@x.test', fullName: 'Eve' }).success, false);
  const e = await adminCreateUser(repo, actor, adminCreateUserSchema.parse({ role: 'EMPLOYER', email: 'E@X.test', fullName: 'Eve Employer', companyName: 'Acme' }));
  assert.equal(e.user.email, 'e@x.test'); assert.ok(repo.profiles.some((p) => p.userId === e.user.id && p.companyName === 'Acme'));
  await assert.rejects(adminCreateUser(repo, actor, { role: 'STUDENT', email: 'e@x.test', fullName: 'Dup' }), (err: any) => err.status === 409 && !!err.fields?.email);
  assert.equal((await adminCreateUser(repo, actor, { role: 'ADMIN', email: 'boss@x.test', fullName: 'Boss' })).user.role, 'ADMIN');
});

test('password links expire, and an unknown or garbage token is rejected the same way', async () => {
  const { repo, actor } = await world();
  const r = await adminCreateUser(repo, actor, { role: 'STUDENT', email: 's@x.test', fullName: 'Sam Student' }, { now: NOW });
  const later = new Date(NOW.getTime() + 73 * 3_600_000);
  await assert.rejects(resetPassword(repo, r.setupToken, 'Passw0rdPassw0rd', { now: later }), (e: any) => e.status === 400);
  await assert.rejects(resetPassword(repo, 'x'.repeat(43), 'Passw0rdPassw0rd', { now: NOW }), (e: any) => e.status === 400 && /invalid or has expired/.test(e.message));
  assert.equal(await checkResetToken(repo, r.setupToken, { now: later }), false);
  assert.equal(resetPasswordSchema.safeParse({ token: r.setupToken, password: 'short' }).success, false, 'new password follows the normal password rules');
});

// ───────── role changes ─────────
test('role change: rules, session revocation and audit', async () => {
  const { repo, actor } = await world();
  const s = (await register(repo, cfg, { role: 'STUDENT', email: 's@x.test', password: 'Password123', fullName: 'Sam Student' }));
  await assert.rejects(adminChangeRole(repo, actor, actor.id, 'STUDENT'), /own role/);
  await assert.rejects(adminChangeRole(repo, actor, 'nope', 'ADMIN'), (e: any) => e.status === 404);
  await assert.rejects(adminChangeRole(repo, actor, s.user.id, 'STUDENT'), (e: any) => e.status === 409);
  await assert.rejects(adminChangeRole(repo, actor, s.user.id, 'EMPLOYER'), /Switching between student and employer/);
  assert.equal(await resolveSession(repo, cfg, s.token) !== null, true);
  await adminChangeRole(repo, actor, s.user.id, 'ADMIN');
  assert.equal(repo.users.get(s.user.id)!.role, 'ADMIN');
  assert.equal(await resolveSession(repo, cfg, s.token), null, 'old sessions end so the new role applies on next sign-in');
  assert.ok(repo.auditLog.some((e) => e.action === 'user.role' && e.detail === 'STUDENT -> ADMIN'));
  // demotion works while another admin remains
  await adminChangeRole(repo, actor, s.user.id, 'STUDENT'); assert.equal(repo.users.get(s.user.id)!.role, 'STUDENT');
});

test('role change: the last active administrator can never be demoted', async () => {
  const repo = new MemoryAdminRepo();
  const only = (await register(repo, cfg, { role: 'STUDENT', email: 'only@x.test', password: 'Password123', fullName: 'Only Admin' })).user;
  repo.users.get(only.id)!.role = 'ADMIN';
  const outsider = { id: 'ghost', email: 'g@x.test', fullName: 'Ghost', role: 'ADMIN' as const }; // an actor who is not an active admin row (e.g. just suspended)
  await assert.rejects(adminChangeRole(repo, outsider, only.id, 'STUDENT'), /at least one active administrator/);
  assert.equal(repo.users.get(only.id)!.role, 'ADMIN');
});

// ───────── reset links and self-service ─────────
test('admin reset link: new password works, old stops, sessions end, lockout clears, other links die', async () => {
  const { repo, actor } = await world();
  const s = await register(repo, cfg, { role: 'STUDENT', email: 'r@x.test', password: 'OldPassword123', fullName: 'Rae Student' });
  for (let i = 0; i < 5; i++) await login(repo, cfg, { email: 'r@x.test', password: 'wrong-wrong-1' }, ['STUDENT']).catch(() => 0);
  assert.ok(repo.users.get(s.user.id)!.lockedUntil, 'account is locked after 5 failures');
  const a = await adminIssueResetLink(repo, actor, s.user.id, { now: NOW }); const b = await adminIssueResetLink(repo, actor, s.user.id, { now: NOW });
  await resetPassword(repo, a.token, 'BrandNewPass99', { now: NOW });
  assert.equal(repo.users.get(s.user.id)!.lockedUntil, null);
  assert.equal(await resolveSession(repo, cfg, s.token), null, 'every old session is gone');
  await assert.rejects(login(repo, cfg, { email: 'r@x.test', password: 'OldPassword123' }, ['STUDENT']));
  assert.ok(await login(repo, cfg, { email: 'r@x.test', password: 'BrandNewPass99' }, ['STUDENT']));
  assert.equal(await checkResetToken(repo, b.token, { now: NOW }), false, 'the other open link was invalidated');
  await assert.rejects(adminIssueResetLink(repo, actor, 'missing'), (e: any) => e.status === 404);
});

test('forgot password: honest when email is off; identical answers when on; suspended and unknown get no mail', async () => {
  const { repo } = await world();
  await register(repo, cfg, { role: 'STUDENT', email: 'f@x.test', password: 'Password123', fullName: 'Fay Student' });
  const sus = await register(repo, cfg, { role: 'STUDENT', email: 'sus@x.test', password: 'Password123', fullName: 'Sus Student' }); repo.users.get(sus.user.id)!.status = 'SUSPENDED';
  const sent: { to: string; text: string }[] = [];
  const off = createMailer({ driver: 'none' });
  assert.deepEqual(await requestPasswordReset(repo, off, 'f@x.test', 'https://sb.test', { background: run }), { emailed: false }); assert.equal(repo.tokens.length, 0, 'no token is created when nothing can deliver it');
  const on = { driver: 'test', configured: true, async send(m: any) { sent.push(m); } };
  const a = await requestPasswordReset(repo, on, 'f@x.test', 'https://sb.test/', { now: NOW, background: run });
  const b = await requestPasswordReset(repo, on, 'nobody@x.test', 'https://sb.test', { now: NOW, background: run });
  const c = await requestPasswordReset(repo, on, 'sus@x.test', 'https://sb.test', { now: NOW, background: run });
  assert.deepEqual(a, b); assert.deepEqual(a, c);
  assert.equal(sent.length, 1); assert.equal(sent[0].to, 'f@x.test');
  const token = decodeURIComponent(/token=([^\s&]+)/.exec(sent[0].text)![1]);
  assert.match(sent[0].text, /^Hi Fay Student/); assert.ok(sent[0].text.includes('https://sb.test/reset-password?token='));
  assert.equal(repo.tokens[0].expiresAt.getTime() - NOW.getTime(), 3_600_000);
  await resetPassword(repo, token, 'ChosenBySelf123', { now: NOW });
  const failing = { driver: 'test', configured: true, async send() { throw new Error('smtp down'); } };
  const logs: string[] = [];
  assert.deepEqual(await requestPasswordReset(repo, failing, 'f@x.test', 'https://sb.test', { now: NOW, background: run }, (s) => logs.push(s)), { emailed: true }, 'a delivery failure is logged, never shown');
  assert.match(logs[0], /smtp down/);
});

// ───────── settings ─────────
test('settings: defaults, validation, audit only for real changes, registration gates', async () => {
  const repo = new MemorySettingsRepo();
  assert.deepEqual(await getSettings(repo), SETTING_DEFAULTS);
  assert.equal(settingsInputSchema.safeParse({ ...SETTING_DEFAULTS, announcement: 'x'.repeat(241) }).success, false);
  assert.equal(settingsInputSchema.parse({ ...SETTING_DEFAULTS, announcement: '  Hello  ' }).announcement, 'Hello');
  const r = await updateSettings(repo, 'admin1', { studentRegistration: false, employerRegistration: true, contactForm: true, requireEmailVerification: false, announcement: 'Maintenance Friday' });
  assert.deepEqual(r.changed, ['studentRegistration', 'announcement']); assert.equal(repo.log.length, 1);
  const s = await getSettings(repo); assert.equal(s.studentRegistration, false); assert.equal(s.announcement, 'Maintenance Friday');
  assert.throws(() => assertRegistrationOpen(s, 'STUDENT'), (e: any) => e.status === 403); assert.doesNotThrow(() => assertRegistrationOpen(s, 'EMPLOYER'));
  await updateSettings(repo, 'admin1', s); assert.equal(repo.log.length, 1, 'saving without changes writes no audit entry');
  repo.data['registration.students'] = 'garbage'; assert.equal((await getSettings(repo)).studentRegistration, true, 'corrupt values fall back to the default');
  assert.deepEqual(ROLE_MATRIX.map((m) => m.role), ['STUDENT', 'EMPLOYER', 'ADMIN']); for (const m of ROLE_MATRIX) assert.ok(m.can.length >= 3 && m.cannot.length >= 1);
});

// ───────── contact ─────────
test('contact: validation, storage, admin notification, honeypot, switch-off, status workflow', async () => {
  const ok = { name: 'Ayesha Khan', email: 'AYESHA@Example.com', subject: 'Question about certificates', message: 'Can I get a certificate in Urdu please?' };
  assert.equal(contactSchema.safeParse({ ...ok, message: 'short' }).success, false);
  assert.equal(contactSchema.safeParse({ ...ok, email: 'nope' }).success, false);
  assert.equal(contactSchema.safeParse({ ...ok, message: 'x'.repeat(2001) }).success, false);
  assert.equal(contactSchema.parse(ok).email, 'ayesha@example.com');
  const repo = new MemoryContactRepo();
  const r = await submitContact(repo, { contactForm: true }, contactSchema.parse(ok));
  assert.ok(r.ok && 'id' in r); assert.equal(repo.rows.length, 1); assert.equal(repo.notes.length, 2); assert.equal(repo.notes[0].link, '/admin#messages');
  await submitContact(repo, { contactForm: true }, contactSchema.parse({ ...ok, website: 'http://spam.test' }));
  assert.equal(repo.rows.length, 1, 'honeypot submissions are dropped silently');
  await assert.rejects(submitContact(repo, { contactForm: false }, contactSchema.parse(ok)), (e: any) => e.status === 503);
  assert.equal(await repo.countNew(), 1);
  await setContactStatus(repo, 'm1', 'HANDLED', 'a1'); assert.equal(await repo.countNew(), 0);
  await assert.rejects(setContactStatus(repo, 'zzz', 'READ', 'a1'), (e: any) => e.status === 404);
});

// ───────── public stats ─────────
test('public stats: counted from the repo, cached, refreshed after the TTL', async () => {
  let calls = 0, t = 1_000_000;
  const stats = createPublicStats({ async counts() { calls++; return { learners: calls * 10, courses: 12, lessons: 104, openOpportunities: 6, certificates: 0, assessments: 8 }; } }, 60_000, () => t);
  const a = await stats.get(); const b = await stats.get();
  assert.equal(calls, 1); assert.deepEqual(a, b); assert.equal(a.courses, 12); assert.equal(a.certificates, 0, 'zero is shown as zero, not hidden or inflated');
  t += 61_000; assert.equal((await stats.get()).learners, 20); assert.equal(calls, 2);
});

// ───────── reports ─────────
test('reports: weekly user buckets are Monday-based and complete', () => {
  assert.equal(weekStart(NOW).toISOString().slice(0, 10), '2026-11-23');
  assert.equal(weekStart(new Date('2026-11-29T23:59:59Z')).toISOString().slice(0, 10), '2026-11-23', 'Sunday belongs to the week that started Monday');
  const rows = [
    { createdAt: new Date('2026-11-23T00:00:00Z'), role: 'STUDENT' }, { createdAt: new Date('2026-11-25T09:00:00Z'), role: 'EMPLOYER' }, { createdAt: new Date('2026-11-22T23:59:59Z'), role: 'STUDENT' },
    { createdAt: new Date('2026-11-02T10:00:00Z'), role: 'ADMIN' }, { createdAt: new Date('2025-01-01T00:00:00Z'), role: 'STUDENT' },
  ];
  const r = buildUsersReport(rows, NOW, 4);
  assert.deepEqual(r.rows.map((x) => x.week), ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23']);
  assert.deepEqual(r.rows.map((x) => x.total), [1, 0, 1, 2]); assert.equal(r.rows[3].students, 1); assert.equal(r.rows[3].employers, 1);
  assert.equal(r.rows.reduce((a, x) => a + Number(x.total), 0), 4, 'rows outside the window are excluded');
});

test('reports: courses, opportunities, applications, assessments compute real rates', () => {
  const c = buildCoursesReport([{ title: 'B', category: 'x', status: 'PUBLISHED', lessons: 8, enrollments: 10, completed: 4, certificates: 3 }, { title: 'A', category: 'x', status: 'PUBLISHED', lessons: 8, enrollments: 0, completed: 0, certificates: 0 }, { title: 'C', category: 'y', status: 'DRAFT', lessons: 2, enrollments: 10, completed: 1, certificates: 0 }], NOW);
  assert.deepEqual(c.rows.map((r) => r.title), ['B', 'C', 'A']); assert.equal(c.rows[0].completionRate, 40); assert.equal(c.rows[2].completionRate, 0, 'no division by zero');
  const o = buildOpportunitiesReport([
    { type: 'JOB', category: 'Dev', status: 'OPEN', moderation: 'CLEAR', applications: 3 }, { type: 'JOB', category: 'Dev', status: 'CLOSED', moderation: 'CLEAR', applications: 1 },
    { type: 'JOB', category: 'Dev', status: 'OPEN', moderation: 'REMOVED', applications: 0 }, { type: 'INTERNSHIP', category: 'Design', status: 'DRAFT', moderation: 'CLEAR', applications: 0 }], NOW);
  assert.equal(o.rows.length, 2); const dev = o.rows.find((r) => r.category === 'Dev')!;
  assert.deepEqual([dev.type, dev.listings, dev.open, dev.closed, dev.removed, dev.applications, dev.perListing], ['Job', 3, 1, 1, 1, 4, 1.3]);
  const a = buildApplicationsReport([{ status: 'SUBMITTED', count: 3 }, { status: 'OFFERED', count: 1 }], NOW);
  assert.deepEqual(a.rows.map((r) => [r.status, r.count, r.share]), [['Submitted', 3, 75], ['Offered', 1, 25]]);
  assert.deepEqual(buildApplicationsReport([], NOW).rows, []);
  const q = buildAssessmentsReport([{ title: 'JS', status: 'PUBLISHED', attempts: 4, passed: 3, avgScore: 71.26 }, { title: 'New', status: 'DRAFT', attempts: 0, passed: 0, avgScore: null }], NOW);
  assert.deepEqual([q.rows[0].passRate, q.rows[0].avgScore, q.rows[1].passRate, q.rows[1].avgScore], [75, 71.3, 0, 0]);
});

test('reports: every report id builds from a repo, columns match rows, CSV round-trips, unknown id is 404', async () => {
  const repo = {
    async userCreatedDates() { return [{ createdAt: NOW, role: 'STUDENT' }]; },
    async courseRows() { return [{ title: 'Web, "Dev"', category: 'Dev', status: 'PUBLISHED', lessons: 16, enrollments: 2, completed: 1, certificates: 1 }]; },
    async opportunityRows() { return [{ type: 'JOB', category: 'Dev', status: 'OPEN', moderation: 'CLEAR', applications: 2 }]; },
    async applicationStatusCounts() { return [{ status: 'SUBMITTED', count: 2 }]; },
    async assessmentRows() { return [{ title: '=evil()', status: 'PUBLISHED', attempts: 2, passed: 1, avgScore: 80 }]; },
  };
  for (const id of REPORT_IDS) {
    const r = await buildReport(repo, id, NOW); assert.equal(r.id, id); assert.ok(r.rows.length > 0);
    for (const row of r.rows) for (const col of r.columns) assert.ok(col.key in row, `${id}.${col.key} missing`);
    const csv = toCsv(r.columns, r.rows).split('\r\n'); assert.equal(csv.length, r.rows.length + 2); assert.equal(csv[0], '\uFEFF' + r.columns.map((c) => c.label).join(','));
  }
  assert.ok(toCsv((await buildReport(repo, 'courses', NOW)).columns, (await buildReport(repo, 'courses', NOW)).rows).includes('"Web, ""Dev"""'));
  assert.ok(toCsv((await buildReport(repo, 'assessments', NOW)).columns, (await buildReport(repo, 'assessments', NOW)).rows).includes("'=evil()"));
  await assert.rejects(buildReport(repo, 'nope', NOW), (e: any) => e.status === 404);
});
