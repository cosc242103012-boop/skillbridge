import type { AssessmentRec, CourseRef, EnrollmentRec, LearningRepo } from '../services/learningService';
import type { CourseOutline, ProgressSets } from '../lib/learning';

// m1: l1,l2 + quiz q1; m2: l3,l4 + quiz q2; final exam f1; mini project p1; final project p2.
export const OUTLINE: CourseOutline = {
  modules: [
    { id: 'm1', title: 'Basics', position: 0, quizIds: ['q1'], lessons: [{ id: 'l1', title: 'One', position: 0 }, { id: 'l2', title: 'Two', position: 1 }] },
    { id: 'm2', title: 'Next', position: 1, quizIds: ['q2'], lessons: [{ id: 'l3', title: 'Three', position: 0 }, { id: 'l4', title: 'Four', position: 1 }] },
  ],
  finalExamIds: ['f1'], projects: [{ id: 'p1', isFinal: false }, { id: 'p2', isFinal: true }],
};
const quiz = (id: string): AssessmentRec => ({ id, courseId: 'c1', passMarkPercent: 70, questions: [
  { id: `${id}-a`, correctIndex: 1 }, { id: `${id}-b`, correctIndex: 0 }] });

export class MemoryLearningRepo implements LearningRepo {
  courses: CourseRef[] = [{ id: 'c1', slug: 'web', title: 'Web', status: 'PUBLISHED' }, { id: 'c2', slug: 'draft', title: 'Draft', status: 'DRAFT' }];
  enrollments: EnrollmentRec[] = [];
  lessonDone = new Map<string, Set<string>>();
  attempts: { userId: string; assessmentId: string; passed: boolean; scorePercent: number }[] = [];
  subs = new Map<string, Set<string>>();
  private n = 0;
  async findCourseBySlug(slug: string) { return this.courses.find((c) => c.slug === slug) ?? null; }
  async getOutline() { return OUTLINE; }
  async findLesson(id: string) { return OUTLINE.modules.some((m) => m.lessons.some((l) => l.id === id)) ? { id, courseId: 'c1' } : null; }
  async findAssessment(id: string) { return ['q1', 'q2', 'f1'].includes(id) ? quiz(id) : null; }
  async findProject(id: string) { const p = OUTLINE.projects.find((x) => x.id === id); return p ? { id, courseId: 'c1', isFinal: p.isFinal } : null; }
  async findEnrollment(userId: string, courseId: string) { return this.enrollments.find((e) => e.userId === userId && e.courseId === courseId) ?? null; }
  async createEnrollment(userId: string, courseId: string) {
    const e: EnrollmentRec = { id: `e${++this.n}`, userId, courseId, status: 'ACTIVE', enrolledAt: new Date(), completedAt: null, lastLessonId: null };
    this.enrollments.push(e); return e;
  }
  async updateEnrollment(id: string, patch: Partial<EnrollmentRec>) { const e = this.enrollments.find((x) => x.id === id)!; Object.assign(e, patch); return e; }
  async getProgressSets(userId: string, _courseId?: string): Promise<ProgressSets> {
    return {
      completedLessonIds: new Set(this.lessonDone.get(userId) ?? []),
      passedAssessmentIds: new Set(this.attempts.filter((a) => a.userId === userId && a.passed).map((a) => a.assessmentId)),
      submittedProjectIds: new Set(this.subs.get(userId) ?? []),
    };
  }
  async addLessonProgress(u: string, l: string) { (this.lessonDone.get(u) ?? this.lessonDone.set(u, new Set()).get(u)!).add(l); }
  async removeLessonProgress(u: string, l: string) { this.lessonDone.get(u)?.delete(l); }
  async saveAttempt(a: { userId: string; assessmentId: string; scorePercent: number; passed: boolean }) { this.attempts.push(a); return `a${this.attempts.length}`; }
  async upsertSubmission(u: string, p: string) { (this.subs.get(u) ?? this.subs.set(u, new Set()).get(u)!).add(p); }
  async removeSubmission(u: string, p: string) { this.subs.get(u)?.delete(p); }
}
