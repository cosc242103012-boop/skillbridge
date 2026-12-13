import { Router } from 'express';
import { z } from 'zod';
import { auth, contactRepo } from '../container';
import { wrap } from '../lib/http';
import { setContactStatus } from '../services/contactService';

export const adminContactRouter = Router();
adminContactRouter.use(auth.requireAuth, auth.requireRole('ADMIN'));
const query = z.object({ status: z.enum(['NEW', 'READ', 'HANDLED']).optional(), page: z.coerce.number().int().min(1).default(1) });
const PAGE = 10;

adminContactRouter.get('/', wrap(async (req, res) => {
  const { status, page } = query.parse(req.query);
  const [r, newCount] = await Promise.all([contactRepo.list({ status, page, pageSize: PAGE }), contactRepo.countNew()]);
  res.json({ items: r.items, total: r.total, page, pageSize: PAGE, newCount });
}));
adminContactRouter.post('/:id/status', wrap(async (req, res) => {
  const { status } = z.object({ status: z.enum(['NEW', 'READ', 'HANDLED']) }).parse(req.body);
  res.json(await setContactStatus(contactRepo, String(req.params.id), status, req.user!.id));
}));
