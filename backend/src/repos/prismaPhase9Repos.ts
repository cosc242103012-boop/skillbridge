// Prisma implementations of the Phase 9 repositories (admin users, settings, contact, reports, public stats).
// The logic lives in the services and is tested against in-memory repos; these files only talk to the database.
// They have NOT been executed against PostgreSQL in the build sandbox (see TESTING_REPORT.md).
import type { PrismaClient } from '@prisma/client';
import type { AdminUserRepo, AuditEntry } from '../services/adminUserService';
import type { AuthRepo, UserRecord } from '../services/authService';
import type { ContactRepo, ContactRow } from '../services/contactService';
import type { PublicStatsRepo } from '../services/publicStatsService';
import type { ReportsRepo } from '../services/reportService';
import type { AuditRow, SettingsRepo } from '../services/settingsService';

const audit = (db: PrismaClient) => async (e: AuditEntry) => { await db.auditLog.create({ data: { actorId: e.actorId, action: e.action, targetType: e.targetType, targetId: e.targetId, detail: e.detail } }); };

export const prismaAdminUserRepo = (db: PrismaClient, authRepo: AuthRepo): AdminUserRepo => ({
  async findById(id) { return (await db.user.findUnique({ where: { id } })) as UserRecord | null; },
  findUserByEmail: (email) => authRepo.findUserByEmail(email),
  createUser: (d) => authRepo.createUser(d),
  async setRole(id, role) {
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data: { role } });
      if (role === 'STUDENT') await tx.studentProfile.upsert({ where: { userId: id }, update: {}, create: { userId: id } });
      if (role === 'EMPLOYER') await tx.employerProfile.upsert({ where: { userId: id }, update: {}, create: { userId: id, companyName: 'My Company' } });
    });
  },
  countActiveAdmins: () => db.user.count({ where: { role: 'ADMIN', status: 'ACTIVE' } }),
  async revokeSessions(userId) { await db.session.deleteMany({ where: { userId } }); },
  async createResetToken(t) { await db.passwordResetToken.create({ data: t }); },
  async findResetToken(tokenHash) {
    const t = await db.passwordResetToken.findUnique({ where: { tokenHash }, include: { user: true } });
    return t ? { id: t.id, userId: t.userId, expiresAt: t.expiresAt, usedAt: t.usedAt, user: t.user as UserRecord } : null;
  },
  async consumeResetToken(tokenId, userId, passwordHash, now) {
    return db.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({ where: { id: tokenId, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
      if (claimed.count !== 1) return false; // someone else used it first, or it just expired
      await tx.user.update({ where: { id: userId }, data: { passwordHash, failedLogins: 0, lockedUntil: null, mustVerifyEmail: false } });
      await tx.user.updateMany({ where: { id: userId, emailVerifiedAt: null }, data: { emailVerifiedAt: now } }); // using a reset link proves control of the mailbox (or an admin vouched for the account)
      await tx.session.deleteMany({ where: { userId } });
      await tx.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } }); // any other open links die too
      return true;
    });
  },
  audit: audit(db),
});

export const prismaSettingsRepo = (db: PrismaClient): SettingsRepo => ({
  async getAll() { return Object.fromEntries((await db.platformSetting.findMany()).map((s) => [s.key, s.value])); },
  async setMany(entries) {
    await db.$transaction(Object.entries(entries).map(([key, value]) => db.platformSetting.upsert({ where: { key }, update: { value }, create: { key, value } })));
  },
  audit: audit(db),
  async recentAudit(limit): Promise<AuditRow[]> {
    const rows = await db.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: limit });
    const ids = [...new Set(rows.map((r) => r.actorId).filter((x): x is string => !!x))];
    const names = new Map((await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, fullName: true } })).map((u) => [u.id, u.fullName]));
    return rows.map((r) => ({ id: r.id, action: r.action, actorName: r.actorId ? names.get(r.actorId) ?? null : null, targetType: r.targetType, targetId: r.targetId, detail: r.detail, createdAt: r.createdAt }));
  },
});

