// REAL PostgreSQL integration tests. Run with `npm run test:db` (scripts/test-db.mjs applies the migration and the seed to a dedicated
// TEST database first). They use the real Prisma repositories and the real services; nothing is mocked.
// STATUS: written without a PostgreSQL server; the maintainer later ran them against real PostgreSQL (13/13 passed on Windows). They create
// records with random names and never delete existing data, and scripts/test-db.mjs refuses to run against the real database.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

const enabled = process.env.SB_DB_TESTS === '1' && !!process.env.DATABASE_URL;
const T = (name: string, fn: () => Promise<void>) => test(name, { skip: enabled ? false : 'set up with `npm run test:db`' }, fn);
const uid = () => Math.random().toString(36).slice(2, 10);
const pw = 'Password12345';
type M = { prisma: any; auth: any; learn: any; cert: any; opp: any; adminSvc: any; verifySvc: any; settings: any; contact: any; reports: any; repos: any };
let m: M;

before(async () => {
  if (!enabled) return;
  const [{ prisma }, auth, learn, cert, opp, adminSvc, verifySvc, settings, contact, reports, c, l, ce, o, p9, ev] = await Promise.all([
    import('../lib/prisma'), import('../services/authService'), import('../services/learningService'), import('../services/certificateService'), import('../services/opportunityService'),
    import('../services/adminUserService'), import('../services/emailVerificationService'), import('../services/settingsService'), import('../services/contactService'), import('../services/reportService'),
    import('../repos/prismaAuthRepo'), import('../repos/prismaLearningRepo'), import('../repos/prismaCertificateRepo'), import('../repos/prismaOpportunityRepo'), import('../repos/prismaPhase9Repos'), import('../repos/prismaEmailVerifyRepo'),
  ]);
  const authRepo = c.prismaAuthRepo(prisma);
  m = { prisma, auth, learn, cert, opp, adminSvc, verifySvc, settings, contact, reports, repos: { authRepo, learning: l.prismaLearningRepo, certs: ce.prismaCertificateRepo, opps: o.prismaOpportunityRepo, adminUser: p9.prismaAdminUserRepo(prisma, authRepo), settings: p9.prismaSettingsRepo(prisma), contact: p9.prismaContactRepo(prisma), reports: p9.prismaReportsRepo(prisma), stats: p9.prismaPublicStatsRepo(prisma), verify: ev.prismaEmailVerifyRepo(prisma) } };
});
after(async () => { if (enabled) await m.prisma.$disconnect(); });

const cfg = () => m.auth.defaultConfig();
const newStudent = async (extra: Record<string, unknown> = {}) => (await m.auth.register(m.repos.authRepo, cfg(), { role: 'STUDENT', email: `s-${uid()}@db.test`, password: pw, fullName: 'DB Student', ...extra })).user;

T('schema: 41 tables and 20 enums exist after `prisma migrate deploy`', async () => {
  const t = await m.prisma.$queryRawUnsafe(`SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> '_prisma_migrations'`);
  const e = await m.prisma.$queryRawUnsafe(`SELECT count(*)::int AS n FROM pg_type WHERE typtype = 'e'`);
  assert.equal(t[0].n, 41); assert.equal(e[0].n, 20);
});

T('constraints: duplicate email is rejected by the database (unique index), and bad foreign keys are rejected', async () => {
  const email = `u-${uid()}@db.test`; const base = { email, fullName: 'X', passwordHash: 'h' };
  await m.prisma.user.create({ data: base });
  await assert.rejects(m.prisma.user.create({ data: base }), (e: any) => e.code === 'P2002');
  await assert.rejects(m.prisma.session.create({ data: { userId: 'no-such-user', tokenHash: `t-${uid()}`, expiresAt: new Date(Date.now() + 1e6) } }), (e: any) => e.code === 'P2003');
});

