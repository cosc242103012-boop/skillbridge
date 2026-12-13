import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { shapeArabic, toVisual } from '../lib/arabicShaping';
import { DEFAULT_CJK_FONT_PATH, DEFAULT_FONT_PATH, canRenderText, loadUnicodeFont, parseTrueType, subsetTrueType } from '../lib/unicodeFont';
import { PDFDocument } from 'pdf-lib';
import { buildCertificatePdf, hasUnsupportedCharacters } from '../lib/certificatePdf';

const cp = (s: string) => [...s].map((c) => c.codePointAt(0)!);
const base = { courseTitle: 'Web Development', certificateNo: 'SB-2026-ABCD-1234', issuedAt: new Date('2026-11-25T00:00:00Z'), courseHours: 40, finalScorePercent: 88 };
const hasPdftotext = spawnSync('pdftotext', ['-v']).error === undefined;
const hasPdffonts = spawnSync('pdffonts', ['-v']).error === undefined;
const pages = async (b: Uint8Array) => (await PDFDocument.load(b)).getPageCount();
const fontsOf = (b: Uint8Array) => { const f = path.join(os.tmpdir(), `sb-f-${process.pid}-${Math.random().toString(36).slice(2)}.pdf`); fs.writeFileSync(f, b); const o = spawnSync('pdffonts', [f], { encoding: 'utf8' }).stdout; fs.unlinkSync(f); return o; };

test('font: the bundled subset parses and has a cmap, widths and full Urdu coverage', () => {
  assert.ok(fs.existsSync(DEFAULT_FONT_PATH)); assert.ok(fs.existsSync(path.resolve(DEFAULT_FONT_PATH, '../LICENSE-FreeFont.txt')), 'licence ships with the font');
  const m = parseTrueType(new Uint8Array(fs.readFileSync(DEFAULT_FONT_PATH)));
  assert.equal(m.unitsPerEm, 1000); assert.ok(m.numGlyphs > 1000); assert.ok(m.cmap.has(0x41)); assert.ok(m.advance(m.cmap.get(0x41)!) > 500);
  assert.equal(loadUnicodeFont()?.metrics.numGlyphs, m.numGlyphs);
  for (const letter of 'ابپتٹثجچحخدڈذرڑزژسشصضطظعغفقکگلمنںوہھءیےآأإئؤة') assert.ok(canRenderText(letter), `missing ${letter}`);
  assert.throws(() => parseTrueType(new Uint8Array(64)), /TrueType/);
});

test('shaping: joining forms are chosen by position (initial, medial, final, isolated)', () => {
  // beh+seen+meem: initial, medial, final
  assert.deepEqual(shapeArabic(cp('بسم')), [0xfe91, 0xfeb4, 0xfee2]);
  // alef never joins to the next letter, so the following letter is initial/isolated again
  assert.deepEqual(shapeArabic(cp('ابا')), [0xfe8d, 0xfe91, 0xfe8e]);
  // single letter is isolated
  assert.deepEqual(shapeArabic(cp('م')), [0xfee1]);
  // lam + alef becomes one ligature glyph
  assert.deepEqual(shapeArabic(cp('لا')), [0xfefb]);
  assert.deepEqual(shapeArabic(cp('بلا')), [0xfe91, 0xfefc], 'joined lam-alef takes the final ligature form');
  // Urdu barree yeh uses its own final form even though the base letter has no glyph in many fonts
  assert.deepEqual(shapeArabic(cp('جے')), [0xfe9f, 0xfbaf]);
});

test('bidi: Arabic-script runs are reversed for drawing; Latin stays; mixed names order correctly', () => {
  assert.deepEqual(toVisual('Ali Khan'), cp('Ali Khan'));
  assert.deepEqual(toVisual('اب'), [0xfe8f, 0xfe8d], 'alef then beh (both isolated) is drawn beh-first');
  const rtl = toVisual('راجے احمد'); assert.equal(rtl[0], 0xfeaa, 'last letter (dal, final) is drawn first, i.e. leftmost');
  assert.equal(rtl[rtl.length - 1], 0xfead, 'first letter (reh) is drawn last, i.e. rightmost');
  const mixed = toVisual('Ali راجے Khan'); assert.deepEqual(mixed.slice(0, 4), cp('Ali ')); assert.deepEqual(mixed.slice(-4), cp('Khan'));
  assert.deepEqual(toVisual('محمَّد'), toVisual('محمد'), 'vowel marks are dropped');
  assert.deepEqual(toVisual(''), []); assert.deepEqual(toVisual('\u0000\u0007'), []);
});

