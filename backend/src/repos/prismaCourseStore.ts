// Saves and loads whole courses. Saving is one transaction that matches rows by id, so editing a course keeps
// student progress on lessons that still exist; only removed items are deleted.
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import type { CourseContent, QuizContent } from '../lib/courseSchema';
import { rowToContent, type CourseRow } from '../lib/courseMapper';
import { lessonSlug, matchIncoming } from '../lib/sync';

type Tx = Prisma.TransactionClient;
const json = (v: unknown) => v as Prisma.InputJsonValue;

async function syncQuiz(tx: Tx, courseId: string, moduleId: string | null, quiz: QuizContent | undefined) {
  const existing = await tx.assessment.findFirst({ where: { courseId, moduleId, isFinalExam: moduleId === null } });
  if (!quiz) { if (existing) await tx.assessment.delete({ where: { id: existing.id } }); return; }
  const data = { title: quiz.title, description: quiz.description, passMarkPercent: quiz.passMarkPercent, courseId, moduleId, isFinalExam: moduleId === null, position: 0 };
  const a = existing ? await tx.assessment.update({ where: { id: existing.id }, data }) : await tx.assessment.create({ data });
  const old = await tx.quizQuestion.findMany({ where: { assessmentId: a.id }, select: { id: true } });
  const { matches, toDelete } = matchIncoming(old.map((q) => q.id), quiz.questions);
  if (toDelete.length) await tx.quizQuestion.deleteMany({ where: { id: { in: toDelete } } });
  for (const { item: q, index, id } of matches) {
    const qd = { prompt: q.prompt, options: q.options, correctIndex: q.correctIndex, explanation: q.explanation, position: index + 1 };
    if (id) await tx.quizQuestion.update({ where: { id }, data: qd }); else await tx.quizQuestion.create({ data: { ...qd, assessmentId: a.id } });
  }
}

async function syncLessons(tx: Tx, moduleId: string, lessons: CourseContent['modules'][number]['lessons']) {
  const old = await tx.lesson.findMany({ where: { moduleId }, select: { id: true } });
  const { matches, toDelete } = matchIncoming(old.map((l) => l.id), lessons);
  if (toDelete.length) await tx.lesson.deleteMany({ where: { id: { in: toDelete } } });
  for (const { item: l, index, id } of matches) {
    const ld = { position: index + 1, slug: lessonSlug(index + 1, l.title), title: l.title, type: l.type, contentMarkdown: l.content, codeExamples: json(l.codeExamples),
      imageUrls: l.imageUrls, videoUrl: l.videoUrl, estimatedMinutes: l.estimatedMinutes, status: 'PUBLISHED' as const };
    const lesson = id ? await tx.lesson.update({ where: { id }, data: ld }) : await tx.lesson.create({ data: { ...ld, moduleId } });
    const oldEx = await tx.lessonExercise.findMany({ where: { lessonId: lesson.id }, select: { id: true } });
    const ex = matchIncoming(oldEx.map((e) => e.id), l.exercises);
    if (ex.toDelete.length) await tx.lessonExercise.deleteMany({ where: { id: { in: ex.toDelete } } });
    for (const { item: e, index: ei, id: eid } of ex.matches) {
      const ed = { position: ei + 1, prompt: e.prompt, starterCode: e.starterCode, solutionNote: e.solutionNote };
      if (eid) await tx.lessonExercise.update({ where: { id: eid }, data: ed }); else await tx.lessonExercise.create({ data: { ...ed, lessonId: lesson.id } });
    }
  }
}

export async function saveCourseContent(c: CourseContent, courseId?: string): Promise<string> {
  return prisma.$transaction(async (tx) => {
    const data = { slug: c.slug, title: c.title, pathKey: c.pathKey, category: c.category, summary: c.summary, overview: c.overview, objectives: c.objectives,
      prerequisites: c.prerequisites, difficulty: c.difficulty, estimatedHours: c.estimatedHours, coverImageUrl: c.coverImageUrl, badge: c.badge, status: c.status, passMarkPercent: c.passMarkPercent };
    const course = courseId ? await tx.course.update({ where: { id: courseId }, data }) : await tx.course.create({ data });

    const oldMods = await tx.module.findMany({ where: { courseId: course.id }, select: { id: true } });
    const { matches, toDelete } = matchIncoming(oldMods.map((m) => m.id), c.modules);
    if (toDelete.length) await tx.module.deleteMany({ where: { id: { in: toDelete } } });
    const modules: { id: string; title: string; summary: string | null; lessonTitles: string[] }[] = [];
    for (const { item: m, index, id } of matches) {
      const md = { title: m.title, summary: m.summary ?? null, position: index + 1, topics: m.lessons.map((l) => l.title) };
      const mod = id ? await tx.module.update({ where: { id }, data: md }) : await tx.module.create({ data: { ...md, courseId: course.id } });
      await syncLessons(tx, mod.id, m.lessons);
      await syncQuiz(tx, course.id, mod.id, m.quiz);
      modules.push({ id: mod.id, title: m.title, summary: m.summary ?? null, lessonTitles: md.topics });
    }
    await syncQuiz(tx, course.id, null, c.finalExam);

    const oldProj = await tx.courseProject.findMany({ where: { courseId: course.id }, select: { id: true } });
    const pm = matchIncoming(oldProj.map((p) => p.id), c.projects);
    if (pm.toDelete.length) await tx.courseProject.deleteMany({ where: { id: { in: pm.toDelete } } });
    for (const { item: p, index, id } of pm.matches) {
      const pd = { position: index + 1, title: p.title, brief: p.brief, deliverables: p.deliverables, isFinal: p.isFinal };
      if (id) await tx.courseProject.update({ where: { id }, data: pd }); else await tx.courseProject.create({ data: { ...pd, courseId: course.id } });
    }

    await tx.courseResource.deleteMany({ where: { courseId: course.id } });
    if (c.resources.length) await tx.courseResource.createMany({ data: c.resources.map((r) => ({ courseId: course.id, title: r.title, url: r.url, kind: r.kind })) });

    // The roadmap mirrors the modules: one stage per module, in order.
    const roadmap = await tx.roadmap.upsert({ where: { courseId: course.id }, create: { courseId: course.id, title: `${c.title} roadmap`, summary: c.roadmapSummary }, update: { title: `${c.title} roadmap`, summary: c.roadmapSummary } });
    await tx.roadmapStage.deleteMany({ where: { roadmapId: roadmap.id } });
    for (const [i, m] of modules.entries()) await tx.roadmapStage.create({ data: { roadmapId: roadmap.id, position: i + 1, title: m.title, summary: m.summary, topics: m.lessonTitles, moduleId: m.id } });
    return course.id;
  }, { timeout: 60_000, maxWait: 10_000 });
}

const quizInclude = { questions: true } as const;
const include = {
  roadmap: true,
  modules: { include: { lessons: { include: { exercises: true } }, assessments: { where: { isFinalExam: false }, include: quizInclude } } },
  assessments: { where: { isFinalExam: true, moduleId: null }, include: quizInclude },
  projects: true, resources: true,
} as const;

export async function loadCourse(where: { id: string } | { slug: string }): Promise<{ id: string; content: CourseContent } | null> {
  const row = await prisma.course.findUnique({ where, include });
  return row ? { id: row.id, content: rowToContent(row as unknown as CourseRow) } : null;
}

export const courseExists = async (slug: string) => !!(await prisma.course.findUnique({ where: { slug }, select: { id: true } }));
