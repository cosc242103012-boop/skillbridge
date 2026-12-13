import type { PrismaClient } from '@prisma/client';
import type { AuthRepo, UserRecord } from '../services/authService';

export const prismaAuthRepo = (db: PrismaClient): AuthRepo => ({
  async findUserByEmail(email) {
    return (await db.user.findUnique({ where: { email } })) as UserRecord | null;
  },
  async createUser(d) {
    const u = await db.user.create({
      data: {
        email: d.email, passwordHash: d.passwordHash, fullName: d.fullName, role: d.role, mustVerifyEmail: d.mustVerifyEmail ?? false,
        studentProfile: d.role === 'STUDENT' ? { create: {} } : undefined,
        employerProfile: d.role === 'EMPLOYER' ? { create: { companyName: d.companyName ?? 'My Company' } } : undefined,
        notifications: { create: { type: 'SYSTEM', title: 'Welcome to SkillBridge', body: 'Your account is ready. Complete your profile to get started.' } },
      },
    });
    return u as UserRecord;
  },
  async recordLoginFailure(userId, failedLogins, lockedUntil) {
    await db.user.update({ where: { id: userId }, data: { failedLogins, lockedUntil } });
  },
  async recordLoginSuccess(userId) {
    await db.user.update({ where: { id: userId }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
  },
  async createSession(s) {
    await db.session.create({ data: s });
  },
  async findSession(tokenHash) {
    const s = await db.session.findUnique({ where: { tokenHash }, include: { user: true } });
    return s ? { userId: s.userId, expiresAt: s.expiresAt, user: s.user as UserRecord } : null;
  },
  async deleteSession(tokenHash) {
    await db.session.deleteMany({ where: { tokenHash } });
  },
});
