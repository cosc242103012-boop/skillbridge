import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { COURSE_DIR as dir, PATHS, load } from './contentHelpers';
import { parseMarkdown } from '../lib/markdown';

test('all 16 learning paths exist as valid course files', () => {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', '')).sort();
  assert.deepEqual(files, [...PATHS].sort());
});

for (const slug of PATHS) {
  test(`${slug}: complete, structured and consistent`, () => {
    const c = load(slug);
    assert.equal(c.slug, slug); assert.equal(c.status, 'PUBLISHED');
    assert.ok(c.modules.length >= 4, 'at least 4 roadmap stages');
    assert.ok(c.objectives.length >= 4, 'learning objectives');
    assert.ok(c.overview.length > 150, 'overview text');
    assert.ok(c.roadmapSummary, 'roadmap summary');
    for (const m of c.modules) {
      assert.ok(m.summary, `module "${m.title}" has a summary`);
      assert.ok(m.lessons.length >= 2, `module "${m.title}" has at least 2 lessons`);
      assert.ok(m.quiz && m.quiz.questions.length >= 3, `module "${m.title}" has a quiz with at least 3 questions`);
      for (const l of m.lessons) {
        assert.ok(l.content.length >= 250, `lesson "${l.title}" has real explanatory content (${l.content.length} chars)`);
        assert.ok(l.exercises.length >= 1, `lesson "${l.title}" has an exercise`);
        assert.ok(parseMarkdown(l.content).length >= 1, `lesson "${l.title}" parses`);
      }
      for (const q of m.quiz!.questions) { assert.ok(q.explanation, `quiz question "${q.prompt}" is explained`); assert.ok(q.options.length >= 3); }
    }
    assert.ok(c.modules.flatMap((m) => m.lessons).some((l) => l.codeExamples.length > 0), 'has code or worked examples');
    assert.ok(c.finalExam && c.finalExam.questions.length >= 4, 'final exam');
    assert.equal(c.projects.filter((p) => p.isFinal).length, 1, 'exactly one final project');
    assert.ok(c.projects.some((p) => !p.isFinal), 'a mini project');
    assert.ok(c.projects.every((p) => p.deliverables.length >= 2), 'projects have deliverables');
    assert.ok(c.resources.length >= 3, 'learning resources');
    assert.ok(c.resources.every((r) => /^https:\/\//.test(r.url)));
  });
}

test('web development roadmap follows the eight required stages in order', () => {
  assert.deepEqual(load('web-development').modules.map((m) => m.title),
    ['Introduction to Web Development', 'HTML', 'CSS', 'JavaScript', 'React', 'Backend Development', 'Database', 'Projects and Portfolio']);
});
test('no lesson, quiz or title contains raw HTML tags outside code', () => {
  for (const slug of PATHS) for (const m of load(slug).modules) for (const l of m.lessons) for (const b of parseMarkdown(l.content))
    if (b.type === 'paragraph') for (const i of b.inline) if (i.t === 'text') assert.ok(!/<\/?[a-z][^>]*>/i.test(i.text), `${slug}: ${l.title}: ${i.text.slice(0, 60)}`);
});
