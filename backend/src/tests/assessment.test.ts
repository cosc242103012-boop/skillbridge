import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeAssessment, gradeQuestion, levelFromScore, normalizeAnswer, publicQuestion, type AQuestion } from '../lib/assessment';

const single: AQuestion = { id: 's', kind: 'SINGLE', correctIndex: 2, topic: 'A', explanation: 'why' };
const multi: AQuestion = { id: 'm', kind: 'MULTIPLE', correctIndex: 0, correctIndexes: [0, 2, 3], topic: 'B' };
const short: AQuestion = { id: 'x', kind: 'SHORT', correctIndex: 0, acceptedAnswers: ['22', '"22"'], topic: 'B', points: 2 };

test('SINGLE: only the exact option scores; unanswered scores 0', () => {
  assert.equal(gradeQuestion(single, { questionId: 's', selectedIndex: 2 }).correct, true);
  assert.equal(gradeQuestion(single, { questionId: 's', selectedIndex: 1 }).earned, 0);
  assert.equal(gradeQuestion(single, undefined).earned, 0);
  assert.equal(gradeQuestion(single, { questionId: 's', selectedIndex: null }).selectedIndex, null);
});
test('MULTIPLE: exact set is full marks; partial credit; wrong picks cancel right ones; never negative', () => {
  const g = (sel: number[]) => gradeQuestion(multi, { questionId: 'm', selectedIndexes: sel });
  assert.equal(g([0, 2, 3]).earned, 1); assert.equal(g([0, 2, 3]).correct, true);
  assert.equal(g([3, 2, 0, 0]).correct, true, 'duplicates are ignored');
  assert.equal(g([0, 2]).earned, Math.round((2 / 3) * 100) / 100); assert.equal(g([0, 2]).correct, false);
  assert.equal(g([0, 1]).earned, Math.round((1 - 1) / 3 * 100) / 100);
  assert.equal(g([1]).earned, 0); assert.equal(g([1, 4, 5]).earned, 0);
  assert.equal(g([0, 2, 3, 1]).correct, false, 'an extra wrong option makes it not fully correct');
  assert.equal(g([]).earned, 0);
});
test('SHORT: ignores case, spaces and wrapping backticks; empty or wrong text scores 0', () => {
  const t = (text: string | null) => gradeQuestion(short, { questionId: 'x', text });
  assert.equal(t('22').correct, true); assert.equal(t(' "22" ').correct, true); assert.equal(t('`22`').correct, true);
  assert.equal(t('2 2').correct, true, 'whitespace is ignored'); assert.equal(t('23').correct, false); assert.equal(t('').correct, false); assert.equal(t(null).earned, 0);
  assert.equal(t('22').earned, 2, 'worth its points');
  assert.equal(normalizeAnswer('  SELECT *  FROM Users '), 'select*fromusers');
});
test('assessment total: points, rounding, topic breakdown and weak topics', () => {
  const g = gradeAssessment([single, multi, short], [{ questionId: 's', selectedIndex: 2 }, { questionId: 'm', selectedIndexes: [0, 2] }, { questionId: 'x', text: '99' }], 60);
  assert.equal(g.total, 4); assert.equal(g.earned, 1.67); assert.equal(g.scorePercent, 42); assert.equal(g.passed, false);
  assert.deepEqual(g.topics.map((t) => [t.topic, t.percent]), [['A', 100], ['B', 22]]);
  assert.deepEqual(g.weakTopics, ['B']); assert.equal(g.level.level, 2);
});
test('perfect and empty submissions; unknown question ids ignored; last answer wins', () => {
  const qs = [single, short];
  assert.equal(gradeAssessment(qs, [{ questionId: 's', selectedIndex: 2 }, { questionId: 'x', text: '22' }], 70).scorePercent, 100);
  const none = gradeAssessment(qs, [], 70); assert.equal(none.scorePercent, 0); assert.equal(none.level.name, 'Novice');
  assert.equal(gradeAssessment(qs, [{ questionId: 'nope', selectedIndex: 0 }, { questionId: 's', selectedIndex: 0 }, { questionId: 's', selectedIndex: 2 }], 1).results[0].correct, true);
  assert.equal(gradeAssessment([], [], 50).scorePercent, 0);
});
test('pass mark boundary is inclusive', () => {
  const qs = Array.from({ length: 10 }, (_, i): AQuestion => ({ id: `q${i}`, kind: 'SINGLE', correctIndex: 0 }));
  const ans = (n: number) => qs.slice(0, n).map((q) => ({ questionId: q.id, selectedIndex: 0 }));
  assert.equal(gradeAssessment(qs, ans(6), 60).passed, true); assert.equal(gradeAssessment(qs, ans(5), 60).passed, false);
});
test('skill levels at every boundary', () => {
  const cases: [number, number][] = [[0, 1], [39, 1], [40, 2], [54, 2], [55, 3], [69, 3], [70, 4], [84, 4], [85, 5], [100, 5], [-5, 1], [140, 5]];
  for (const [p, l] of cases) assert.equal(levelFromScore(p).level, l, `${p}%`);
  assert.deepEqual(levelFromScore(72), { level: 4, name: 'Advanced' });
});
test('publicQuestion removes every field that would reveal the answer', () => {
  const pub = publicQuestion({ id: 'q', prompt: 'p', options: ['a'], correctIndex: 1, correctIndexes: [1], acceptedAnswers: ['x'], explanation: 'e', topic: 't' });
  assert.deepEqual(Object.keys(pub).sort(), ['id', 'options', 'prompt']);
});
