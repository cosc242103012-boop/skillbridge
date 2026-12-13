import { Router } from 'express';
import { z } from 'zod';
import { auth } from '../container';
import { prisma } from '../lib/prisma';
import { wrap } from '../lib/http';
import { AppError } from '../lib/errors';
import { courseContentSchema } from '../lib/courseSchema';
import { describeIssues } from '../lib/courseIssues';
import { loadCourse, saveCourseContent } from '../repos/prismaCourseStore';

export const adminCoursesRouter = Router();
adminCoursesRouter.use(auth.requireAuth, auth.requireRole('ADMIN'));

const idParam = z.string().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/);
const pid = (v: unknown) => { const r = idParam.safeParse(v); if (!r.success) throw new AppError(400, 'Invalid id.'); return r.data; };

function parseCourse(body: unknown) {
  const r = courseContentSchema.safeParse(body);
  if (!r.success) throw new AppError(400, `Course content is not valid: ${describeIssues(r.error.issues).join('; ')}`);
  return r.data;
}

async function assertSlugFree(slug: string, exceptId?: string) {
  const other = await prisma.course.findFirst({ where: { slug, ...(exceptId && { NOT: { id: exceptId } }) }, select: { id: true } });
  if (other) throw new AppError(409, 'A course with this slug already exists.', { slug: ['Choose a different slug.'] });
}

adminCoursesRouter.get('/', wrap(async (_req, res) => {
  const rows = await prisma.course.findMany({ orderBy: { title: 'asc' }, include: { modules: { select: { _count: { select: { lessons: true } } } }, _count: { select: { enrollments: true, certificates: true } } } });
  res.json({ courses: rows.map((c) => ({ id: c.id, slug: c.slug, title: c.title, category: c.category, difficulty: c.difficulty, status: c.status, updatedAt: c.updatedAt,
    modules: c.modules.length, lessons: c.modules.reduce((n, m) => n + m._count.lessons, 0), enrollments: c._count.enrollments, certificates: c._count.certificates })) });
}));

adminCoursesRouter.get('/:id', wrap(async (req, res) => {
  const found = await loadCourse({ id: pid(req.params.id) });
  if (!found) throw new AppError(404, 'Course not found.');
  res.json({ id: found.id, content: found.content });
}));

adminCoursesRouter.post('/', wrap(async (req, res) => {
  const content = parseCourse(req.body);
  await assertSlugFree(content.slug);
  res.status(201).json({ id: await saveCourseContent(content) });
}));

adminCoursesRouter.put('/:id', wrap(async (req, res) => {
  const id = pid(req.params.id);
  if (!(await prisma.course.findUnique({ where: { id }, select: { id: true } }))) throw new AppError(404, 'Course not found.');
  const content = parseCourse(req.body);
  await assertSlugFree(content.slug, id);
  await saveCourseContent(content, id);
  res.json({ id });
}));

adminCoursesRouter.patch('/:id/status', wrap(async (req, res) => {
  const { status } = z.object({ status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']) }).strict().parse(req.body);
  const c = await prisma.course.update({ where: { id: pid(req.params.id) }, data: { status }, select: { id: true, status: true } }).catch(() => null);
  if (!c) throw new AppError(404, 'Course not found.');
  res.json({ course: c });
}));

// A course with enrollments or certificates is archived, never deleted, so student records are preserved.
adminCoursesRouter.delete('/:id', wrap(async (req, res) => {
  const id = pid(req.params.id);
  const c = await prisma.course.findUnique({ where: { id }, include: { _count: { select: { enrollments: true, certificates: true } } } });
  if (!c) throw new AppError(404, 'Course not found.');
  if (c._count.enrollments || c._count.certificates) throw new AppError(409, 'This course has enrollments or certificates. Archive it instead of deleting it.');
  await prisma.course.delete({ where: { id } });
  res.json({ ok: true });
}));
