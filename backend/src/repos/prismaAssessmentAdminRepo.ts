import { prisma } from '../lib/prisma';
import { importAssessment } from './assessmentStore';
import type { AdminAssessment, AdminAssessmentSummary, AdminQuestion, AssessmentAdminRepo } from '../services/assessmentAdminService';

const standalone = { courseId: null, slug: { not: null } } as const; // course quizzes and final exams are edited in the course editor
type Q = { id: string; kind: 'SINGLE' | 'MULTIPLE' | 'SHORT'; prompt: string; codeSnippet: string | null; topic: string | null; options: string[]; correctIndex: number; correctIndexes: number[]; acceptedAnswers: string[]; explanation: string | null; points: number };
const question = (q: Q): AdminQuestion => ({ id: q.id, kind: q.kind, prompt: q.prompt, code: q.codeSnippet, topic: q.topic, options: q.options, correctIndex: q.correctIndex, correctIndexes: q.correctIndexes, acceptedAnswers: q.acceptedAnswers, explanation: q.explanation, points: q.points });

export const prismaAssessmentAdminRepo: AssessmentAdminRepo = {
  async list(): Promise<AdminAssessmentSummary[]> {
    const rows = await prisma.assessment.findMany({ where: standalone, orderBy: { title: 'asc' }, include: { _count: { select: { questions: true, attempts: true } } } });
    return rows.map((r) => ({ id: r.id, slug: r.slug!, title: r.title, skill: r.skillArea ?? '', status: r.status, estimatedMinutes: r.estimatedMinutes, passMarkPercent: r.passMarkPercent, questionCount: r._count.questions, attemptCount: r._count.attempts, relatedCourseSlug: r.relatedCourseSlug }));
  },
  async get(id): Promise<AdminAssessment | null> {
    const r = await prisma.assessment.findFirst({ where: { id, ...standalone }, include: { questions: { orderBy: { position: 'asc' } }, _count: { select: { attempts: true } } } });
    return r && { id: r.id, slug: r.slug!, title: r.title, skill: r.skillArea ?? '', description: r.description ?? '', estimatedMinutes: r.estimatedMinutes, passMarkPercent: r.passMarkPercent, relatedCourseSlug: r.relatedCourseSlug, status: r.status, questions: r.questions.map((q) => question(q as Q)), attemptCount: r._count.attempts };
  },
  async slugExists(slug) { return (await prisma.assessment.count({ where: { slug } })) > 0; },
  async courseSlugs() { return new Set((await prisma.course.findMany({ select: { slug: true } })).map((c) => c.slug)); },
  create: (content) => importAssessment(content),
  async update(id, meta, questions) {
    await prisma.$transaction(async (tx) => {
      await tx.assessment.update({ where: { id }, data: { title: meta.title, description: meta.description, skillArea: meta.skill, estimatedMinutes: meta.estimatedMinutes, passMarkPercent: meta.passMarkPercent, relatedCourseSlug: meta.relatedCourseSlug } });
      const mine = new Set((await tx.quizQuestion.findMany({ where: { assessmentId: id }, select: { id: true } })).map((q) => q.id)); const kept: string[] = [];
      for (const [i, q] of questions.entries()) {
        const data = { position: i + 1, kind: q.kind, prompt: q.prompt, codeSnippet: q.code, topic: q.topic, options: q.options, correctIndex: q.correctIndex, correctIndexes: q.correctIndexes, acceptedAnswers: q.acceptedAnswers, explanation: q.explanation, points: q.points };
        if (q.id && mine.has(q.id)) { await tx.quizQuestion.update({ where: { id: q.id }, data }); kept.push(q.id); } // an id from another assessment is ignored and the question is created fresh
        else kept.push((await tx.quizQuestion.create({ data: { ...data, assessmentId: id }, select: { id: true } })).id);
      }
      await tx.quizQuestion.deleteMany({ where: { assessmentId: id, id: { notIn: kept } } });
    }, { timeout: 30_000 });
  },
  async setStatus(id, status) { await prisma.assessment.update({ where: { id }, data: { status } }); },
  async remove(id) { await prisma.assessment.delete({ where: { id } }); },
};
