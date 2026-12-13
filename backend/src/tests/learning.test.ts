import test from 'node:test';
import assert from 'node:assert/strict';
import { computeProgress, gradeQuiz, neighbours, nextLesson, planChanges, type ProgressSets } from '../lib/learning';
import { OUTLINE } from './learningMemoryRepo';

const sets = (l: string[] = [], q: string[] = [], p: string[] = []): ProgressSets => ({ completedLessonIds: new Set(l), passedAssessmentIds: new Set(q), submittedProjectIds: new Set(p) });

test('progress percent, stage status and requirements', () => {
  const p = computeProgress(OUTLINE, sets(['l1', 'l2', 'l3']));
  assert.equal(p.percent, 75); assert.equal(p.doneLessons, 3); assert.equal(p.totalLessons, 4);
  assert.equal(p.stages[0].status, 'in-progress'); // lessons done but quiz q1 not passed yet
  assert.equal(p.stages[1].status, 'in-progress'); assert.equal(p.complete, false);
  assert.deepEqual(p.requirements, { lessonsRemaining: 1, quizzesRemaining: 3, finalProjectPending: true });
  assert.equal(computeProgress(OUTLINE, sets(['l1', 'l2'], ['q1'])).stages[0].status, 'complete');
  assert.equal(computeProgress(OUTLINE, sets()).stages[0].status, 'not-started');
});
test('course completes only when lessons, all quizzes and the final project are done', () => {
  const lessons = ['l1', 'l2', 'l3', 'l4'], quizzes = ['q1', 'q2', 'f1'];
  assert.equal(computeProgress(OUTLINE, sets(lessons, quizzes, ['p1'])).complete, false); // final project missing (mini project alone is not enough)
  assert.equal(computeProgress(OUTLINE, sets(lessons, ['q1', 'q2'], ['p2'])).complete, false); // final exam missing
  assert.equal(computeProgress(OUTLINE, sets(['l1', 'l2', 'l3'], quizzes, ['p2'])).complete, false);
  assert.equal(computeProgress(OUTLINE, sets(lessons, quizzes, ['p2'])).complete, true);
});
test('resume: next unfinished lesson after the last one touched, wrapping to earlier gaps', () => {
  assert.equal(nextLesson(OUTLINE, new Set())?.id, 'l1');
  assert.equal(nextLesson(OUTLINE, new Set(['l1']), 'l1')?.id, 'l2');
  assert.equal(nextLesson(OUTLINE, new Set(['l1', 'l3']), 'l3')?.id, 'l4');
  assert.equal(nextLesson(OUTLINE, new Set(['l2', 'l3', 'l4']), 'l4')?.id, 'l1'); // wraps back to the gap
  assert.equal(nextLesson(OUTLINE, new Set(['l1', 'l2', 'l3', 'l4']), 'l4'), null);
  assert.equal(nextLesson(OUTLINE, new Set(['l1']), 'gone')?.id, 'l2'); // unknown last lesson falls back safely
});
test('neighbours give previous and next lessons across modules', () => {
  assert.deepEqual([neighbours(OUTLINE, 'l1').prev, neighbours(OUTLINE, 'l2').next?.id, neighbours(OUTLINE, 'l4').next], [null, 'l3', null]);
});
const Q = [{ id: 'a', correctIndex: 1, explanation: 'x' }, { id: 'b', correctIndex: 0 }, { id: 'c', correctIndex: 2 }];
test('quiz grading: score, pass mark, unanswered, out-of-range and unknown ids', () => {
  const g = gradeQuiz(Q, [{ questionId: 'a', selectedIndex: 1 }, { questionId: 'b', selectedIndex: 0 }, { questionId: 'c', selectedIndex: 0 }], 60);
  assert.equal(g.scorePercent, 67); assert.equal(g.passed, true); assert.equal(g.results[2].correct, false); assert.equal(g.results[0].explanation, 'x');
  const h = gradeQuiz(Q, [{ questionId: 'a', selectedIndex: 99 }, { questionId: 'zzz', selectedIndex: 0 }], 50);
  assert.equal(h.scorePercent, 0); assert.equal(h.passed, false); assert.equal(h.results[1].selectedIndex, null);
  assert.equal(gradeQuiz(Q, Q.map((q) => ({ questionId: q.id, selectedIndex: q.correctIndex })), 100).passed, true);
  assert.equal(gradeQuiz([], [], 70).scorePercent, 0);
});
test('planChanges: update known ids, create new or forged ids, delete missing, ignore duplicates', () => {
  const r = planChanges(['a', 'b', 'c'], [{ id: 'a', n: 1 }, { n: 2 }, { id: 'forged', n: 3 }, { id: 'a', n: 4 }, { id: 'c', n: 5 }]);
  assert.deepEqual(r.toUpdate.map((x) => x.id), ['a', 'c']); assert.equal(r.toCreate.length, 3); assert.ok(r.toCreate.every((x) => x.id === undefined));
  assert.deepEqual(r.toDelete, ['b']);
});
