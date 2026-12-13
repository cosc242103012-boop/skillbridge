import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { auth } from '../container';
import { prisma } from '../lib/prisma';
import { wrap } from '../lib/http';
import { AppError } from '../lib/errors';
import { buildGuidePdf, buildRoadmapPdf } from '../lib/pdfGuide';
import { courseProgress, enroll } from '../services/learningService';
import { prismaLearningRepo as repo } from '../repos/prismaLearningRepo';
import { loadCourse } from '../repos/prismaCourseStore';

export const coursesRouter = Router();

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(60).optional(),
  level: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
  sort: z.enum(['popular', 'newest', 'title']).default('popular'),
});

// Public catalogue: only PUBLISHED courses. Server-side search covers title, summary, category and lesson titles.
coursesRouter.get('/', wrap(async (req, res) => {
  const { q, category, level, sort } = listQuery.parse(req.query);
  const where: Prisma.CourseWhereInput = {
    status: 'PUBLISHED',
    ...(category && { category }), ...(level && { difficulty: level }),
    ...(q && { OR: [
      { title: { contains: q, mode: 'insensitive' } }, { summary: { contains: q, mode: 'insensitive' } }, { category: { contains: q, mode: 'insensitive' } },
      { modules: { some: { lessons: { some: { title: { contains: q, mode: 'insensitive' } } } } } },
    ] }),
  };
  const orderBy: Prisma.CourseOrderByWithRelationInput = sort === 'title' ? { title: 'asc' } : sort === 'newest' ? { createdAt: 'desc' } : { enrollments: { _count: 'desc' } };
  const [rows, categories] = await Promise.all([
    prisma.course.findMany({ where, orderBy, include: { modules: { select: { _count: { select: { lessons: true } } } }, _count: { select: { enrollments: true } } } }),
    prisma.course.findMany({ where: { status: 'PUBLISHED' }, select: { category: true }, distinct: ['category'], orderBy: { category: 'asc' } }),
  ]);
  const mine = req.user?.role === 'STUDENT'
    ? new Map((await prisma.enrollment.findMany({ where: { userId: req.user.id, courseId: { in: rows.map((r) => r.id) }, status: { not: 'DROPPED' } }, select: { courseId: true, status: true } })).map((e) => [e.courseId, e.status]))
    : new Map<string, string>();
  res.json({
    courses: rows.map((c) => ({
      id: c.id, slug: c.slug, title: c.title, summary: c.summary, category: c.category, difficulty: c.difficulty, estimatedHours: c.estimatedHours,
      coverImageUrl: c.coverImageUrl, badge: c.badge, modules: c.modules.length, lessons: c.modules.reduce((n, m) => n + m._count.lessons, 0),
      learners: c._count.enrollments, enrollment: mine.get(c.id) ?? null,
    })),
    categories: categories.map((c) => c.category),
  });
}));

// Details never include lesson content; that is only available after enrolling.
coursesRouter.get('/:slug', wrap(async (req, res) => {
  const c = await prisma.course.findUnique({
    where: { slug: String(req.params.slug) },
    include: {
      roadmap: true,
      modules: { orderBy: { position: 'asc' }, include: { lessons: { orderBy: { position: 'asc' }, select: { id: true, title: true, estimatedMinutes: true, type: true } }, assessments: { where: { isFinalExam: false }, select: { id: true, title: true } } } },
      assessments: { where: { isFinalExam: true }, select: { id: true, title: true } },
      projects: { orderBy: { position: 'asc' } }, resources: true, _count: { select: { enrollments: true } },
    },
  });
  if (!c || (c.status !== 'PUBLISHED' && req.user?.role !== 'ADMIN')) throw new AppError(404, 'Course not found.');
  const me = req.user?.role === 'STUDENT' ? await courseProgress(repo, req.user.id, c.slug) : null;
  res.json({
    course: { id: c.id, slug: c.slug, title: c.title, summary: c.summary, overview: c.overview, category: c.category, difficulty: c.difficulty, estimatedHours: c.estimatedHours,
      objectives: c.objectives, prerequisites: c.prerequisites, coverImageUrl: c.coverImageUrl, badge: c.badge, passMarkPercent: c.passMarkPercent, status: c.status, learners: c._count.enrollments, roadmapSummary: c.roadmap?.summary ?? null },
    stages: c.modules.map((m, i) => ({ id: m.id, number: i + 1, title: m.title, summary: m.summary, lessons: m.lessons, quiz: m.assessments[0] ?? null })),
    finalExam: c.assessments[0] ?? null,
    projects: c.projects.map((p) => ({ id: p.id, title: p.title, brief: p.brief, deliverables: p.deliverables, isFinal: p.isFinal })),
    resources: c.resources,
    me: me && { enrolled: !!me.enrollment, status: me.enrollment?.status ?? null, progress: me.progress, nextLessonId: me.next?.id ?? null },
  });
}));

coursesRouter.post('/:slug/enroll', auth.requireAuth, auth.requireRole('STUDENT'), wrap(async (req, res) => {
  const r = await enroll(repo, req.user!.id, String(req.params.slug));
  res.status(201).json({ enrolled: true, status: r.enrollment.status, progress: r.progress, nextLessonId: r.next?.id ?? null });
}));

// Downloads need a signed-in user; only published courses (or any course for admins) can be downloaded.
const pdf = (kind: 'guide' | 'roadmap') => wrap(async (req, res) => {
  const found = await loadCourse({ slug: String(req.params.slug) });
  if (!found || (found.content.status !== 'PUBLISHED' && req.user?.role !== 'ADMIN')) throw new AppError(404, 'Course not found.');
  const bytes = await (kind === 'guide' ? buildGuidePdf : buildRoadmapPdf)(found.content);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `${req.query.inline === '1' ? 'inline' : 'attachment'}; filename="${found.content.slug}-${kind}.pdf"`);
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.send(Buffer.from(bytes));
});
coursesRouter.get('/:slug/guide.pdf', auth.requireAuth, pdf('guide'));
coursesRouter.get('/:slug/roadmap.pdf', auth.requireAuth, pdf('roadmap'));
