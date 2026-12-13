import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { planLessonRefresh, stripEnrichment } from '../lib/contentRefresh';
import { applyEnrichment } from '../lib/courseEnrichment';

const D = (title: string, base: string, extra: string) => ({ title, base, full: `${base}\n\n${extra}` });

test('refresh plan: untouched starter text is updated; current text is left; admin edits are never overwritten', () => {
  const desired = [D('A', 'Base A.', '### X\nmore'), D('B', 'Base B.', '### X\nmore'), D('C', 'Base C.', '### X\nmore'), D('D', 'Base D.', '### X\nmore')];
  const stored = [
    { id: '1', title: 'A', contentMarkdown: 'Base A.' },                    // never edited, old
    { id: '2', title: 'B', contentMarkdown: 'Base B.\n\n### X\nmore' },     // already refreshed
    { id: '3', title: 'C', contentMarkdown: 'Base C. An admin added this paragraph.' }, // edited
    { id: '9', title: 'Zed', contentMarkdown: 'Custom lesson added by an admin' },        // not in starter content
  ];
  const p = planLessonRefresh(stored, desired);
  assert.deepEqual(p.update.map((u) => [u.id, u.to]), [['1', 'Base A.\n\n### X\nmore']]);
  assert.deepEqual(p.alreadyCurrent, ['B']); assert.deepEqual(p.editedByAdmin, ['C']); assert.deepEqual(p.notInDatabase, ['D']); assert.deepEqual(p.notInContent, ['Zed']);
});
test('refresh plan: line-ending and trailing-whitespace differences do not count as edits', () => {
  const p = planLessonRefresh([{ id: '1', title: 'A', contentMarkdown: 'Line one.\r\nLine two.\r\n\r\n' }], [D('A', 'Line one.\nLine two.', 'extra')]);
  assert.equal(p.update.length, 1); assert.equal(p.editedByAdmin.length, 0);
});
test('refresh plan: running it twice changes nothing the second time (idempotent)', () => {
  const d = [D('A', 'Base A.', 'extra')]; const first = planLessonRefresh([{ id: '1', title: 'A', contentMarkdown: 'Base A.' }], d);
  const second = planLessonRefresh([{ id: '1', title: 'A', contentMarkdown: first.update[0].to }], d);
  assert.equal(second.update.length, 0); assert.deepEqual(second.alreadyCurrent, ['A']);
});
test('stripEnrichment recovers the starter text and refuses a mismatch', () => {
  assert.equal(stripEnrichment('Base.\n\nExtra text', 'Extra text'), 'Base.'); assert.equal(stripEnrichment('Base.', undefined), 'Base.');
  assert.throws(() => stripEnrichment('Base.\n\nSomething else', 'Extra text'), /rebuild the content/);
});
test('refresh works on the REAL shipped content: stripping the enrichment reproduces the authoring text for all 136 lessons', () => {
  const root = path.resolve(__dirname, '../../../content'); let n = 0;
  for (const f of fs.readdirSync(path.join(root, 'courses')).filter((x) => x.endsWith('.json'))) {
    const c = JSON.parse(fs.readFileSync(path.join(root, 'courses', f), 'utf8')); const extra = JSON.parse(fs.readFileSync(path.join(root, 'enrichment', `${c.slug}.json`), 'utf8'));
    const rebuilt = applyEnrichment({ slug: c.slug, modules: c.modules.map((m: any) => ({ title: m.title, lessons: m.lessons.map((l: any) => ({ title: l.title, content: stripEnrichment(l.content, extra[l.title]) })) })) }, extra);
    c.modules.forEach((m: any, mi: number) => m.lessons.forEach((l: any, li: number) => { n++; assert.equal(rebuilt.course.modules[mi].lessons[li].content, l.content.trimEnd() === l.content ? l.content : l.content.trimEnd()); }));
  }
  assert.equal(n, 136);
});