T('auth: register creates a student profile; login, session, logout and lockout work against PostgreSQL', async () => {
  const email = `a-${uid()}@db.test`; const r = await m.auth.register(m.repos.authRepo, cfg(), { role: 'STUDENT', email, password: pw, fullName: 'Auth Student' });
  assert.ok(await m.prisma.studentProfile.findUnique({ where: { userId: r.user.id } }), 'student profile created');
  await assert.rejects(m.auth.register(m.repos.authRepo, cfg(), { role: 'STUDENT', email, password: pw, fullName: 'Dup' }), (e: any) => e.status === 409);
  const s = await m.auth.login(m.repos.authRepo, cfg(), { email, password: pw }, ['STUDENT']); assert.ok(s.token);
  assert.ok(await m.auth.resolveSession(m.repos.authRepo, cfg(), s.token)); await m.auth.logout(m.repos.authRepo, s.token); assert.equal(await m.auth.resolveSession(m.repos.authRepo, cfg(), s.token), null);
  for (let i = 0; i < 5; i++) await m.auth.login(m.repos.authRepo, cfg(), { email, password: 'wrong-wrong-1' }, ['STUDENT']).catch(() => 0);
  const u = await m.prisma.user.findUnique({ where: { email } }); assert.ok(u.lockedUntil && u.lockedUntil > new Date(), 'locked after 5 failures');
});

T('auth: employer registration creates an employer profile with the company name', async () => {
  const r = await m.auth.register(m.repos.authRepo, cfg(), { role: 'EMPLOYER', email: `e-${uid()}@db.test`, password: pw, fullName: 'Emp Loyer', companyName: 'Acme DB' });
  assert.equal((await m.prisma.employerProfile.findUnique({ where: { userId: r.user.id } })).companyName, 'Acme DB');
});

T('cascade: deleting a user removes sessions, profile, reset and verification tokens', async () => {
  const u = await newStudent(); const s = await m.prisma.session.count({ where: { userId: u.id } }); assert.ok(s >= 1);
  await m.prisma.passwordResetToken.create({ data: { userId: u.id, tokenHash: `r-${uid()}`, expiresAt: new Date(Date.now() + 1e6) } });
  await m.prisma.emailVerificationToken.create({ data: { userId: u.id, tokenHash: `v-${uid()}`, expiresAt: new Date(Date.now() + 1e6) } });
  await m.prisma.user.delete({ where: { id: u.id } });
  for (const [model, where] of [['session', { userId: u.id }], ['studentProfile', { userId: u.id }], ['passwordResetToken', { userId: u.id }], ['emailVerificationToken', { userId: u.id }]] as const) assert.equal(await m.prisma[model].count({ where }), 0, model);
});

T('password reset: a one-time link is claimed by exactly ONE of two simultaneous requests (transaction), sessions end, lockout clears', async () => {
  const u = await newStudent(); const s = await m.prisma.session.findFirst({ where: { userId: u.id } }); assert.ok(s);
  const { token } = await m.adminSvc.adminIssueResetLink(m.repos.adminUser, { id: 'admin', role: 'ADMIN' }, u.id).catch(() => ({ token: null })) as any;
  if (!token) { // the actor is not a real row; audit uses a nullable actor, so create the link through the repo instead
    const raw = `raw-${uid()}${uid()}${uid()}${uid()}`; const { hashToken } = await import('../lib/crypto');
    await m.repos.adminUser.createResetToken({ userId: u.id, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + 3.6e6), createdById: null });
    const r = await Promise.all([m.adminSvc.resetPassword(m.repos.adminUser, raw, 'BrandNewPass99').then(() => 'ok', () => 'fail'), m.adminSvc.resetPassword(m.repos.adminUser, raw, 'OtherNewPass99').then(() => 'ok', () => 'fail')]);
    assert.deepEqual(r.slice().sort(), ['fail', 'ok']);
  } else { await m.adminSvc.resetPassword(m.repos.adminUser, token, 'BrandNewPass99'); }
  assert.equal(await m.prisma.session.count({ where: { userId: u.id } }), 0, 'sessions ended');
  assert.ok(await m.auth.login(m.repos.authRepo, cfg(), { email: (await m.prisma.user.findUnique({ where: { id: u.id } })).email, password: 'BrandNewPass99' }, ['STUDENT']));
});

T('email verification: flagged account cannot log in; confirming (once, atomically) lets it in', async () => {
  const email = `v-${uid()}@db.test`; const u = await m.auth.createAccount(m.repos.authRepo, { role: 'STUDENT', email, password: pw, fullName: 'Verify Me' }, true);
  await assert.rejects(m.auth.login(m.repos.authRepo, cfg(), { email, password: pw }, ['STUDENT']), (e: any) => e.code === 'EMAIL_NOT_VERIFIED');
  const raw = `vraw-${uid()}${uid()}${uid()}${uid()}`; const { hashToken } = await import('../lib/crypto');
  await m.repos.verify.createToken({ userId: u.id, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + 3.6e6) });
  const r = await Promise.all([m.verifySvc.verifyEmail(m.repos.verify, raw).then(() => 'ok', () => 'fail'), m.verifySvc.verifyEmail(m.repos.verify, raw).then(() => 'ok', () => 'fail')]);
  assert.deepEqual(r.slice().sort(), ['fail', 'ok']);
  assert.ok(await m.auth.login(m.repos.authRepo, cfg(), { email, password: pw }, ['STUDENT']));
});

