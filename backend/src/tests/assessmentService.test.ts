import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { assessmentContentSchema } from '../lib/assessmentSchema';
import { parseAssessmentText } from '../lib/assessmentText';
import { normalizeAnswer } from '../lib/assessment';
import { attemptHistory, getAssessmentForTaking, listAssessments, submitAssessment } from '../services/assessmentService';
import { COURSE_DIR } from './contentHelpers';
import { allWrong, ASSESSMENT_SLUGS, loadAssessment, perfect, toFull } from './assessmentHelpers';
import { MemAssessments } from './phase5Memory';

const all = () => new MemAssessments(ASSESSMENT_SLUGS.map((s) => toFull(loadAssessment(s))));

test('content: 8 skill assessments with all three question kinds, topics and explanations', () => {
  const courses = new Set(fs.readdirSync(COURSE_DIR).map((f) => f.replace('.json', '')));
  for (const slug of ASSESSMENT_SLUGS) {
    const a = loadAssessment(slug);
    assert.equal(a.questions.length, 10, slug);
    const kinds = a.questions.reduce<Record<string, number>>((n, q) => ({ ...n, [q.kind]: (n[q.kind] ?? 0) + 1 }), {});
    assert.deepEqual(kinds, { SINGLE: 7, MULTIPLE: 1, SHORT: 2 }, slug);
    assert.ok(a.relatedCourseSlug && courses.has(a.relatedCourseSlug), `${slug} recommends a real course`);
    assert.ok(new Set(a.questions.map((q) => q.topic)).size >= 3, `${slug} has 3+ topics`);
    assert.equal(new Set(a.questions.map((q) => `${q.prompt}|${q.code ?? ''}`)).size, 10, `${slug} has no duplicate questions (prompt plus code)`);
    for (const q of a.questions) {
      assert.ok(q.explanation, `${slug}: "${q.prompt}" has an explanation`);
      if (q.kind === 'SHORT') assert.ok(q.acceptedAnswers.every((x) => normalizeAnswer(x).length > 0));
      if (q.kind === 'SINGLE') assert.equal(q.correctIndexes.length, 1);
    }
  }
});
test('parser and schema reject broken questions with a clear message', () => {
  const bad = (body: string) => assessmentContentSchema.safeParse(parseAssessmentText(`:::assessment\nslug: t\ntitle: Test title\nskill: Test\ndescription: A test description here\n:::questions\n${body}`, 'x'));
  assert.equal(bad(Array(5).fill('Q: Pick one please\n- a\n- b').join('\n')).success, false, 'no correct option');
  assert.equal(bad(Array(5).fill('QM: Pick several\n* a\n- b\n- c').join('\n')).success, false, 'multiple needs 2+ correct');
  assert.equal(bad(Array(5).fill('QS: Type it\n> why').join('\n')).success, false, 'short needs an accepted answer');
  assert.equal(bad(Array(5).fill('Q: Pick one please\n* a\n- b').join('\n')).success, true);
  assert.throws(() => parseAssessmentText(':::questions\n- orphan option', 'f'), /expected "T:"/);
});

