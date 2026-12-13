// An in-memory LearningRepo built from real course content, so tests can walk a whole course.
import type { CourseContent } from '../lib/courseSchema';
import type { CourseOutline, ProgressSets } from '../lib/learning';
import type { AssessmentRec, EnrollmentRec, LearningRepo } from '../services/learningService';

export function contentRepo(c: CourseContent) {
  const clock = { now: new Date() }; // tests move this to simulate time passing between attempts
  const lastAttempt = new Map<string, Date>();
  const lessons = c.modules.flatMap((m, mi) => m.lessons.map((_, li) => `l${mi + 1}-${li + 1}`));
  const quizzes = new Map<string, AssessmentRec>();
  const outline: CourseOutline = {
    modules: c.modules.map((m, mi) => {
      const qid = m.quiz ? `q${mi + 1}` : null;
      if (m.quiz && qid) quizzes.set(qid, { id: qid, courseId: 'c1', isFinalExam: false, passMarkPercent: m.quiz.passMarkPercent, questions: m.quiz.questions.map((q, i) => ({ id: `${qid}-${i}`, correctIndex: q.correctIndex })) });
      return { id: `m${mi + 1}`, title: m.title, position: mi + 1, quizIds: qid ? [qid] : [], lessons: m.lessons.map((l, li) => ({ id: `l${mi + 1}-${li + 1}`, title: l.title, position: li + 1 })) };
    }),
    finalExamIds: c.finalExam ? ['exam'] : [],
    projects: c.projects.map((p, i) => ({ id: `p${i + 1}`, isFinal: p.isFinal })),
  };
  if (c.finalExam) quizzes.set('exam', { id: 'exam', courseId: 'c1', isFinalExam: true, passMarkPercent: c.finalExam.passMarkPercent, questions: c.finalExam.questions.map((q, i) => ({ id: `exam-${i}`, correctIndex: q.correctIndex })) });

  const done = new Set<string>(), passed = new Set<string>(), subs = new Set<string>();
  let enrollment: EnrollmentRec | null = null;
  const repo: LearningRepo = {
    findCourseBySlug: async (slug) => (slug === c.slug ? { id: 'c1', slug: c.slug, title: c.title, status: 'PUBLISHED' } : null),
    getOutline: async () => outline,
    findLesson: async (id) => (lessons.includes(id) ? { id, courseId: 'c1' } : null),
    findAssessment: async (id) => quizzes.get(id) ?? null,
    findProject: async (id) => { const p = outline.projects.find((x) => x.id === id); return p ? { id, courseId: 'c1', isFinal: p.isFinal } : null; },
    findEnrollment: async (userId) => (enrollment && enrollment.userId === userId ? enrollment : null),
    createEnrollment: async (userId, courseId) => (enrollment = { id: 'e1', userId, courseId, status: 'ACTIVE', enrolledAt: new Date(), completedAt: null, lastLessonId: null }),
    updateEnrollment: async (_id, patch) => Object.assign(enrollment!, patch),
    getProgressSets: async (): Promise<ProgressSets> => ({ completedLessonIds: new Set(done), passedAssessmentIds: new Set(passed), submittedProjectIds: new Set(subs) }),
    addLessonProgress: async (_u, l) => { done.add(l); },
    removeLessonProgress: async (_u, l) => { done.delete(l); },
    saveAttempt: async (a) => { lastAttempt.set(a.assessmentId, new Date(clock.now)); if (a.passed) passed.add(a.assessmentId); return 'a1'; },
    lastAttemptAt: async (_u, id) => lastAttempt.get(id) ?? null,
    upsertSubmission: async (_u, p) => { subs.add(p); },
    removeSubmission: async (_u, p) => { subs.delete(p); },
  };
  return { repo, lessons, quizzes, outline, clock };
}
