import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCourseText, parseQuestions } from '../lib/courseText';
import { matchIncoming, lessonSlug } from '../lib/sync';
import { rowToContent, type CourseRow } from '../lib/courseMapper';
import { load } from './contentHelpers';

test('quiz parser: options, correct marker and explanation', () => {
  const q = parseQuestions(['Q: What is 2+2?', '- 3', '* 4', '- 5', '> Basic arithmetic.', '', 'Q: Pick one', '* a', '- b'], 'x');
  assert.equal(q.length, 2); assert.equal(q[0].correctIndex, 1); assert.equal(q[0].explanation, 'Basic arithmetic.'); assert.deepEqual(q[1].options, ['a', 'b']);
});
test('quiz parser rejects a question without a correct option or with two', () => {
  assert.throws(() => parseQuestions(['Q: x', '- a', '- b'], 'f'), /no correct option/);
  assert.throws(() => parseQuestions(['Q: x', '* a', '* b'], 'f'), /two correct/);
});
test('course parser: lessons keep markdown and code (including lines starting with @ or #)', () => {
  const c = parseCourseText([':::course', 'slug: t', 'title: T', ':::module M', 'summary: S', ':::lesson L | 7', 'Hello **world**', '', '```python', '@app.route("/")', '# comment', '```', ':::code python | Ex', '@decorator', 'x = 1', ':::exercise', 'Do the thing', ':::hint', 'Try again'].join('\n'));
  const l = c.modules[0].lessons[0];
  assert.equal(l.estimatedMinutes, 7); assert.ok(l.content.includes('@app.route("/")')); assert.equal(l.codeExamples[0].code, '@decorator\nx = 1');
  assert.equal(l.exercises[0].solutionNote, 'Try again');
});
test('course parser reports misplaced sections with a line number', () => {
  assert.throws(() => parseCourseText(':::lesson L | 1\nbody', 'f.md'), /f\.md:1.*after a module/);
  assert.throws(() => parseCourseText(':::bogus', 'f.md'), /unknown section/);
});

test('matchIncoming: updates known ids, creates unknown or repeated ids, deletes the rest', () => {
  const r = matchIncoming(['a', 'b', 'c'], [{ id: 'b' }, { id: 'ghost' }, { id: 'b' }, {}, { id: 'a' }]);
  assert.deepEqual(r.matches.map((m) => m.id), ['b', null, null, null, 'a']);
  assert.deepEqual(r.matches.map((m) => m.index), [0, 1, 2, 3, 4]);
  assert.deepEqual(r.toDelete, ['c']);
});
test('lesson slugs are position-prefixed and url-safe', () => {
  assert.equal(lessonSlug(2, 'Flexbox, Grid & responsive design!'), 'l2-flexbox-grid-responsive-design');
  assert.equal(lessonSlug(1, '***'), 'l1-lesson');
});

test('database rows map back to course content, ordered by position, preserving every section', () => {
  const c = load('python-programming');
  const row: CourseRow = {
    id: 'c1', ...c, roadmap: { summary: c.roadmapSummary }, assessments: [{ id: 'fx', ...c.finalExam!, description: null, questions: c.finalExam!.questions.map((q, i) => ({ id: `fq${i}`, ...q, explanation: q.explanation ?? null, position: i + 1 })) }],
    modules: [...c.modules].reverse().map((m, ri) => { const mi = c.modules.length - 1 - ri; return {
      id: `m${mi}`, title: m.title, summary: m.summary ?? null, position: mi + 1,
      assessments: [{ id: `q${mi}`, title: m.quiz!.title, description: null, passMarkPercent: m.quiz!.passMarkPercent, questions: m.quiz!.questions.map((q, i) => ({ id: `q${mi}-${i}`, ...q, explanation: q.explanation ?? null, position: i + 1 })) }],
      lessons: m.lessons.map((l, li) => ({ id: `l${mi}-${li}`, title: l.title, type: l.type, estimatedMinutes: l.estimatedMinutes, contentMarkdown: l.content, codeExamples: l.codeExamples, imageUrls: l.imageUrls, videoUrl: l.videoUrl, position: li + 1,
        exercises: l.exercises.map((e, ei) => ({ id: `e${mi}-${li}-${ei}`, ...e, position: ei + 1 })) })),
    }; }),
    projects: c.projects.map((p, i) => ({ id: `p${i}`, ...p, position: i + 1 })), resources: c.resources.map((r, i) => ({ id: `r${i}`, ...r })),
  };
  const back = rowToContent(row);
  assert.deepEqual(back.modules.map((m) => m.title), c.modules.map((m) => m.title), 'modules sorted back into roadmap order');
  assert.equal(back.modules[0].lessons[0].content, c.modules[0].lessons[0].content);
  assert.deepEqual(back.modules[1].quiz?.questions.map((q) => q.prompt), c.modules[1].quiz?.questions.map((q) => q.prompt));
  assert.equal(back.finalExam?.questions.length, c.finalExam?.questions.length);
  assert.deepEqual(back.projects.map((p) => p.isFinal), c.projects.map((p) => p.isFinal));
  assert.equal(back.roadmapSummary, c.roadmapSummary);
  assert.ok(back.modules[0].id && back.modules[0].lessons[0].id, 'ids are kept so the editor can save in place');
});

import { describeIssues } from '../lib/courseIssues';
import { courseContentSchema } from '../lib/courseSchema';
test('admin validation messages say which stage, lesson and field is wrong', () => {
  const c = JSON.parse(JSON.stringify(load('python-programming')));
  c.modules[1].lessons[0].content = 'short'; c.modules[2].quiz.questions[0].correctIndex = 9; delete c.title;
  const r = courseContentSchema.safeParse(c);
  assert.ok(!r.success);
  const msgs = describeIssues(r.error.issues, 10).join(' | ');
  assert.match(msgs, /Stage 2, lesson 1: content/); assert.match(msgs, /Stage 3, quiz, question 1: correctIndex/); assert.match(msgs, /title/);
});
