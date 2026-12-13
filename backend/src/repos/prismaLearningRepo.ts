import { prisma } from '../lib/prisma';
import type { LearningRepo } from '../services/learningService';
import { autoIssue } from '../services/certificateService';
import { prismaCertificateRepo } from './prismaCertificateRepo';

const lessonScope = (courseId: string) => ({ module: { courseId } });

export const prismaLearningRepo: LearningRepo = {
  findCourseBySlug: (slug) => prisma.course.findUnique({ where: { slug }, select: { id: true, slug: true, title: true, status: true } }),

  async getOutline(courseId) {
    const [modules, exams, projects] = await Promise.all([
      prisma.module.findMany({ where: { courseId, status: 'PUBLISHED' }, orderBy: { position: 'asc' },
        include: { lessons: { where: { status: 'PUBLISHED' }, orderBy: { position: 'asc' }, select: { id: true, title: true, position: true } }, assessments: { where: { status: 'PUBLISHED', isFinalExam: false }, select: { id: true } } } }),
      prisma.assessment.findMany({ where: { courseId, isFinalExam: true, status: 'PUBLISHED' }, select: { id: true } }),
      prisma.courseProject.findMany({ where: { courseId }, select: { id: true, isFinal: true } }),
    ]);
    return { modules: modules.map((m) => ({ id: m.id, title: m.title, position: m.position, lessons: m.lessons, quizIds: m.assessments.map((a) => a.id) })), finalExamIds: exams.map((e) => e.id), projects };
  },

  async findLesson(id) {
    const l = await prisma.lesson.findUnique({ where: { id }, select: { id: true, module: { select: { courseId: true } } } });
    return l ? { id: l.id, courseId: l.module.courseId } : null;
  },
  async findAssessment(id) {
    const a = await prisma.assessment.findUnique({ where: { id }, include: { questions: { orderBy: { position: 'asc' } } } });
    return a && { id: a.id, courseId: a.courseId, isFinalExam: a.isFinalExam, passMarkPercent: a.passMarkPercent, questions: a.questions.map((q) => ({ id: q.id, correctIndex: q.correctIndex, explanation: q.explanation, points: q.points })) };
  },
  findProject: (id) => prisma.courseProject.findUnique({ where: { id }, select: { id: true, courseId: true, isFinal: true } }),

  findEnrollment: (userId, courseId) => prisma.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } }),
  createEnrollment: (userId, courseId) => prisma.enrollment.create({ data: { userId, courseId } }),
  updateEnrollment: (id, patch) => prisma.enrollment.update({ where: { id }, data: { ...patch, lastActivityAt: new Date() } }),

  async getProgressSets(userId, courseId) {
    const [lessons, passed, subs] = await Promise.all([
      prisma.lessonProgress.findMany({ where: { userId, lesson: lessonScope(courseId) }, select: { lessonId: true } }),
      prisma.quizAttempt.findMany({ where: { userId, passed: true, assessment: { courseId } }, select: { assessmentId: true }, distinct: ['assessmentId'] }),
      prisma.projectSubmission.findMany({ where: { userId, project: { courseId } }, select: { projectId: true } }),
    ]);
    return { completedLessonIds: new Set(lessons.map((l) => l.lessonId)), passedAssessmentIds: new Set(passed.map((p) => p.assessmentId)), submittedProjectIds: new Set(subs.map((s) => s.projectId)) };
  },
  async addLessonProgress(userId, lessonId) {
    await prisma.lessonProgress.upsert({ where: { userId_lessonId: { userId, lessonId } }, create: { userId, lessonId }, update: {} });
  },
  async removeLessonProgress(userId, lessonId) { await prisma.lessonProgress.deleteMany({ where: { userId, lessonId } }); },
  async saveAttempt(a) {
    return (await prisma.quizAttempt.create({ data: { userId: a.userId, assessmentId: a.assessmentId, answers: a.answers as object, scorePercent: a.scorePercent, passed: a.passed }, select: { id: true } })).id;
  },
  async upsertSubmission(userId, projectId, data) {
    await prisma.projectSubmission.upsert({ where: { userId_projectId: { userId, projectId } }, create: { userId, projectId, ...data }, update: data });
  },
  async removeSubmission(userId, projectId) { await prisma.projectSubmission.deleteMany({ where: { userId, projectId } }); },
  async lastAttemptAt(userId, assessmentId) {
    return (await prisma.quizAttempt.findFirst({ where: { userId, assessmentId }, orderBy: { attemptedAt: 'desc' }, select: { attemptedAt: true } }))?.attemptedAt ?? null;
  },
  // Runs once when a course first reaches COMPLETED. Eligibility is re-checked inside; failures never break lesson or quiz saving.
  async onCourseCompleted(userId, courseId) { await autoIssue({ learning: prismaLearningRepo, certs: prismaCertificateRepo }, userId, courseId); },
};