test('support check: Arabic-script, Cyrillic, Greek and Chinese/Japanese/Korean are printable; Devanagari, Tamil and emoji are not', async () => {
  for (const ok of ['راجے احمد خان', 'محمد علي', 'علی رضا', 'Иван Петров', 'Γιώργος', 'José Ñandú', 'Ali راجے Khan', '王小明', '山田 太郎', 'ひらがなカタカナ', '김민수', 'Ali 王 راجے Khan']) assert.equal(await hasUnsupportedCharacters(ok), false, ok);
  for (const bad of ['राम शर्मा', 'Ali \u{1F600}', 'محمد \u{1F642}', 'தமிழ்']) assert.equal(await hasUnsupportedCharacters(bad), true, bad);
});

test('PDF: an Urdu name embeds a real font, stays one page, and text extraction returns the real letters', async (t) => {
  const bytes = await buildCertificatePdf({ ...base, studentName: 'راجے احمد خان', courseTitle: 'تطوير الويب' });
  assert.ok(Buffer.from(bytes.subarray(0, 5)).toString() === '%PDF-'); assert.equal(await pages(bytes), 1);
  assert.ok(bytes.length > 8_000 && bytes.length < 60_000, `only the used glyphs are embedded, so the file stays small (${bytes.length} bytes)`);
  if (hasPdffonts) { const f = fontsOf(bytes); assert.match(f, /SkillBridgeSerifSubset\s+CID TrueType\s+Identity-H\s+yes\s+no\s+yes/, 'embedded Type0 font with a ToUnicode map'); }
  if (!hasPdftotext) return t.skip('pdftotext not installed');
  const f = path.join(os.tmpdir(), `sb-uni-${process.pid}.pdf`); fs.writeFileSync(f, bytes);
  const out = spawnSync('pdftotext', [f, '-'], { encoding: 'utf8' }).stdout.replace(/[\u202a-\u202e\u200e\u200f]/g, ''); fs.unlinkSync(f);
  assert.ok(out.includes('راجے احمد خان'), 'name extracts as the real Urdu text (copy/paste and search work)');
  assert.ok(out.includes('تطوير الويب'), 'Arabic course title extracts too');
  assert.ok(out.includes('SB-2026-ABCD-1234'));
});

test('PDF: Latin names do not embed the Unicode font (small files), unsupported scripts (Devanagari) degrade to ? instead of crashing', async () => {
  const latin = await buildCertificatePdf({ ...base, studentName: 'José Müller' }); assert.ok(latin.length < 30_000);
  if (hasPdffonts) assert.ok(!fontsOf(latin).includes('SkillBridgeSerifSubset'));
  const cjk = await buildCertificatePdf({ ...base, studentName: 'राम शर्मा' }); assert.equal(await pages(cjk), 1);
  const longName = await buildCertificatePdf({ ...base, studentName: 'محمد '.repeat(30).trim() }); assert.equal(await pages(longName), 1);
});

// ───────── Phase 10: Chinese / Japanese / Korean ─────────
const sfnt = (b: Uint8Array) => { const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); const t: Record<string, { off: number; len: number }> = {}; for (let i = 0, n = dv.getUint16(4); i < n; i++) { const r = 12 + i * 16; t[String.fromCharCode(b[r], b[r + 1], b[r + 2], b[r + 3])] = { off: dv.getUint32(r + 8), len: dv.getUint32(r + 12) }; } return { dv, t }; };
const glyphBytes = (b: Uint8Array, g: number) => { const { dv, t } = sfnt(b); const long = dv.getInt16(t.head.off + 50) === 1; const loc = (i: number) => (long ? dv.getUint32(t.loca.off + i * 4) : dv.getUint16(t.loca.off + i * 2) * 2); return b.subarray(t.glyf.off + loc(g), t.glyf.off + loc(g + 1)); };

