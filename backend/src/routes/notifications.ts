import { Router } from 'express';
import { auth } from '../container';
import { prisma } from '../lib/prisma';
import { wrap } from '../lib/http';

export const notificationsRouter = Router();
notificationsRouter.use(auth.requireAuth);

notificationsRouter.get('/', wrap(async (req, res) => {
  const userId = req.user!.id;
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  res.json({ notifications: items, unread });
}));
notificationsRouter.post('/read-all', wrap(async (req, res) => {
  await prisma.notification.updateMany({ where: { userId: req.user!.id, readAt: null }, data: { readAt: new Date() } });
  res.json({ ok: true });
}));
notificationsRouter.post('/:id/read', wrap(async (req, res) => {
  await prisma.notification.updateMany({ where: { id: String(req.params.id), userId: req.user!.id }, data: { readAt: new Date() } });
  res.json({ ok: true });
}));
