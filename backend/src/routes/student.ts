import { Router } from 'express';
import { auth } from '../container';
import { prisma } from '../lib/prisma';
import { wrap } from '../lib/http';
import { profileCompleteness, progressPercent } from '../lib/dashboard';
import { studentProfileSchema } from '../lib/validation';
import { computeProgress } from '../lib/learning';
import { levelFromScore } from '../lib/assessment';
import { prismaLearningRepo as learning } from '../repos/prismaLearningRepo';
import { prismaAssessmentRepo as assessmentsRepo } from '../repos/prismaAssessmentRepo';
import { prismaCertificateRepo as certsRepo } from '../repos/prismaCertificateRepo';
import { prismaPortfolioRepo as portfolioRepo } from '../repos/prismaPortfolioRepo';
import { portfolioChecklist } from '../services/portfolioService';
import { STATUS_LABEL } from '../lib/opportunityRules';

export const studentRouter = Router();
studentRouter.use(auth.requireAuth, auth.requireRole('STUDENT'));

studentRouter.get('/dashboard', wrap(async (req, res) => {
  const userId = req.user!.id;
  const [profile, enrollments, notifications, unread, certificates, saved, applications, lessonsDone] = await Promise.all([
    prisma.studentProfile.findUnique({ where: { userId }, include: { skills: { include: { skill: true } } } }),
    prisma.enrollment.findMany({ where: { userId }, orderBy: { enrolledAt: 'desc' }, take: 6, include: { course: { select: { id: true, slug: true, title: true, estimatedHours: true } } } }),
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 5 }),
    prisma.notification.count({ where: { userId, readAt: null } }),
    prisma.certificate.count({ where: { userId, revokedAt: null } }),
    prisma.savedOpportunity.count({ where: { userId } }),
    prisma.application.count({ where: { userId } }),
    prisma.lessonProgress.count({ where: { userId } }),
  ]);
  // Stage and requirement progress comes from the same rules that decide completion, so the dashboard and certificates always agree.
  const courses = await Promise.all(enrollments.map(async (e) => {
    const [outline, sets] = await Promise.all([learning.getOutline(e.courseId), learning.getProgressSets(userId, e.courseId)]);
    const p = computeProgress(outline, sets);
    return { enrollmentId: e.id, status: e.status, course: e.course, lessonsTotal: p.totalLessons, lessonsDone: p.doneLessons, progressPercent: p.percent,
      stages: p.stages, requirements: p.requirements, complete: p.complete };
  }));
  const [recentAttempts, skillRows, certList, claimable, passedCount] = await Promise.all([
    assessmentsRepo.listAttempts(userId, { limit: 6 }), assessmentsRepo.listSkills(userId),
    prisma.certificate.findMany({ where: { userId, revokedAt: null }, orderBy: { issuedAt: 'desc' }, take: 3, include: { course: { select: { slug: true } } } }),
    certsRepo.completedWithoutCertificate(userId),
    prisma.quizAttempt.findMany({ where: { userId, passed: true }, select: { assessmentId: true }, distinct: ['assessmentId'] }),
  ]);
  // Read-only: the dashboard never creates a portfolio; it appears in the builder on first visit.
  const pf = await portfolioRepo.findByUser(userId);
  const pfProjects = pf ? await portfolioRepo.listProjects(pf.id) : [];
  const recentApps = await prisma.application.findMany({ where: { userId }, orderBy: { appliedAt: 'desc' }, take: 3, include: { opportunity: { select: { id: true, title: true, type: true, employer: { select: { companyName: true } } } } } });
  res.json({
    user: req.user,
    portfolio: pf ? { slug: pf.slug, isPublic: pf.isPublic, title: pf.title, projectCount: pfProjects.length, checklist: portfolioChecklist(pf, pfProjects, profile?.skills.length ?? 0) } : null,
    recentApplications: recentApps.map((a) => ({ id: a.id, status: a.status, statusLabel: STATUS_LABEL[a.status], appliedAt: a.appliedAt, title: a.opportunity.title, type: a.opportunity.type, opportunityId: a.opportunity.id, company: a.opportunity.employer.companyName })),
    profile: profile && { headline: profile.headline, bio: profile.bio, location: profile.location, education: profile.education, githubUrl: profile.githubUrl, linkedinUrl: profile.linkedinUrl, openToWork: profile.openToWork, discoverable: profile.discoverable, skills: profile.skills.map((s) => ({ name: s.skill.name, level: s.level })) },
    completeness: profileCompleteness(profile, profile?.skills.length ?? 0),
    stats: { enrolled: enrollments.length, lessonsCompleted: lessonsDone, certificates, savedJobs: saved, applications },
    courses, notifications, unreadNotifications: unread,
    assessments: { recent: recentAttempts, passed: passedCount.length, skills: skillRows.map((r) => ({ ...r, levelName: levelFromScore(r.scorePercent ?? 0).name })) },
    certificates: certList.map((c) => ({ certificateNo: c.certificateNo, courseTitle: c.courseTitle, courseSlug: c.course.slug, issuedAt: c.issuedAt })),
    claimableCertificates: claimable,
  });
}));

studentRouter.patch('/profile', wrap(async (req, res) => {
  const data = studentProfileSchema.parse(req.body);
  const profile = await prisma.studentProfile.update({ where: { userId: req.user!.id }, data });
  res.json({ profile });
}));
