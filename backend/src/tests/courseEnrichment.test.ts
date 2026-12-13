import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { applyEnrichment, contentStats } from '../lib/courseEnrichment';
import { courseContentSchema } from '../lib/courseSchema';
import { parseMarkdown } from '../lib/markdown';

const mk = () => ({ slug: 'demo', modules: [{ title: 'M', lessons: [{ title: 'One', content: 'Base one.' }, { title: 'Two', content: 'Base two.\n' }] }] });

test('enrichment: appends after the existing content and never mutates the input', () => {
  const c = mk(); const r = applyEnrichment(c, { One: '### In depth\nMore.' });
  assert.equal(r.applied, 1); assert.equal(r.course.modules[0].lessons[0].content, 'Base one.\n\n### In depth\nMore.');
  assert.equal(r.course.modules[0].lessons[1].content, 'Base two.\n', 'untouched lessons are unchanged'); assert.equal(c.modules[0].lessons[0].content, 'Base one.');
});
test('enrichment: is idempotent per build (same input twice gives the same output)', () => {
  assert.deepEqual(applyEnrichment(mk(), { One: 'X' }).course, applyEnrichment(mk(), { One: 'X' }).course);
});
test('enrichment: a title that matches no lesson is an error (no silent loss)', () => {
  assert.throws(() => applyEnrichment(mk(), { 'Wrong title': 'X' }), /do not exist: Wrong title/);
  assert.equal(applyEnrichment(mk(), { One: '   ' }).applied, 0, 'blank text adds nothing');
});

// ───── guards over the REAL shipped content ─────
const dir = path.resolve(__dirname, '../../../content');
const courses = fs.readdirSync(path.join(dir, 'courses')).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, 'courses', f), 'utf8')));

test('content: 16 learning paths ship, every one passes the course schema', () => {
  assert.equal(courses.length, 16);
  for (const c of courses) { const r = courseContentSchema.safeParse(c); assert.ok(r.success, `${c.slug}: ${JSON.stringify((r as any).error?.issues?.slice(0, 2))}`); }
});
test('content: every lesson of every course has the deeper teaching sections, and they parse into blocks', () => {
  let n = 0;
  for (const c of courses) for (const m of c.modules) for (const l of m.lessons) {
    n++;
    assert.ok(l.content.includes('### In depth') && l.content.includes('### Common mistakes') && l.content.includes('### Check yourself'), `${c.slug} / ${l.title}`);
    const blocks = parseMarkdown(l.content);
    assert.ok(blocks.filter((b) => b.type === 'heading').length >= 3 && blocks.some((b) => b.type === 'list'), `${l.title} renders headings and a list`);
    assert.ok(l.exercises.length >= 1, `${l.title} keeps its exercise`);
  }
  assert.equal(n, 136);
});
test('content: depth is real (median lesson over 150 words, none under 100)', () => {
  const stats = courses.map((c) => contentStats(c)); const all = courses.flatMap((c) => c.modules.flatMap((m: any) => m.lessons.map((l: any) => l.content.split(/\s+/).filter(Boolean).length))).sort((a: number, b: number) => a - b);
  assert.ok(all[Math.floor(all.length / 2)] >= 150, 'median'); assert.ok(all[0] >= 100, 'minimum');
  assert.equal(stats.reduce((a, s) => a + s.lessons, 0), 136);
});
test('content: every enrichment file targets an existing course and every title exists', () => {
  for (const f of fs.readdirSync(path.join(dir, 'enrichment'))) {
    const slug = f.replace(/\.json$/, ''); const course = courses.find((c) => c.slug === slug); assert.ok(course, `${f} has no course`);
    const titles = new Set(course.modules.flatMap((m: any) => m.lessons.map((l: any) => l.title)));
    const extra = JSON.parse(fs.readFileSync(path.join(dir, 'enrichment', f), 'utf8')); for (const t of Object.keys(extra)) assert.ok(titles.has(t), `${slug}: ${t}`);
    assert.equal(Object.keys(extra).length, titles.size, `${slug}: every lesson is enriched`);
  }
});
test('content: no lesson ships a video URL that is not on the allow-list (none are bundled; admins add them)', async () => {
  const { isAllowedVideoUrl } = await import('../lib/video');
  for (const c of courses) for (const m of c.modules) for (const l of m.lessons) if (l.videoUrl) assert.ok(isAllowedVideoUrl(l.videoUrl), l.title);
});