test('list: shows all 8 with no attempts yet', async () => {
  const r = await listAssessments(all(), 'u1');
  assert.equal(r.assessments.length, 8); assert.ok(r.assessments.every((a) => a.attempts === 0 && a.bestScore === null && !a.passed)); assert.deepEqual(r.skills, []);
});
test('taking an assessment never exposes correct answers, accepted answers, explanations or topics', async () => {
  const repo = all();
  for (const slug of ASSESSMENT_SLUGS) {
    const t = await getAssessmentForTaking(repo, 'u1', slug);
    const json = JSON.stringify(t);
    for (const bad of ['correctIndex', 'correctIndexes', 'acceptedAnswers', 'explanation', 'topic']) assert.ok(!json.includes(`"${bad}"`), `${slug} leaks ${bad}`);
    const full = loadAssessment(slug);
    for (const q of full.questions) { if (q.explanation) assert.ok(!json.includes(q.explanation), `${slug} leaks an explanation`); }
    assert.equal(t.questions.length, 10);
  }
});
test('a perfect submission on every real assessment scores 100%, passes, is Expert, and saves the skill', async () => {
  const repo = all();
  for (const a of repo.items) {
    const r = await submitAssessment(repo, 'u1', a.slug, perfect(a));
    assert.equal(r.grade.scorePercent, 100, a.slug); assert.ok(r.grade.passed); assert.equal(r.skill.level, 5); assert.equal(r.skill.levelName, 'Expert');
    assert.equal(r.recommendedCourseSlug, null, 'no course suggested for an Expert');
    assert.equal(r.grade.results.length, 10); assert.ok(r.grade.results.every((x) => x.correct));
  }
  assert.equal((await repo.listSkills('u1')).length, 8); assert.equal(repo.notes.length, 8, 'one pass notification per assessment');
});
test('an all-wrong submission scores 0%, fails, is Novice, and recommends the related course', async () => {
  const repo = all(); const a = repo.items[1];
  const r = await submitAssessment(repo, 'u1', a.slug, allWrong(a));
  assert.equal(r.grade.scorePercent, 0); assert.equal(r.grade.passed, false); assert.equal(r.skill.levelName, 'Novice'); assert.equal(r.recommendedCourseSlug, a.relatedCourseSlug);
  assert.equal(repo.notes.length, 0, 'no pass notification for a fail'); assert.equal(r.grade.weakTopics.length, new Set(a.questions.map((q) => q.topic)).size);
});
test('the skill level reflects the BEST score: a worse retake never lowers it, a better one raises it', async () => {
  const repo = all(); const a = repo.items[2];
  await submitAssessment(repo, 'u1', a.slug, perfect(a));
  const worse = await submitAssessment(repo, 'u1', a.slug, allWrong(a));
  assert.equal(worse.skill.level, 5); assert.equal(worse.previousBest, 100); assert.equal(worse.improved, false);
  const first = new MemAssessments([toFull(loadAssessment('python-fundamentals'))]);
  const half = perfect(first.items[0]).slice(0, 6);
  const r1 = await submitAssessment(first, 'u2', 'python-fundamentals', half); const r2 = await submitAssessment(first, 'u2', 'python-fundamentals', perfect(first.items[0]));
  assert.ok(r1.grade.scorePercent < 100 && r2.improved && r2.skill.scorePercent === 100); assert.ok(r2.skill.level > r1.skill.level);
});
test('pass notification is sent once, on the first pass only', async () => {
  const repo = all(); const a = repo.items[0];
  await submitAssessment(repo, 'u1', a.slug, perfect(a)); await submitAssessment(repo, 'u1', a.slug, perfect(a));
  assert.equal(repo.notes.length, 1);
});
test('results are saved per student with details and level; users cannot see each other\'s history', async () => {
  const repo = all(); const a = repo.items[0];
  await submitAssessment(repo, 'u1', a.slug, perfect(a)); await submitAssessment(repo, 'u2', a.slug, allWrong(a));
  const h1 = await attemptHistory(repo, 'u1'), h2 = await attemptHistory(repo, 'u2');
  assert.equal(h1.length, 1); assert.equal(h1[0].scorePercent, 100); assert.equal(h2.length, 1); assert.equal(h2[0].scorePercent, 0);
  const saved = repo.attempts.find((x) => x.userId === 'u1')!;
  assert.ok((saved.details as { topics: unknown[] }).topics.length >= 3); assert.equal(saved.skillLevel, 5);
});
test('history is newest first and respects the limit', async () => {
  const repo = all(); const a = repo.items[0];
  for (let i = 0; i < 4; i++) await submitAssessment(repo, 'u1', a.slug, i % 2 ? allWrong(a) : perfect(a));
  const h = await attemptHistory(repo, 'u1', 3); assert.equal(h.length, 3); assert.ok(h[0].attemptedAt > h[1].attemptedAt);
});
test('garbage input is tolerated: unknown ids ignored, bad indexes and long text cleaned, empty submission scores 0', async () => {
  const repo = all(); const a = repo.items[0];
  const r = await submitAssessment(repo, 'u1', a.slug, [{ questionId: 'nope', selectedIndex: 1 }, { questionId: a.questions[0].id, selectedIndex: Number.NaN }, { questionId: a.questions[9].id, text: 'x'.repeat(5000) }, { questionId: a.questions[3].id, selectedIndexes: [1.5, -1, 99] as number[] }]);
  assert.equal(r.grade.scorePercent, 0);
  assert.equal((await submitAssessment(repo, 'u1', a.slug, [])).grade.scorePercent, 0);
  await assert.rejects(submitAssessment(repo, 'u1', 'does-not-exist', []), { status: 404 });
  await assert.rejects(getAssessmentForTaking(repo, 'u1', 'does-not-exist'), { status: 404 });
});
test('practical answers are accepted regardless of case and spacing, e.g. JavaScript sort output', async () => {
  const repo = all(); const a = repo.items.find((x) => x.slug === 'javascript-fundamentals')!;
  const q = a.questions.filter((x) => x.kind === 'SHORT')[1];
  for (const text of ['[ 1, 10, 3 ]', '[1,10,3]', '[1, 10, 3]']) assert.equal((await submitAssessment(repo, 'u3', a.slug, [{ questionId: q.id, text }])).grade.results.find((r) => r.questionId === q.id)!.correct, true, text);
  assert.equal((await submitAssessment(repo, 'u3', a.slug, [{ questionId: q.id, text: '[1,3,10]' }])).grade.results.find((r) => r.questionId === q.id)!.correct, false);
});
void path;
