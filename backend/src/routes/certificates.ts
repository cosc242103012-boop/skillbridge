import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { auth } from '../container';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { wrap } from '../lib/http';
import { AppError } from '../lib/errors';
import { parseCertificateNo } from '../lib/certificateId';
import { buildCertificatePdf, hasUnsupportedCharacters } from '../lib/certificatePdf';
import { claimCertificate, listMine, verifyCertificate } from '../services/certificateService';
import { prismaCertificateRepo as certs } from '../repos/prismaCertificateRepo';
import { prismaLearningRepo as learning } from '../repos/prismaLearningRepo';

export const certificatesRouter = Router();
const deps = { learning, certs };

// Public: anyone can check a certificate number. Rate limited so IDs cannot be guessed in bulk.
const verifyLimiter = rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many lookups. Please wait a minute.' } });
certificatesRouter.get('/verify/:no', verifyLimiter, wrap(async (req, res) => { res.json(await verifyCertificate(certs, String(req.params.no).slice(0, 60))); }));

certificatesRouter.get('/mine', auth.requireAuth, auth.requireRole('STUDENT'), wrap(async (req, res) => {
  const { certificates, claimable } = await listMine(deps, req.user!.id);
  const courses = await prisma.course.findMany({ where: { id: { in: certificates.map((c) => c.courseId) } }, select: { id: true, slug: true } });
  const slug = new Map(courses.map((c) => [c.id, c.slug]));
  res.json({
    certificates: certificates.map((c) => ({ id: c.id, certificateNo: c.certificateNo, courseTitle: c.courseTitle, courseSlug: slug.get(c.courseId) ?? null, studentName: c.studentName, issuedAt: c.issuedAt, completedAt: c.completedAt, courseHours: c.courseHours, finalScorePercent: c.finalScorePercent, revoked: !!c.revokedAt })),
    claimable,
  });
}));

// Same completion rules as automatic issuing; a student who has not finished gets a 403 that lists what is missing.
certificatesRouter.post('/claim/:slug', auth.requireAuth, auth.requireRole('STUDENT'), wrap(async (req, res) => {
  const r = await claimCertificate(deps, req.user!.id, String(req.params.slug));
  res.status(r.created ? 201 : 200).json({ created: r.created, certificateNo: r.certificate.certificateNo });
}));

certificatesRouter.get('/:no/pdf', auth.requireAuth, wrap(async (req, res) => {
  const parsed = parseCertificateNo(String(req.params.no));
  const cert = parsed.ok ? await certs.findByNo(parsed.canonical) : null;
  // Only the owner or an admin can download; everyone else gets the same 404 as a missing certificate.
  if (!cert || (cert.userId !== req.user!.id && req.user!.role !== 'ADMIN')) throw new AppError(404, 'Certificate not found.');
  if (cert.revokedAt && req.user!.role !== 'ADMIN') throw new AppError(403, 'This certificate has been revoked.');
  if (await hasUnsupportedCharacters(cert.studentName)) throw new AppError(422, 'Your name contains characters (for example Chinese, Japanese or Devanagari) that the certificate font cannot print yet. Your certificate is still valid and can be verified online; please contact support for a printed copy.');
  const bytes = await buildCertificatePdf(cert, { theme: req.query.theme === 'light' ? 'light' : 'dark', verifyUrl: `${env.CLIENT_ORIGIN}/verify/${cert.certificateNo}` });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `${req.query.inline === '1' ? 'inline' : 'attachment'}; filename="SkillBridge-Certificate-${cert.certificateNo}.pdf"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(Buffer.from(bytes));
}));
