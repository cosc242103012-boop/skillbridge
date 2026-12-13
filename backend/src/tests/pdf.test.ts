import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { buildGuidePdf, buildRoadmapPdf } from '../lib/pdfGuide';
import { courseContentSchema } from '../lib/courseSchema';
import { load, PATHS } from './contentHelpers';

const info = async (bytes: Uint8Array) => { const d = await PDFDocument.load(bytes); return { pages: d.getPageCount(), title: d.getTitle() ?? '' }; };

for (const slug of PATHS) {
  test(`${slug}: guide and roadmap PDFs are valid, titled, and the guide is substantial`, async () => {
    const c = load(slug);
    const [g, r] = await Promise.all([buildGuidePdf(c), buildRoadmapPdf(c)]);
    assert.equal(Buffer.from(g.slice(0, 5)).toString(), '%PDF-'); assert.equal(Buffer.from(r.slice(0, 5)).toString(), '%PDF-');
    const gi = await info(g), ri = await info(r);
    assert.ok(gi.pages >= 12, `guide has ${gi.pages} pages`); assert.ok(ri.pages >= 3 && ri.pages < gi.pages, `roadmap has ${ri.pages} pages`);
    assert.ok(gi.title.includes(c.title) && gi.title.includes('Course Guide')); assert.ok(ri.title.includes('Learning Roadmap'));
    assert.ok(g.length > 40_000);
  });
}
test('unusual characters (arrows, emoji, CJK, tabs) never crash PDF generation', async () => {
  const c = courseContentSchema.parse({ slug: 'x', title: 'Test → “Quotes” ✓ 日本語 🙂', pathKey: 'x', category: 'Test', summary: 'Summary of the test course here.', overview: 'Overview with → arrows and 🙂 emoji and tabs\tinside.',
    objectives: ['Learn ✓ things'], estimatedHours: 1, modules: [{ title: 'M → 1', lessons: [{ title: 'L 🙂', content: 'Some content → here with `code → x` and a very long unbroken word ' + 'x'.repeat(300), codeExamples: [{ language: 'text', title: 'T', code: 'a\tb → c\n' + 'y'.repeat(400) }], exercises: [{ prompt: 'Try this → now' }] }] }] });
  const bytes = await buildGuidePdf(c);
  assert.ok((await info(bytes)).pages >= 4);
});
test('table of contents scales for long courses without losing pages', async () => {
  const c = load('web-development'); const g = await info(await buildGuidePdf(c));
  assert.ok(g.pages >= 20);
});