test('subsetter: wanted glyphs are byte-identical, the rest are empty, glyph IDs and widths are kept, composites are followed, output is far smaller', () => {
  for (const [p, text] of [[DEFAULT_FONT_PATH, 'Éñü Àb'], [DEFAULT_CJK_FONT_PATH, '王小明김민수山田太郎']] as const) {
    const orig = new Uint8Array(fs.readFileSync(p)); const m = parseTrueType(orig); const gids = [...text].map((c) => m.cmap.get(c.codePointAt(0)!)!);
    assert.ok(gids.every((g) => g > 0), 'every test character exists in the font');
    const out = subsetTrueType(orig, gids); const { dv, t } = sfnt(out);
    assert.equal(dv.getUint16(t.maxp.off + 4), m.numGlyphs, 'glyph count unchanged, so IDs stay valid'); assert.equal(dv.getInt16(t.head.off + 50), 1, 'long loca');
    for (const g of gids) { const a = glyphBytes(orig, g), b = glyphBytes(out, g); assert.equal(b.length > 0, a.length > 0, 'a glyph with an outline keeps it (a space has none)'); assert.deepEqual(Buffer.from(b.subarray(0, a.length)), Buffer.from(a), `glyph ${g} identical`); }
    let nonEmpty = 0; for (let g = 0; g < m.numGlyphs; g++) if (glyphBytes(out, g).length > 0) nonEmpty++;
    assert.ok(nonEmpty >= gids.filter((g) => glyphBytes(orig, g).length > 0).length && nonEmpty < gids.length + 12, `only the wanted glyphs and their components remain (${nonEmpty})`);
    assert.ok(out.length < orig.length * (p === DEFAULT_CJK_FONT_PATH ? 0.05 : 0.2), `${p.split('/').pop()}: ${orig.length} -> ${out.length}`);
    for (const g of gids) assert.equal(dv.getUint16(t.hmtx.off + 4 * Math.min(g, dv.getUint16(t.hhea.off + 34) - 1)), m.advance(g), 'advance width kept');
  }
  assert.throws(() => subsetTrueType(new Uint8Array(32), [1]), /missing the/);
});

test('CJK font: covers common Han, kana and Hangul and ships with its licence', () => {
  assert.ok(fs.existsSync(path.resolve(DEFAULT_CJK_FONT_PATH, '../LICENSE-WenQuanYi.txt')));
  for (const ch of '王李张刘陈杨黄赵吴周ひらがなカタカナ김이박최정강조윤장임한글') assert.ok(canRenderText(ch), ch);
});

test('PDF: Chinese, Japanese and Korean names print through the CJK face; text extraction returns them; files stay small', async (t) => {
  for (const [name, title] of [['王小明', '网页开发入门'], ['山田 太郎', 'ウェブ開発'], ['김민수', '웹 개발 기초'], ['Ali 王 راجے Khan', 'Web Development']] as const) {
    const bytes = await buildCertificatePdf({ ...base, studentName: name, courseTitle: title });
    assert.equal(await pages(bytes), 1); assert.ok(bytes.length < 120_000, `${name}: ${bytes.length} bytes`);
    if (!hasPdftotext) continue;
    const f = path.join(os.tmpdir(), `sb-cjk-${process.pid}-${Math.random().toString(36).slice(2)}.pdf`); fs.writeFileSync(f, bytes);
    const out = spawnSync('pdftotext', [f, '-'], { encoding: 'utf8' }).stdout.replace(/[\u202a-\u202e\u200e\u200f]/g, ''); fs.unlinkSync(f);
    for (const part of name.split(' ')) assert.ok(out.includes(part), `extracted text has ${part}`);
    assert.ok(out.includes(title), 'title extracted');
  }
  if (!hasPdffonts) return t.skip('pdffonts not installed');
  const mixed = fontsOf(await buildCertificatePdf({ ...base, studentName: 'Ali 王 راجے Khan' }));
  assert.match(mixed, /SkillBridgeSerifSubset/); assert.match(mixed, /SkillBridgeCJKSubset/);
  assert.ok(!fontsOf(await buildCertificatePdf({ ...base, studentName: 'راجے احمد' })).includes('SkillBridgeCJKSubset'), 'the CJK face is not embedded when it is not needed');
});

test('PDF: a very long Chinese title (no spaces) wraps onto lines instead of overflowing, still one page', async () => {
  const title = '网页开发入门与实战：从HTML、CSS到JavaScript的完整学习路径与综合项目训练营'.repeat(2);
  const bytes = await buildCertificatePdf({ ...base, studentName: '王小明', courseTitle: title }); assert.equal(await pages(bytes), 1);
});
