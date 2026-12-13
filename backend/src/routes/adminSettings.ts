import { Router } from 'express';
import { auth, mailer, settingsRepo } from '../container';
import { prisma } from '../lib/prisma';
import { wrap } from '../lib/http';
import { ROLE_MATRIX, getSettings, settingsInputSchema, updateSettings } from '../services/settingsService';

export const adminSettingsRouter = Router();
adminSettingsRouter.use(auth.requireAuth, auth.requireRole('ADMIN'));

adminSettingsRouter.get('/', wrap(async (_req, res) => {
  const [settings, counts, audit] = await Promise.all([getSettings(settingsRepo), prisma.user.groupBy({ by: ['role'], _count: { _all: true } }), settingsRepo.recentAudit(15)]);
  const roleCounts: Record<string, number> = { STUDENT: 0, EMPLOYER: 0, ADMIN: 0 };
  counts.forEach((c) => { roleCounts[c.role] = c._count._all; });
  res.json({ mailConfigured: mailer.configured, settings, roles: ROLE_MATRIX.map((r) => ({ ...r, users: roleCounts[r.role] })), audit });
}));
adminSettingsRouter.put('/', wrap(async (req, res) => { res.json(await updateSettings(settingsRepo, req.user!.id, settingsInputSchema.parse(req.body))); }));
