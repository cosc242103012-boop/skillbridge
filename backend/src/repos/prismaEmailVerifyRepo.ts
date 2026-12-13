import type { PrismaClient } from '@prisma/client';
import type { UserRecord } from '../services/authService';
import type { AuditEntry } from '../services/adminUserService';
import type { EmailVerifyRepo } from '../services/emailVerificationService';

export const prismaEmailVerifyRepo = (db: PrismaClient): EmailVerifyRepo => ({
  async findUserByEmail(email) { return (await db.user.findUnique({ where: { email } })) as UserRecord | null; },
  async latestTokenAt(userId) { return (await db.emailVerificationToken.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } }))?.createdAt ?? null; },
  async createToken(t) { await db.emailVerificationToken.create({ data: t }); },
  async findToken(tokenHash) {
    const t = await db.emailVerificationToken.findUnique({ where: { tokenHash }, include: { user: true } });
    return t ? { id: t.id, userId: t.userId, expiresAt: t.expiresAt, usedAt: t.usedAt, user: t.user as UserRecord } : null;
  },
  async consumeToken(tokenId, userId, now) {
    return db.$transaction(async (tx) => {
      const claimed = await tx.emailVerificationToken.updateMany({ where: { id: tokenId, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
      if (claimed.count !== 1) return false;
      await tx.user.update({ where: { id: userId }, data: { emailVerifiedAt: now, mustVerifyEmail: false } });
      await tx.emailVerificationToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } });
      return true;
    });
  },
  async audit(e: AuditEntry) { await db.auditLog.create({ data: { actorId: e.actorId, action: e.action, targetType: e.targetType, targetId: e.targetId, detail: e.detail } }); },
});
