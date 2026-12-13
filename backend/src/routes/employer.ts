import { Router } from 'express';
import { auth } from '../container';
import { prisma } from '../lib/prisma';
import { wrap } from '../lib/http';
import { AppError } from '../lib/errors';
import { employerProfileSchema } from '../lib/validation';
import { updateEmployerProfile } from '../services/employerVerificationService';
import { prismaVerificationRepo as verificationRepo } from '../repos/prismaVerificationRepo';

export const employerRouter = Router();
employerRouter.use(auth.requireAuth, auth.requireRole('EMPLOYER'));

// Every query is scoped to the logged-in employer's own profile id, so no other employer's data is reachable.
async function ownProfile(userId: string) {
  const p = await prisma.employerProfile.findUnique({ where: { userId } });
  if (!p) throw new AppError(404, 'Employer profile not found.');
  return p;
}

employerRouter.get('/dashboard', wrap(async (req, res) => {
  const profile = await ownProfile(req.user!.id);
  const mine = { opportunity: { employerId: profile.id } };
  const [openListings, totalListings, applications, shortlisted, recent, unread] = await Promise.all([
    prisma.opportunity.count({ where: { employerId: profile.id, status: 'OPEN' } }),
    prisma.opportunity.count({ where: { employerId: profile.id } }),
    prisma.application.count({ where: mine }),
    prisma.application.count({ where: { ...mine, status: 'SHORTLISTED' } }),
    prisma.application.findMany({ where: mine, orderBy: { appliedAt: 'desc' }, take: 5, include: { user: { select: { fullName: true } }, opportunity: { select: { title: true, type: true } } } }),
    prisma.notification.count({ where: { userId: req.user!.id, readAt: null } }),
  ]);
  res.json({ user: req.user, profile, stats: { openListings, totalListings, applications, shortlisted }, recentApplications: recent, unreadNotifications: unread });
}));

employerRouter.patch('/profile', wrap(async (req, res) => {
  await ownProfile(req.user!.id);
  // Goes through the verification service: changing the company name or website removes the verified badge until an admin reviews it again.
  const { verificationReset } = await updateEmployerProfile(verificationRepo, req.user!.id, employerProfileSchema.parse(req.body));
  res.json({ profile: await ownProfile(req.user!.id), verificationReset });
}));