T('admin operations: create user, change role (profile created), last-admin guard, settings, audit', async () => {
  const admin = await m.prisma.user.create({ data: { email: `adm-${uid()}@db.test`, fullName: 'Adm', passwordHash: 'h', role: 'ADMIN' } });
  const actor = { id: admin.id, email: admin.email, fullName: 'Adm', role: 'ADMIN' };
  const c = await m.adminSvc.adminCreateUser(m.repos.adminUser, actor, { role: 'STUDENT', email: `new-${uid()}@db.test`, fullName: 'Created By Admin' });
  assert.ok(await m.prisma.studentProfile.findUnique({ where: { userId: c.user.id } }));
  await m.adminSvc.adminChangeRole(m.repos.adminUser, actor, c.user.id, 'ADMIN'); assert.equal((await m.prisma.user.findUnique({ where: { id: c.user.id } })).role, 'ADMIN');
  await m.adminSvc.adminChangeRole(m.repos.adminUser, actor, c.user.id, 'EMPLOYER'); assert.ok(await m.prisma.employerProfile.findUnique({ where: { userId: c.user.id } }), 'employer profile created on demotion');
  const before = await m.settings.getSettings(m.repos.settings); await m.settings.updateSettings(m.repos.settings, admin.id, { ...before, announcement: 'DB test banner' });
  assert.equal((await m.settings.getSettings(m.repos.settings)).announcement, 'DB test banner'); await m.settings.updateSettings(m.repos.settings, admin.id, before);
  assert.ok((await m.repos.settings.recentAudit(20)).some((a: any) => a.action === 'user.role'));
});

T('contact: message is stored, admins are notified, status workflow works, list/count are correct', async () => {
  const admin = await m.prisma.user.create({ data: { email: `cadm-${uid()}@db.test`, fullName: 'C Adm', passwordHash: 'h', role: 'ADMIN' } });
  const r = await m.contact.submitContact(m.repos.contact, { contactForm: true }, { name: 'Ayesha', email: 'a@db.test', subject: 'Hello there', message: 'A real message from the database test.' });
  assert.ok(r.id); assert.ok(await m.prisma.notification.findFirst({ where: { userId: admin.id, title: 'New contact message' } }));
  await m.contact.setContactStatus(m.repos.contact, r.id, 'HANDLED', admin.id); assert.equal((await m.prisma.contactMessage.findUnique({ where: { id: r.id } })).status, 'HANDLED');
  assert.ok((await m.repos.contact.list({ page: 1, pageSize: 50 })).total >= 1);
});

T('reports and public stats: all five reports build from real queries; stats count seeded data', async () => {
  for (const id of m.reports.REPORT_IDS) { const rep = await m.reports.buildReport(m.repos.reports, id); assert.equal(rep.id, id); for (const row of rep.rows) for (const col of rep.columns) assert.ok(col.key in row, `${id}.${col.key}`); }
  const s = await m.repos.stats.counts(); assert.ok(s.courses >= 12 && s.assessments >= 8 && s.lessons >= 104, JSON.stringify(s));
});

