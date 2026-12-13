import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { buildCertificatePdf, formatDate, hasUnsupportedCharacters } from '../lib/certificatePdf';

const base = { studentName: 'Sara Ali Khan', courseTitle: 'Web Development', certificateNo: 'SB-2026-7K3M-9QX4-R', issuedAt: new Date(Date.UTC(2026, 2, 12)), completedAt: new Date(Date.UTC(2026, 2, 12)), courseHours: 12, finalScorePercent: 92 };
const text = (bytes: Uint8Array): string | null => {
  const f = path.join(os.tmpdir(), `cert-${Date.now()}-${Math.random()}.pdf`); fs.writeFileSync(f, bytes);
  const r = spawnSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' }); fs.unlinkSync(f);
  return r.error ? null : r.stdout; // null when poppler is not installed on this machine
};

test('certificate is one landscape A4 page with a descriptive title, in both themes', async () => {
  for (const theme of ['dark', 'light'] as const) {
    const bytes = await buildCertificatePdf(base, { theme }); const d = await PDFDocument.load(bytes);
    assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), '%PDF-'); assert.equal(d.getPageCount(), 1);
    const { width, height } = d.getPage(0).getSize(); assert.ok(width > height && Math.abs(width - 841.89) < 0.1 && Math.abs(height - 595.28) < 0.1);
    assert.match(d.getTitle() ?? '', /Certificate of Completion - Web Development/); assert.match(d.getSubject() ?? '', /SB-2026-7K3M-9QX4-R/);
  }
});
test('the printed text contains the student name, course, certificate ID, dates, hours and score (needs pdftotext)', async (t) => {
  const out = text(await buildCertificatePdf(base, { verifyUrl: 'http://localhost:5173/verify/SB-2026-7K3M-9QX4-R' }));
  if (out === null) return t.skip('pdftotext not installed');
  const flat = out.replace(/\s+/g, ' ');
  for (const must of ['Sara Ali Khan', 'Web Development', 'SB-2026-7K3M-9QX4-R', 'Completed 12 March 2026', '12 hours of study', 'Final assessment 92%', 'Certificate of Completion'.replace('Certificate of ', 'of ')]) assert.ok(flat.includes(must), `missing "${must}" in: ${flat.slice(0, 300)}`);
});
test('very long names and titles still fit on one page', async () => {
  const bytes = await buildCertificatePdf({ ...base, studentName: 'Muhammad Abdul-Rahman Al-Hassan Siddiqui-Khan Jr.', courseTitle: 'Full Stack Development: Architecture, APIs, Authentication and Deployment Masterclass for Professionals' });
  assert.equal((await PDFDocument.load(bytes)).getPageCount(), 1);
});
test('accented Latin names are printed correctly; unsupported scripts are detected', async (t) => {
  const out = text(await buildCertificatePdf({ ...base, studentName: 'José Ñandú Müller' }));
  if (out !== null) assert.ok(out.includes('José Ñandú Müller')); else t.skip('pdftotext not installed');
  assert.equal(await hasUnsupportedCharacters('José Ñandú Müller'), false); assert.equal(await hasUnsupportedCharacters('Sara O\u2019Neil - Khan'), false);
  assert.equal(await hasUnsupportedCharacters('محمد علي'), false, 'Arabic-script names are printable since Phase 9'); assert.equal(await hasUnsupportedCharacters('راجے احمد'), false); assert.equal(await hasUnsupportedCharacters('Иван Петров'), false); assert.equal(await hasUnsupportedCharacters('山田 太郎'), false, 'Chinese/Japanese/Korean names are printable since Phase 10'); assert.equal(await hasUnsupportedCharacters('राम शर्मा'), true, 'Devanagari still needs an Indic shaping engine'); assert.equal(await hasUnsupportedCharacters('Ali \u{1F642}'), true);
});
test('missing optional details are simply left out; odd names never crash generation', async () => {
  const bytes = await buildCertificatePdf({ studentName: '', courseTitle: 'X', certificateNo: 'SB-2026-AAAA-AAAA-0', issuedAt: new Date() });
  assert.equal((await PDFDocument.load(bytes)).getPageCount(), 1);
  const out = text(await buildCertificatePdf({ studentName: 'Ali', courseTitle: 'Course', certificateNo: 'SB-2026-AAAA-AAAA-0', issuedAt: new Date(Date.UTC(2026, 0, 5)) }));
  if (out) assert.ok(!/hours of study|Final assessment/.test(out));
  await buildCertificatePdf({ ...base, studentName: 'محمد' });
});
test('date formatting is stable and timezone independent', () => { assert.equal(formatDate(new Date(Date.UTC(2026, 0, 5, 23, 59))), '5 January 2026'); assert.equal(formatDate(new Date(Date.UTC(2026, 11, 31))), '31 December 2026'); });
