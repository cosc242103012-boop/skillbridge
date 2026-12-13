import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { auth } from '../container';
import { prisma } from '../lib/prisma';
import { wrap } from '../lib/http';
import { AppError } from '../lib/errors';
import { reinstateCertificate, revokeCertificate } from '../services/certificateService';
import { prismaCertificateRepo as certs } from '../repos/prismaCertificateRepo';

export const adminCertificatesRouter = Router();
adminCertificatesRouter.use(auth.requireAuth, auth.requireRole('ADMIN'));

const listQuery = z.object({
  q: z.string().trim().max(100).optional(), status: z.enum(['all', 'valid', 'revoked']).default('all'),
  page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(10),
});
const idParam = z.string().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/);

adminCertificatesRouter.get('/', wrap(async (req, res) => {
  const { q, status, page, pageSize } = listQuery.parse(req.query);
  const where: Prisma.CertificateWhereInput = {
    ...(status === 'valid' && { revokedAt: null }), ...(status === 'revoked' && { revokedAt: { not: null } }),
    ...(q && { OR: [
      { certificateNo: { contains: q.toUpperCase().replace(/\s/g, '') } }, { studentName: { contains: q, mode: 'insensitive' } },
      { courseTitle: { contains: q, mode: 'insensitive' } }, { user: { email: { contains: q, mode: 'insensitive' } } },
    ] }),
  };
  const [items, total, valid, revoked] = await Promise.all([
    prisma.certificate.findMany({ where, orderBy: { issuedAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize, include: { user: { select: { email: true } } } }),
    prisma.certificate.count({ where }), prisma.certificate.count({ where: { revokedAt: null } }), prisma.certificate.count({ where: { revokedAt: { not: null } } }),
  ]);
  res.json({ items: items.map((c) => ({ id: c.id, certificateNo: c.certificateNo, studentName: c.studentName, studentEmail: c.user.email, courseTitle: c.courseTitle, issuedAt: c.issuedAt, completedAt: c.completedAt, finalScorePercent: c.finalScorePercent, revokedAt: c.revokedAt, revokedReason: c.revokedReason })), total, page, pageSize, counts: { valid, revoked } });
}));

adminCertificatesRouter.post('/:id/revoke', wrap(async (req, res) => {
  const { reason } = z.object({ reason: z.string().max(400) }).strict().parse(req.body);
  const c = await revokeCertificate(certs, idParam.parse(req.params.id), reason, req.user!.id);
  res.json({ id: c.id, revokedAt: c.revokedAt });
}));
adminCertificatesRouter.post('/:id/reinstate', wrap(async (req, res) => {
  const id = idParam.safeParse(req.params.id); if (!id.success) throw new AppError(400, 'Invalid id.');
  const c = await reinstateCertificate(certs, id.data);
  res.json({ id: c.id, revokedAt: c.revokedAt });
}));
