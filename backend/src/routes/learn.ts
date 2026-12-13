import { Router } from 'express';
import { z } from 'zod';
import { auth } from '../container';
import { prisma } from '../lib/prisma';
import { wrap } from '../lib/http';
import { AppError } from '../lib/errors';
import { neighbours } from '../lib/learning';
import { parseMarkdown } from '../lib/markdown';
import { completeLesson, courseProgress, submitProject, submitQuiz, uncompleteLesson, unsubmitProject } from '../services/learningService';
import { prismaLearningRepo as repo } from '../repos/prismaLearningRepo';

export const learnRouter = Router();
learnRouter.use(auth.requireAuth, auth.requireRole('STUDENT'));

const idParam = z.string().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/);
const id = (v: unknown) => { const r = idParam.safeParse(v); if (!r.success) throw new AppError(400, 'Invalid id.'); return r.data; };

async function requireEnrolled(userId: string, courseId: string) {
  const e = await repo.findEnrollment(userId, courseId);
  if (!e || e.status === 'DROPPED') throw new AppError(403, 'Enroll in this course to continue.');
  return e;
}
const result = (r: Awaited<ReturnType<typeof completeLesson>>) => ({ status: r.enrollment.status, progress: r.progress, nextLessonId: r.next?.id ?? null });

// Course outline with the student's progress: stages, lessons, quizzes and projects.
learnRouter.get('/lessons/:id', wrap(async (req, res) => {
  const lesson = await prisma.lesson.findUnique({ where: { id: id(req.params.id) }, include: { module: { select: { id: true, title: true, courseId: true, course: { select: { slug: true, title: true } } } }, exercises: { orderBy: { position: 'asc' } } } });
  if (!lesson || lesson.status !== 'PUBLISHED') throw new AppError(404, 'Lesson not found.');
  await requireEnrolled(req.user!.id, lesson.module.courseId);
  const [outline, sets] = await Promise.all([repo.getOutline(lesson.module.courseId), repo.getProgressSets(req.user!.id, lesson.module.courseId)]);
  const nb = neighbours(outline, lesson.id);
  res.json({
    lesson: { id: lesson.id, title: lesson.title, type: lesson.type, estimatedMinutes: lesson.estimatedMinutes, blocks: parseMarkdown(lesson.contentMarkdown),
      codeExamples: Array.isArray(lesson.codeExamples) ? lesson.codeExamples : [], imageUrls: lesson.imageUrls, videoUrl: lesson.videoUrl,
      exercises: lesson.exercises.map((e) => ({ id: e.id, prompt: e.prompt, starterCode: e.starterCode, solutionNote: e.solutionNote })) },
    module: { id: lesson.module.id, title: lesson.module.title }, course: lesson.module.course,
    completed: sets.completedLessonIds.has(lesson.id), prev: nb.prev, next: nb.next,
  });
}));

learnRouter.post('/lessons/:id/complete', wrap(async (req, res) => { res.json(result(await completeLesson(repo, req.user!.id, id(req.params.id)))); }));
learnRouter.delete('/lessons/:id/complete', wrap(async (req, res) => { res.json(result(await uncompleteLesson(repo, req.user!.id, id(req.params.id)))); }));

learnRouter.get('/quizzes/:id', wrap(async (req, res) => {
  const a = await prisma.assessment.findUnique({ where: { id: id(req.params.id) }, include: { questions: { orderBy: { position: 'asc' }, select: { id: true, prompt: true, options: true } }, course: { select: { slug: true, title: true } } } });
  if (!a || !a.courseId) throw new AppError(404, 'Quiz not found.'); // skill assessments live under /api/assessments
  await requireEnrolled(req.user!.id, a.courseId);
  const attempts = await prisma.quizAttempt.findMany({ where: { userId: req.user!.id, assessmentId: a.id }, orderBy: { attemptedAt: 'desc' }, take: 5, select: { id: true, scorePercent: true, passed: true, attemptedAt: true } });
  res.json({ quiz: { id: a.id, title: a.title, description: a.description, passMarkPercent: a.passMarkPercent, isFinalExam: a.isFinalExam, questions: a.questions }, course: a.course, attempts });
}));