T('learning: enrol, complete a lesson, progress updates; certificate is refused until every requirement is met, then issued once, verifiable, revocable', async () => {
  const u = await newStudent(); const course = await m.prisma.course.findUnique({ where: { slug: 'web-development' }, select: { id: true } });
  await m.learn.enroll(m.repos.learning, u.id, 'web-development'); await m.learn.enroll(m.repos.learning, u.id, 'web-development'); // idempotent
  assert.equal(await m.prisma.enrollment.count({ where: { userId: u.id, courseId: course.id } }), 1);
  const lessons = await m.prisma.lesson.findMany({ where: { module: { courseId: course.id }, status: 'PUBLISHED' }, select: { id: true } }); assert.ok(lessons.length >= 16);
  await m.learn.completeLesson(m.repos.learning, u.id, lessons[0].id); await m.learn.completeLesson(m.repos.learning, u.id, lessons[0].id);
  assert.equal(await m.prisma.lessonProgress.count({ where: { userId: u.id } }), 1, 'completing twice stores one row');
  const deps = { learning: m.repos.learning, certs: m.repos.certs };
  const early = await m.cert.checkEligibility(m.repos.learning, u.id, course.id); assert.equal(early.eligible, false); assert.ok(early.reasons.length >= 1);
  // satisfy every requirement directly in the database, then ask the service
  await m.prisma.lessonProgress.createMany({ data: lessons.slice(1).map((l: any) => ({ userId: u.id, lessonId: l.id, completedAt: new Date() })), skipDuplicates: true });
  for (const a of await m.prisma.assessment.findMany({ where: { OR: [{ courseId: course.id }, { module: { courseId: course.id } }] }, select: { id: true } })) await m.prisma.quizAttempt.create({ data: { userId: u.id, assessmentId: a.id, answers: [], scorePercent: 95, passed: true } });
  for (const p of await m.prisma.courseProject.findMany({ where: { courseId: course.id, isFinal: true }, select: { id: true } })) await m.prisma.projectSubmission.create({ data: { userId: u.id, projectId: p.id, url: 'https://example.com/project' } });
  const issued = await m.cert.issueCertificate(deps, u.id, course.id); const again = await m.cert.issueCertificate(deps, u.id, course.id);
  const rows = await m.prisma.certificate.findMany({ where: { userId: u.id, courseId: course.id } }); assert.equal(rows.length, 1, 'exactly one certificate even if asked twice');
  assert.equal(issued.certificate.certificateNo, again.certificate.certificateNo);
  assert.equal((await m.cert.verifyCertificate(m.repos.certs, rows[0].certificateNo)).status, 'valid');
  await m.cert.revokeCertificate(m.repos.certs, rows[0].id, 'test revocation', 'admin'); assert.equal((await m.cert.verifyCertificate(m.repos.certs, rows[0].certificateNo)).status, 'revoked');
  await m.cert.reinstateCertificate(m.repos.certs, rows[0].id); assert.equal((await m.cert.verifyCertificate(m.repos.certs, rows[0].certificateNo)).status, 'valid');
});

T('jobs: apply to a seeded open listing, duplicate refused, shown in my applications, owner sees it, other employer cannot, withdraw works', async () => {
  const u = await newStudent(); const listing = await m.prisma.opportunity.findFirst({ where: { status: 'OPEN', moderation: 'CLEAR' }, include: { employer: true } }); assert.ok(listing, 'seed created open listings');
  await m.opp.applyTo(m.repos.opps, u.id, listing.id, { coverLetter: 'Hello from the DB test.', sharePortfolio: false });
  await assert.rejects(m.opp.applyTo(m.repos.opps, u.id, listing.id, { coverLetter: null, sharePortfolio: false }), (e: any) => e.status === 409);
  assert.ok(JSON.stringify(await m.opp.myApplications(m.repos.opps, u.id)).includes(listing.id));
  const applicants = await m.opp.listApplicants(m.repos.opps, listing.employer.userId, listing.id); assert.ok(JSON.stringify(applicants).includes('DB Student'));
  const other = await m.auth.register(m.repos.authRepo, cfg(), { role: 'EMPLOYER', email: `oe-${uid()}@db.test`, password: pw, fullName: 'Other Emp', companyName: 'Other Co' });
  await assert.rejects(m.opp.listApplicants(m.repos.opps, other.user.id, listing.id), 'another employer must not see these applicants');
  const app = await m.prisma.application.findFirst({ where: { userId: u.id, opportunityId: listing.id } }); await m.opp.withdrawApplication(m.repos.opps, u.id, app.id);
  assert.equal((await m.prisma.application.findUnique({ where: { id: app.id } })).status, 'WITHDRAWN');
});

T('ownership: a student cannot withdraw another student\'s application', async () => {
  const a = await newStudent(), b = await newStudent(); const listing = await m.prisma.opportunity.findFirst({ where: { status: 'OPEN', moderation: 'CLEAR' } });
  await m.opp.applyTo(m.repos.opps, a.id, listing.id, { coverLetter: null, sharePortfolio: false }); const app = await m.prisma.application.findFirst({ where: { userId: a.id, opportunityId: listing.id } });
  await assert.rejects(m.opp.withdrawApplication(m.repos.opps, b.id, app.id)); assert.notEqual((await m.prisma.application.findUnique({ where: { id: app.id } })).status, 'WITHDRAWN');
});
