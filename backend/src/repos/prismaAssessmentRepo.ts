import { prisma } from '../lib/prisma';
import type { AssessmentRepo, AttemptRow, SkillAssessmentFull, SkillAssessmentSummary } from '../services/assessmentService';

const summary = (a: { id: string; slug: string | null; title: string; description: string | null; skillArea: string | null; estimatedMinutes: number; passMarkPercent: number; relatedCourseSlug: string | null }, count: number): SkillAssessmentSummary =>
  ({ id: a.id, slug: a.slug as string, title: a.title, description: a.description, skill: a.skillArea ?? a.title, estimatedMinutes: a.estimatedMinutes, passMarkPercent: a.passMarkPercent, relatedCourseSlug: a.relatedCourseSlug, questionCount: count });

const standalone = { courseId: null, slug: { not: null }, status: 'PUBLISHED' as const };

export const prismaAssessmentRepo: AssessmentRepo = {
  async listPublished() {
    const rows = await prisma.assessment.findMany({ where: standalone, orderBy: { title: 'asc' }, include: { _count: { select: { questions: true } } } });
    return rows.map((a) => summary(a, a._count.questions));
  },

  async findBySlug(slug): Promise<SkillAssessmentFull | null> {
    const a = await prisma.assessment.findFirst({ where: { ...standalone, slug }, include: { questions: { orderBy: { position: 'asc' } } } });
    if (!a) return null;
    return { ...summary(a, a.questions.length), questions: a.questions.map((q) => ({
      id: q.id, kind: q.kind, prompt: q.prompt, options: q.options, codeSnippet: q.codeSnippet, correctIndex: q.correctIndex, correctIndexes: q.correctIndexes,
      acceptedAnswers: q.acceptedAnswers, explanation: q.explanation, points: q.points, topic: q.topic })) };
  },

  async listAttempts(userId, opts = {}): Promise<AttemptRow[]> {
    const rows = await prisma.quizAttempt.findMany({
      where: { userId, ...(opts.assessmentId && { assessmentId: opts.assessmentId }) }, orderBy: { attemptedAt: 'desc' }, take: opts.limit ?? 100,
      include: { assessment: { select: { id: true, slug: true, title: true, isFinalExam: true, courseId: true, course: { select: { slug: true, title: true } } } } },
    });
    return rows.map((r) => ({
      id: r.id, assessmentId: r.assessmentId, assessmentSlug: r.assessment.slug, title: r.assessment.title,
      kind: r.assessment.courseId ? (r.assessment.isFinalExam ? 'final-exam' : 'stage-quiz') : 'skill',
      courseSlug: r.assessment.course?.slug ?? null, courseTitle: r.assessment.course?.title ?? null,
      scorePercent: r.scorePercent, passed: r.passed, skillLevel: r.skillLevel, attemptedAt: r.attemptedAt,
    }));
  },

  async saveAttempt(a) {
    return prisma.quizAttempt.create({
      data: { userId: a.userId, assessmentId: a.assessmentId, answers: a.answers as object, scorePercent: a.scorePercent, passed: a.passed, details: a.details as object, skillLevel: a.skillLevel },
      select: { id: true, attemptedAt: true },
    });
  },

  async getSkill(userId, skill) {
    const row = await prisma.studentSkill.findFirst({ where: { studentProfile: { userId }, skill: { name: skill } }, include: { skill: true } });
    return row && { skill: row.skill.name, level: row.level, scorePercent: row.scorePercent };
  },
  async listSkills(userId) {
    const rows = await prisma.studentSkill.findMany({ where: { studentProfile: { userId }, source: 'assessment' }, include: { skill: true }, orderBy: { level: 'desc' } });
    return rows.map((r) => ({ skill: r.skill.name, level: r.level, scorePercent: r.scorePercent }));
  },
  async saveSkill(userId, skillName, level, scorePercent) {
    const profile = await prisma.studentProfile.upsert({ where: { userId }, create: { userId }, update: {}, select: { id: true } });
    const skill = await prisma.skill.upsert({ where: { name: skillName }, create: { name: skillName }, update: {}, select: { id: true } });
    await prisma.studentSkill.upsert({
      where: { studentProfileId_skillId: { studentProfileId: profile.id, skillId: skill.id } },
      create: { studentProfileId: profile.id, skillId: skill.id, level, source: 'assessment', scorePercent },
      update: { level, source: 'assessment', scorePercent },
    });
  },
  async notify(userId, n) { await prisma.notification.create({ data: { userId, type: n.type, title: n.title, body: n.body, link: n.link } }); },
};