export const prismaContactRepo = (db: PrismaClient): ContactRepo => ({
  async create(d) { const m = await db.contactMessage.create({ data: d, select: { id: true } }); return { id: m.id }; },
  async adminIds() { return (await db.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE' }, select: { id: true } })).map((u) => u.id); },
  async notify(userId, n) { await db.notification.create({ data: { userId, type: n.type, title: n.title, body: n.body, link: n.link } }); },
  async list({ status, page, pageSize }) {
    const where = status ? { status } : {};
    const [total, items] = await Promise.all([db.contactMessage.count({ where }), db.contactMessage.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize })]);
    return { total, items: items as ContactRow[] };
  },
  async setStatus(id, status, byId) {
    const r = await db.contactMessage.updateMany({ where: { id }, data: { status, handledAt: status === 'HANDLED' ? new Date() : null, handledById: status === 'HANDLED' ? byId : null } });
    return r.count > 0;
  },
  countNew: () => db.contactMessage.count({ where: { status: 'NEW' } }),
});

export const prismaReportsRepo = (db: PrismaClient): ReportsRepo => ({
  userCreatedDates: (since) => db.user.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true, role: true } }),
  async courseRows() {
    const [courses, done] = await Promise.all([
      db.course.findMany({ select: { id: true, title: true, category: true, status: true, modules: { select: { _count: { select: { lessons: true } } } }, _count: { select: { enrollments: true, certificates: true } } } }),
      db.enrollment.groupBy({ by: ['courseId'], where: { status: 'COMPLETED' }, _count: { _all: true } }),
    ]);
    const completed = new Map<string, number>(done.map((d): [string, number] => [d.courseId, d._count._all]));
    return courses.map((c) => ({ title: c.title, category: c.category, status: c.status, lessons: c.modules.reduce((a, m) => a + m._count.lessons, 0), enrollments: c._count.enrollments, completed: completed.get(c.id) ?? 0, certificates: c._count.certificates }));
  },
  async opportunityRows() {
    const rows = await db.opportunity.findMany({ select: { type: true, category: true, status: true, moderation: true, _count: { select: { applications: true } } } });
    return rows.map((r) => ({ type: r.type, category: r.category, status: r.status, moderation: r.moderation, applications: r._count.applications }));
  },
  async applicationStatusCounts() { return (await db.application.groupBy({ by: ['status'], _count: { _all: true } })).map((g) => ({ status: g.status, count: g._count._all })); },
  async assessmentRows() {
    const [items, all, passed] = await Promise.all([
      db.assessment.findMany({ select: { id: true, title: true, status: true } }),
      db.quizAttempt.groupBy({ by: ['assessmentId'], _count: { _all: true }, _avg: { scorePercent: true } }),
      db.quizAttempt.groupBy({ by: ['assessmentId'], where: { passed: true }, _count: { _all: true } }),
    ]);
    const stats = new Map<string, { attempts: number; avg: number | null }>(all.map((g): [string, { attempts: number; avg: number | null }] => [g.assessmentId, { attempts: g._count._all, avg: g._avg.scorePercent }]));
    const passes = new Map<string, number>(passed.map((g): [string, number] => [g.assessmentId, g._count._all]));
    return items.map((i) => ({ title: i.title, status: i.status, attempts: stats.get(i.id)?.attempts ?? 0, passed: passes.get(i.id) ?? 0, avgScore: stats.get(i.id)?.avg ?? null }));
  },
});

export const prismaPublicStatsRepo = (db: PrismaClient): PublicStatsRepo => ({
  async counts() {
    const [learners, courses, lessons, openOpportunities, certificates, assessments] = await Promise.all([
      db.user.count({ where: { role: 'STUDENT', status: 'ACTIVE' } }),
      db.course.count({ where: { status: 'PUBLISHED' } }),
      db.lesson.count({ where: { status: 'PUBLISHED', module: { course: { status: 'PUBLISHED' } } } }),
      db.opportunity.count({ where: { status: 'OPEN', moderation: 'CLEAR' } }),
      db.certificate.count({ where: { revokedAt: null } }),
      db.assessment.count({ where: { status: 'PUBLISHED' } }),
    ]);
    return { learners, courses, lessons, openOpportunities, certificates, assessments };
  },
});
