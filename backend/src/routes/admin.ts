import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { adminUserRepo, auth } from '../container';
import { env } from '../config/env';
import { adminChangeRole, adminCreateUser, adminIssueResetLink } from '../services/adminUserService';
import { prisma } from '../lib/prisma';
import { wrap } from '../lib/http';
import { AppError } from '../lib/errors';
import { adminCreateUserSchema, adminRoleSchema, adminUserStatusSchema, adminUsersQuerySchema } from '../lib/validation';

export const adminRouter = Router();
adminRouter.use(auth.requireAuth, auth.requireRole('ADMIN'));
const PAGE = 10;

adminRouter.get('/stats', wrap(async (_req, res) => {
  const since = new Date(Date.now() - 7 * 86_400_000);
  const [byRole, active, suspended, newUsers, courses, opportunities, enrollments, certificates, applications] = await Promise.all([
    prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
    prisma.user.count({ where: { status: 'ACTIVE' } }), prisma.user.count({ where: { status: 'SUSPENDED' } }),
    prisma.user.count({ where: { createdAt: { gte: since } } }),
    prisma.course.count(), prisma.opportunity.count(), prisma.enrollment.count(), prisma.certificate.count(), prisma.application.count(),
  ]);
  const roles = { STUDENT: 0, EMPLOYER: 0, ADMIN: 0 } as Record<string, number>;
  byRole.forEach((r) => { roles[r.role] = r._count._all; });
  res.json({ users: { total: Object.values(roles).reduce((a, b) => a + b, 0), byRole: roles, active, suspended, newLast7Days: newUsers }, courses, opportunities, enrollments, certificates, applications });
}));

adminRouter.get('/users', wrap(async (req, res) => {
  const { role, q, page } = adminUsersQuerySchema.parse(req.query);
  const where: Prisma.UserWhereInput = { ...(role ? { role } : {}), ...(q ? { OR: [{ fullName: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] } : {}) };
  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * PAGE, take: PAGE, select: { id: true, email: true, fullName: true, role: true, status: true, createdAt: true, lastLoginAt: true, mustVerifyEmail: true, emailVerifiedAt: true } }),
  ]);
  res.json({ users, total, page, pageSize: PAGE });
}));

adminRouter.patch('/users/:id/status', wrap(async (req, res) => {
  const { status } = adminUserStatusSchema.parse(req.body);
  const id = String(req.params.id);
  if (id === req.user!.id) throw new AppError(400, 'You cannot change your own account status.');
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) throw new AppError(404, 'User not found.');
  const user = await prisma.user.update({ where: { id }, data: { status }, select: { id: true, email: true, fullName: true, role: true, status: true } });
  if (status === 'SUSPENDED') await prisma.session.deleteMany({ where: { userId: id } });
  await adminUserRepo.audit({ actorId: req.user!.id, action: 'user.status', targetType: 'User', targetId: id, detail: `${target.status} -> ${status}` });
  res.json({ user });
}));

// Phase 9: create accounts, change roles, issue one-time reset links. Nobody ever sees another person's password.
const linkFor = (token: string) => `${env.CLIENT_ORIGIN.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(token)}`;
adminRouter.post('/users', wrap(async (req, res) => {
  const r = await adminCreateUser(adminUserRepo, req.user!, adminCreateUserSchema.parse(req.body));
  res.status(201).json({ user: r.user, link: linkFor(r.setupToken), expiresAt: r.expiresAt });
}));
adminRouter.patch('/users/:id/role', wrap(async (req, res) => { res.json(await adminChangeRole(adminUserRepo, req.user!, String(req.params.id), adminRoleSchema.parse(req.body).role)); }));
adminRouter.post('/users/:id/reset-link', wrap(async (req, res) => {
  const r = await adminIssueResetLink(adminUserRepo, req.user!, String(req.params.id));
  res.json({ user: r.user, link: linkFor(r.token), expiresAt: r.expiresAt });
}));
