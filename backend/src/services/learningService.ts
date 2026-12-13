// Learning workflows (enroll, complete lessons, quizzes, projects) independent of Express/Prisma so they can be tested in memory.
import { AppError } from '../lib/errors';
import { computeProgress, gradeQuiz, nextLesson, type CourseOutline, type GradeQuestion, type ProgressSets } from '../lib/learning';

export interface CourseRef { id: string; slug: string; title: string; status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' }
export interface EnrollmentRec { id: string; userId: string; courseId: string; status: 'ACTIVE' | 'COMPLETED' | 'DROPPED'; enrolledAt: Date; completedAt: Date | null; lastLessonId: string | null }
export interface AssessmentRec { id: string; courseId: string | null; passMarkPercent: number; questions: GradeQuestion[]; isFinalExam?: boolean }

// After a final-exam attempt the student must wait before retrying, so the exam cannot be brute-forced.
export const FINAL_EXAM_COOLDOWN_MS = 5 * 60 * 1000;

export interface LearningRepo {
  findCourseBySlug(slug: string): Promise<CourseRef | null>;
  getOutline(courseId: string): Promise<CourseOutline>;
  findLesson(id: string): Promise<{ id: string; courseId: string } | null>;
  findAssessment(id: string): Promise<AssessmentRec | null>;
  findProject(id: string): Promise<{ id: string; courseId: string; isFinal: boolean } | null>;
  findEnrollment(userId: string, courseId: string): Promise<EnrollmentRec | null>;
  createEnrollment(userId: string, courseId: string): Promise<EnrollmentRec>;
  updateEnrollment(id: string, patch: Partial<Pick<EnrollmentRec, 'status' | 'completedAt' | 'lastLessonId'>>): Promise<EnrollmentRec>;
  getProgressSets(userId: string, courseId: string): Promise<ProgressSets>;
  addLessonProgress(userId: string, lessonId: string): Promise<void>;
  removeLessonProgress(userId: string, lessonId: string): Promise<void>;
  saveAttempt(a: { userId: string; assessmentId: string; answers: unknown; scorePercent: number; passed: boolean }): Promise<string>;
  upsertSubmission(userId: string, projectId: string, data: { url: string | null; notes: string | null }): Promise<void>;
  removeSubmission(userId: string, projectId: string): Promise<void>;
  /** Time of the student's latest attempt at this assessment (used for the final-exam cooldown). */
  lastAttemptAt?(userId: string, assessmentId: string): Promise<Date | null>;
  /** Called once when an enrollment first reaches COMPLETED; the database layer issues the certificate here. */
  onCourseCompleted?(userId: string, courseId: string, completedAt: Date): Promise<void>;
}

async function requireEnrollment(repo: LearningRepo, userId: string, courseId: string): Promise<EnrollmentRec> {
  const e = await repo.findEnrollment(userId, courseId);
  if (!e || e.status === 'DROPPED') throw new AppError(403, 'Enroll in this course to continue.');
  return e;
}

// Recomputes progress and moves the enrollment between ACTIVE and COMPLETED as requirements are met or undone.
async function refresh(repo: LearningRepo, courseId: string, enrollment: EnrollmentRec, now: Date) {
  const [outline, sets] = await Promise.all([repo.getOutline(courseId), repo.getProgressSets(enrollment.userId, courseId)]);
  const progress = computeProgress(outline, sets);
  let e = enrollment;
  if (progress.complete && e.status !== 'COMPLETED') {
    e = await repo.updateEnrollment(e.id, { status: 'COMPLETED', completedAt: now });
    await repo.onCourseCompleted?.(e.userId, courseId, now);
  }
  else if (!progress.complete && e.status === 'COMPLETED') e = await repo.updateEnrollment(e.id, { status: 'ACTIVE', completedAt: null });
  return { enrollment: e, progress, next: nextLesson(outline, sets.completedLessonIds, e.lastLessonId) };
}

export async function enroll(repo: LearningRepo, userId: string, slug: string, now = new Date()) {
  const course = await repo.findCourseBySlug(slug);
  if (!course || course.status !== 'PUBLISHED') throw new AppError(404, 'Course not found.');
  let e = await repo.findEnrollment(userId, course.id);
  if (!e) e = await repo.createEnrollment(userId, course.id);
  else if (e.status === 'DROPPED') e = await repo.updateEnrollment(e.id, { status: 'ACTIVE', completedAt: null });
  return { course, ...(await refresh(repo, course.id, e, now)) };
}

export async function courseProgress(repo: LearningRepo, userId: string, slug: string, now = new Date()) {
  const course = await repo.findCourseBySlug(slug);
  if (!course) throw new AppError(404, 'Course not found.');
  const e = await repo.findEnrollment(userId, course.id);
  return e && e.status !== 'DROPPED' ? { course, ...(await refresh(repo, course.id, e, now)) } : { course, enrollment: null, progress: null, next: null };
}

export async function completeLesson(repo: LearningRepo, userId: string, lessonId: string, now = new Date()) {
  const lesson = await repo.findLesson(lessonId);
  if (!lesson) throw new AppError(404, 'Lesson not found.');
  const e = await requireEnrollment(repo, userId, lesson.courseId);
  await repo.addLessonProgress(userId, lessonId); // idempotent
  const updated = await repo.updateEnrollment(e.id, { lastLessonId: lessonId });
  return refresh(repo, lesson.courseId, updated, now);
}

export async function uncompleteLesson(repo: LearningRepo, userId: string, lessonId: string, now = new Date()) {
  const lesson = await repo.findLesson(lessonId);
  if (!lesson) throw new AppError(404, 'Lesson not found.');
  const e = await requireEnrollment(repo, userId, lesson.courseId);
  await repo.removeLessonProgress(userId, lessonId);
  return refresh(repo, lesson.courseId, e, now);
}

export async function submitQuiz(repo: LearningRepo, userId: string, assessmentId: string, answers: { questionId: string; selectedIndex: number }[], now = new Date()) {
  const a = await repo.findAssessment(assessmentId);
  // Standalone skill assessments have their own service (multiple question types); this path is for course quizzes only.
  if (!a || !a.courseId) throw new AppError(404, 'Quiz not found.');
  const e = await requireEnrollment(repo, userId, a.courseId);
  if (a.isFinalExam && repo.lastAttemptAt) {
    const last = await repo.lastAttemptAt(userId, assessmentId);
    const wait = last ? last.getTime() + FINAL_EXAM_COOLDOWN_MS - now.getTime() : 0;
    if (wait > 0) throw new AppError(429, `Please wait ${Math.ceil(wait / 60000)} more minute(s) before retrying the final exam. Use the time to review the lessons.`);
  }
  const graded = gradeQuiz(a.questions, answers, a.passMarkPercent);
  // After a failed final exam, correct answers and per-question results are not revealed, so retries cannot be used to learn the answers.
  const answersHidden = !!a.isFinalExam && !graded.passed;
  const grade = answersHidden ? { ...graded, results: [] } : graded;
  const attemptId = await repo.saveAttempt({ userId, assessmentId, answers, scorePercent: graded.scorePercent, passed: graded.passed });
  return { attemptId, grade, answersHidden, passMarkPercent: a.passMarkPercent, ...(await refresh(repo, a.courseId, e, now)) };
}

export async function submitProject(repo: LearningRepo, userId: string, projectId: string, data: { url?: string | null; notes?: string | null }, now = new Date()) {
  const p = await repo.findProject(projectId);
  if (!p) throw new AppError(404, 'Project not found.');
  const e = await requireEnrollment(repo, userId, p.courseId);
  await repo.upsertSubmission(userId, projectId, { url: data.url ?? null, notes: data.notes ?? null });
  return refresh(repo, p.courseId, e, now);
}

export async function unsubmitProject(repo: LearningRepo, userId: string, projectId: string, now = new Date()) {
  const p = await repo.findProject(projectId);
  if (!p) throw new AppError(404, 'Project not found.');
  const e = await requireEnrollment(repo, userId, p.courseId);
  await repo.removeSubmission(userId, projectId);
  return refresh(repo, p.courseId, e, now);
}
