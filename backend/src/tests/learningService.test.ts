import test from 'node:test';
import assert from 'node:assert/strict';
import { AppError } from '../lib/errors';
import { completeLesson, courseProgress, enroll, submitProject, submitQuiz, uncompleteLesson, unsubmitProject } from '../services/learningService';
import { MemoryLearningRepo } from './learningMemoryRepo';

const status = async (p: Promise<unknown>) => { try { await p; return 200; } catch (e) { return e instanceof AppError ? e.status : -1; } };
const right = [{ questionId: 'q1-a', selectedIndex: 1 }, { questionId: 'q1-b', selectedIndex: 0 }];
const pass = (id: string) => [{ questionId: `${id}-a`, selectedIndex: 1 }, { questionId: `${id}-b`, selectedIndex: 0 }];

test('enrollment: published only, idempotent, starts ACTIVE at 0%', async () => {
  const r = new MemoryLearningRepo();
  assert.equal(await status(enroll(r, 'u1', 'nope')), 404); assert.equal(await status(enroll(r, 'u1', 'draft')), 404);
  const a = await enroll(r, 'u1', 'web'); const b = await enroll(r, 'u1', 'web');
  assert.equal(a.enrollment.status, 'ACTIVE'); assert.equal(a.progress.percent, 0); assert.equal(a.next?.id, 'l1');
  assert.equal(a.enrollment.id, b.enrollment.id); assert.equal(r.enrollments.length, 1);
});
test('lesson completion needs enrollment, is saved, idempotent, and moves the resume pointer', async () => {
  const r = new MemoryLearningRepo();
  assert.equal(await status(completeLesson(r, 'u1', 'l1')), 403); assert.equal(await status(completeLesson(r, 'u1', 'ghost')), 404);
  await enroll(r, 'u1', 'web');
  const a = await completeLesson(r, 'u1', 'l1'); const b = await completeLesson(r, 'u1', 'l1');
  assert.equal(a.progress.doneLessons, 1); assert.equal(b.progress.doneLessons, 1); assert.equal(b.progress.percent, 25);
  assert.equal(b.enrollment.lastLessonId, 'l1'); assert.equal(b.next?.id, 'l2');
  assert.deepEqual([...(await r.getProgressSets('u1', 'c1')).completedLessonIds], ['l1']); // persisted in the repo
  assert.equal((await courseProgress(r, 'u1', 'web')).progress?.doneLessons, 1);
});
test('progress is per student', async () => {
  const r = new MemoryLearningRepo(); await enroll(r, 'u1', 'web'); await enroll(r, 'u2', 'web');
  await completeLesson(r, 'u1', 'l1');
  assert.equal((await courseProgress(r, 'u2', 'web')).progress?.doneLessons, 0);
  assert.equal((await courseProgress(r, 'u3', 'web')).enrollment, null);
});
test('resume after completing out of order', async () => {
  const r = new MemoryLearningRepo(); await enroll(r, 'u1', 'web');
  await completeLesson(r, 'u1', 'l3'); const x = await completeLesson(r, 'u1', 'l4');
  assert.equal(x.next?.id, 'l1'); // wraps to the earliest gap
  const y = await completeLesson(r, 'u1', 'l1'); assert.equal(y.next?.id, 'l2');
});
test('quizzes: grading, failed attempts do not count, enrollment required', async () => {
  const r = new MemoryLearningRepo();
  assert.equal(await status(submitQuiz(r, 'u1', 'q1', right)), 403); assert.equal(await status(submitQuiz(r, 'u1', 'nope', right)), 404);
  await enroll(r, 'u1', 'web');
  const bad = await submitQuiz(r, 'u1', 'q1', [{ questionId: 'q1-a', selectedIndex: 0 }]);
  assert.equal(bad.grade.passed, false); assert.equal(bad.progress!.requirements.quizzesRemaining, 3);
  const ok = await submitQuiz(r, 'u1', 'q1', right);
  assert.equal(ok.grade.scorePercent, 100); assert.equal(ok.progress!.requirements.quizzesRemaining, 2); assert.equal(r.attempts.length, 2);
});
test('full course completion, and it reverts when a requirement is undone', async () => {
  const r = new MemoryLearningRepo(); await enroll(r, 'u1', 'web');
  for (const l of ['l1', 'l2', 'l3', 'l4']) await completeLesson(r, 'u1', l);
  for (const q of ['q1', 'q2', 'f1']) await submitQuiz(r, 'u1', q, pass(q));
  const mid = await submitProject(r, 'u1', 'p1', { url: 'https://example.com' });
  assert.equal(mid.enrollment.status, 'ACTIVE'); // mini project does not complete the course
  const done = await submitProject(r, 'u1', 'p2', {});
  assert.equal(done.enrollment.status, 'COMPLETED'); assert.ok(done.enrollment.completedAt); assert.equal(done.progress.complete, true); assert.equal(done.next, null);
  const back = await uncompleteLesson(r, 'u1', 'l2');
  assert.equal(back.enrollment.status, 'ACTIVE'); assert.equal(back.enrollment.completedAt, null); assert.equal(back.next?.id, 'l2');
  await completeLesson(r, 'u1', 'l2'); assert.equal((await courseProgress(r, 'u1', 'web')).enrollment?.status, 'COMPLETED');
  assert.equal((await unsubmitProject(r, 'u1', 'p2')).enrollment.status, 'ACTIVE');
});
test('projects need enrollment and exist', async () => {
  const r = new MemoryLearningRepo();
  assert.equal(await status(submitProject(r, 'u1', 'p1', {})), 403); assert.equal(await status(submitProject(r, 'u1', 'zz', {})), 404);
});