const answersBody = z.object({ answers: z.array(z.object({ questionId: idParam, selectedIndex: z.number().int().min(0).max(10) })).max(100) }).strict();
learnRouter.post('/quizzes/:id/submit', wrap(async (req, res) => {
  const { answers } = answersBody.parse(req.body);
  const r = await submitQuiz(repo, req.user!.id, id(req.params.id), answers);
  res.json({ attemptId: r.attemptId, grade: r.grade, answersHidden: r.answersHidden, passMarkPercent: r.passMarkPercent, status: r.enrollment?.status ?? null, progress: r.progress, nextLessonId: r.next?.id ?? null });
}));

const projectBody = z.object({ url: z.string().trim().url().max(500).nullish(), notes: z.string().trim().max(2000).nullish() }).strict();
learnRouter.post('/projects/:id/submit', wrap(async (req, res) => { res.json(result(await submitProject(repo, req.user!.id, id(req.params.id), projectBody.parse(req.body)))); }));
learnRouter.delete('/projects/:id/submit', wrap(async (req, res) => { res.json(result(await unsubmitProject(repo, req.user!.id, id(req.params.id)))); }));

learnRouter.get('/:slug', wrap(async (req, res) => {
  const slug = String(req.params.slug);
  const course = await repo.findCourseBySlug(slug);
  if (!course || course.status !== 'PUBLISHED') throw new AppError(404, 'Course not found.');
  await requireEnrolled(req.user!.id, course.id);
  const userId = req.user!.id;
  const quizSel = { id: true, title: true, passMarkPercent: true, _count: { select: { questions: true } } } as const;
  const [r, sets, modules, exams, projects, best] = await Promise.all([
    courseProgress(repo, userId, slug), repo.getProgressSets(userId, course.id),
    prisma.module.findMany({ where: { courseId: course.id, status: 'PUBLISHED' }, orderBy: { position: 'asc' }, include: {
      lessons: { where: { status: 'PUBLISHED' }, orderBy: { position: 'asc' }, select: { id: true, title: true, estimatedMinutes: true, type: true } },
      assessments: { where: { isFinalExam: false, status: 'PUBLISHED' }, select: quizSel } } }),
    prisma.assessment.findMany({ where: { courseId: course.id, isFinalExam: true, status: 'PUBLISHED' }, select: quizSel }),
    prisma.courseProject.findMany({ where: { courseId: course.id }, orderBy: { position: 'asc' } }),
    prisma.quizAttempt.groupBy({ by: ['assessmentId'], where: { userId, assessment: { courseId: course.id } }, _max: { scorePercent: true } }),
  ]);
  const bestBy = new Map(best.map((b) => [b.assessmentId, b._max.scorePercent ?? 0]));
  const quiz = (q: (typeof exams)[number]) => ({ id: q.id, title: q.title, questions: q._count.questions, passMarkPercent: q.passMarkPercent, passed: sets.passedAssessmentIds.has(q.id), bestScore: bestBy.get(q.id) ?? null });
  const stageStatus = new Map((r.progress?.stages ?? []).map((s) => [s.moduleId, s.status]));
  res.json({
    course: { slug: course.slug, title: course.title }, status: r.enrollment?.status, progress: r.progress, nextLessonId: r.next?.id ?? null,
    modules: modules.map((m, i) => ({ id: m.id, number: i + 1, title: m.title, summary: m.summary, status: stageStatus.get(m.id) ?? 'not-started',
      lessons: m.lessons.map((l) => ({ ...l, completed: sets.completedLessonIds.has(l.id) })), quiz: m.assessments[0] ? quiz(m.assessments[0]) : null })),
    finalExam: exams[0] ? quiz(exams[0]) : null,
    projects: projects.map((p) => ({ id: p.id, title: p.title, brief: p.brief, deliverables: p.deliverables, isFinal: p.isFinal, submitted: sets.submittedProjectIds.has(p.id) })),
  });
}));
