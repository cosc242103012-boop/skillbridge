// Certificate of Completion as a single landscape A4 PDF (pdf-lib, pure JavaScript).
// Two themes: "dark" (SkillBridge navy, for screens) and "light" (print friendly).
import { PDFDocument, PDFFont, PDFPage, RGB, StandardFonts, rgb } from 'pdf-lib';
import { PdfUnicodeFont, canRenderText } from './unicodeFont';

export interface CertificateData {
  studentName: string; courseTitle: string; certificateNo: string; issuedAt: Date; completedAt?: Date | null;
  courseHours?: number | null; finalScorePercent?: number | null;
}
export interface CertificateOptions { theme?: 'dark' | 'light'; verifyUrl?: string }

const W = 841.89, H = 595.28;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const formatDate = (d: Date) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;

const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const mix = (a: RGB, b: RGB, t: number) => rgb(a.red + (b.red - a.red) * t, a.green + (b.green - a.green) * t, a.blue + (b.blue - a.blue) * t);

const THEMES = {
  dark: { bg: hex('#080D19'), ink: hex('#FFFFFF'), soft: hex('#AAB4CC'), faint: hex('#6B7691'), blue: hex('#3478F6'), bright: hex('#5796FF'), purple: hex('#7C5CFF'), frame: hex('#3478F6'), glowA: hex('#3478F6'), glowB: hex('#7C5CFF'), glowOpacity: 0.1 },
  light: { bg: hex('#FFFFFF'), ink: hex('#0B1226'), soft: hex('#4A5675'), faint: hex('#7C86A0'), blue: hex('#3478F6'), bright: hex('#2F6AE0'), purple: hex('#6B4FE8'), frame: hex('#0B1226'), glowA: hex('#3478F6'), glowB: hex('#7C5CFF'), glowOpacity: 0.05 },
} as const;

// Standard PDF fonts are Latin-1 only. Anything outside that set is replaced so generation never fails.
export function makeSafe(font: PDFFont) {
  const chars = new Set(font.getCharacterSet());
  const map: Record<string, string> = { '\u2013': '-', '\u2014': '-', '\u2018': "'", '\u2019': "'", '\u201c': '"', '\u201d': '"', '\u2026': '...', '\u00a0': ' ' };
  return (s: string) => [...s.replace(/[\u0000-\u001f\u007f]/g, ' ')].map((ch) => map[ch] ?? (chars.has(ch.codePointAt(0)!) ? ch : '?')).join('').replace(/\s+/g, ' ').trim();
}
const SPECIAL = '\u2013\u2014\u2018\u2019\u201c\u201d\u2026\u00a0';
/** Characters outside what the built-in Latin fonts can print (these need the embedded Unicode font). */
export const needsUnicodeFont = async (text: string) => {
  const doc = await PDFDocument.create(); const f = await doc.embedFont(StandardFonts.Helvetica);
  const ok = new Set(f.getCharacterSet());
  return [...text].some((ch) => { const cp = ch.codePointAt(0)!; return cp > 31 && cp !== 127 && !ok.has(cp) && !SPECIAL.includes(ch); });
};
/** True when part of the text cannot be printed by ANY bundled font (e.g. Chinese/Japanese/Devanagari names, emoji). Arabic-script
 *  names (Arabic, Urdu, Persian...) and Cyrillic/Greek are supported through the embedded font since Phase 9. */
export const hasUnsupportedCharacters = async (text: string) => (await needsUnicodeFont(text)) && !canRenderText(text);

type Measure = (text: string, size: number) => number;
function wrapWith(measure: Measure, text: string, size: number, maxW: number): string[] {
  const lines: string[] = []; let line = '';
  for (const w of text.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (measure(t, size) <= maxW) { line = t; continue; }
    if (line) { lines.push(line); line = ''; }
    if (measure(w, size) <= maxW) { line = w; continue; }
    // A single word wider than the line (typical for Chinese/Japanese, which has no spaces): break between characters.
    for (const ch of [...w]) { if (line && measure(line + ch, size) > maxW) { lines.push(line); line = ''; } line += ch; }
  }
  if (line) lines.push(line);
  return lines;
}
const wrap = (font: PDFFont, text: string, size: number, maxW: number) => wrapWith((t, z) => font.widthOfTextAtSize(t, z), text, size, maxW);

export async function buildCertificatePdf(c: CertificateData, opts: CertificateOptions = {}): Promise<Uint8Array> {
  const t = THEMES[opts.theme ?? 'dark'];
  const doc = await PDFDocument.create();
  const page: PDFPage = doc.addPage([W, H]);
  const sans = await doc.embedFont(StandardFonts.Helvetica), sansBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const serif = await doc.embedFont(StandardFonts.TimesRoman), serifItalic = await doc.embedFont(StandardFonts.TimesRomanItalic), mono = await doc.embedFont(StandardFonts.CourierBold);
  const safe = makeSafe(sans);
  const latin = new Set(sans.getCharacterSet());
  const outsideLatin = (x: string) => [...x].some((ch) => { const cp = ch.codePointAt(0)!; return cp > 31 && cp !== 127 && !latin.has(cp) && !SPECIAL.includes(ch); });
  const clean = (x: string) => x.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  const uf = outsideLatin(c.studentName) || outsideLatin(c.courseTitle) ? PdfUnicodeFont.create(doc) : null; // null if the font file is missing: fall back to '?' substitution
  const ucenter = (f: PdfUnicodeFont, text: string, y: number, size: number, color: RGB) => f.drawText(page, text, { x: (W - f.widthOfTextAtSize(text, size)) / 2, y, size, color });

  const center = (text: string, y: number, font: PDFFont, size: number, color: RGB) => page.drawText(text, { x: (W - font.widthOfTextAtSize(text, size)) / 2, y, size, font, color });
  const spaced = (text: string, y: number, font: PDFFont, size: number, color: RGB, spacing: number, cx = W / 2) => {
    const widths = [...text].map((ch) => font.widthOfTextAtSize(ch, size));
    let x = cx - (widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1)) / 2;
    [...text].forEach((ch, i) => { page.drawText(ch, { x, y, size, font, color }); x += widths[i] + spacing; });
  };
  const rule = (cx: number, y: number, width: number) => { const n = 80; for (let i = 0; i < n; i++) page.drawRectangle({ x: cx - width / 2 + (width / n) * i, y, width: width / n + 0.6, height: 2.6, color: mix(t.blue, t.purple, i / (n - 1)) }); };

  // background and soft brand glow
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: t.bg });
  for (let i = 0; i < 24; i++) { // many faint circles blend into a smooth glow without visible rings
    page.drawCircle({ x: 110, y: H - 70, size: 330 - i * 13, color: t.glowA, opacity: t.glowOpacity / 8 });
    page.drawCircle({ x: W - 90, y: 60, size: 300 - i * 12, color: t.glowB, opacity: t.glowOpacity / 8 });
  }
  // frame and corner brackets
  page.drawRectangle({ x: 22, y: 22, width: W - 44, height: H - 44, borderColor: t.frame, borderWidth: 1.4, opacity: 0, borderOpacity: 0.9 });
  page.drawRectangle({ x: 32, y: 32, width: W - 64, height: H - 64, borderColor: t.soft, borderWidth: 0.5, opacity: 0, borderOpacity: 0.45 });
  const L = 30, th = 2.6;
  for (const [x, y, sx, sy] of [[32, 32, 1, 1], [W - 32, 32, -1, 1], [32, H - 32, 1, -1], [W - 32, H - 32, -1, -1]] as const) {
    page.drawLine({ start: { x, y }, end: { x: x + sx * L, y }, thickness: th, color: t.bright });
    page.drawLine({ start: { x, y }, end: { x, y: y + sy * L }, thickness: th, color: t.bright });
  }

  // logo and issuer
  const logoX = W / 2 - 78, logoY = H - 62;
  page.drawSvgPath('M32 8 4 22l28 14 28-14z', { x: logoX, y: logoY, scale: 0.55, color: t.bright });
  page.drawSvgPath('M16 30v14c0 5 7 9 16 9s16-4 16-9V30l-16 8z', { x: logoX, y: logoY, scale: 0.55, color: t.blue });
  page.drawText('SkillBridge', { x: logoX + 40, y: H - 80, size: 22, font: sansBold, color: t.ink });

  spaced('CERTIFICATE', H - 128, sansBold, 12, t.bright, 6);
  center('of Completion', H - 168, serif, 40, t.ink);
  center('This is to certify that', H - 205, sans, 12.5, t.soft);

  // student name, shrunk to fit. Names outside Latin-1 (Urdu, Arabic, Cyrillic...) use the embedded Unicode font.
  const rawName = clean(c.studentName) || 'Student';
  if (uf && outsideLatin(rawName) && uf.canRender(rawName)) {
    let size = 46; while (size > 22 && uf.widthOfTextAtSize(rawName, size) > 640) size -= 2;
    ucenter(uf, rawName, H - 255, size, t.ink);
    rule(W / 2, H - 272, Math.min(560, Math.max(260, uf.widthOfTextAtSize(rawName, size) + 80)));
  } else {
    const name = safe(c.studentName) || 'Student';
    let size = 50; while (size > 24 && serifItalic.widthOfTextAtSize(name, size) > 640) size -= 2;
    center(name, H - 255, serifItalic, size, t.ink);
    rule(W / 2, H - 272, Math.min(560, Math.max(260, serifItalic.widthOfTextAtSize(name, size) + 80)));
  }

  center('has successfully completed all requirements of the course', H - 300, sans, 12.5, t.soft);
  const rawTitle = clean(c.courseTitle);
  const titleU = !!uf && outsideLatin(rawTitle) && uf.canRender(rawTitle);
  const title = titleU ? rawTitle : safe(c.courseTitle);
  const measure: Measure = titleU ? (x, z) => uf!.widthOfTextAtSize(x, z) : (x, z) => sansBold.widthOfTextAtSize(x, z);
  let ts = 26; let lines = wrapWith(measure, title, ts, 650); while (lines.length > 2 && ts > 16) { ts -= 2; lines = wrapWith(measure, title, ts, 650); }
  lines.forEach((ln, i) => (titleU ? ucenter(uf!, ln, H - 336 - i * (ts + 6), ts, t.ink) : center(ln, H - 336 - i * (ts + 6), sansBold, ts, t.ink)));

  const bits = [`Completed ${formatDate(c.completedAt ?? c.issuedAt)}`, ...(c.courseHours ? [`${c.courseHours} hours of study`] : []), ...(c.finalScorePercent != null ? [`Final assessment ${c.finalScorePercent}%`] : [])];
  center(bits.join('   -   '), H - 336 - lines.length * (ts + 6) - 8, sans, 10.5, t.soft);

  // footer: issuer, seal, certificate id
  const fy = 96;
  page.drawText('SkillBridge', { x: 78, y: fy + 18, size: 22, font: serifItalic, color: t.ink });
  page.drawLine({ start: { x: 78, y: fy + 12 }, end: { x: 258, y: fy + 12 }, thickness: 0.7, color: t.soft });
  page.drawText('Issued by SkillBridge Learning Platform', { x: 78, y: fy - 2, size: 8.5, font: sans, color: t.faint });
  page.drawText(`Issued ${formatDate(c.issuedAt)}`, { x: 78, y: fy - 15, size: 8.5, font: sans, color: t.faint });

  const sx = W / 2, sy = fy + 10;
  page.drawCircle({ x: sx, y: sy, size: 38, borderColor: t.bright, borderWidth: 1.6, opacity: 0, borderOpacity: 1 });
  page.drawCircle({ x: sx, y: sy, size: 31, color: t.blue });
  page.drawCircle({ x: sx, y: sy, size: 27, borderColor: rgb(1, 1, 1), borderWidth: 0.7, opacity: 0, borderOpacity: 0.6 });
  page.drawLine({ start: { x: sx - 11, y: sy - 1 }, end: { x: sx - 3, y: sy - 9 }, thickness: 4, color: rgb(1, 1, 1) });
  page.drawLine({ start: { x: sx - 3, y: sy - 9 }, end: { x: sx + 12, y: sy + 10 }, thickness: 4, color: rgb(1, 1, 1) });
  center('VERIFIED', sy - 52, sansBold, 7.5, t.soft);

  const rx = W - 78, no = c.certificateNo;
  const right = (text: string, y: number, font: PDFFont, s: number, color: RGB) => page.drawText(text, { x: rx - font.widthOfTextAtSize(text, s), y, size: s, font, color });
  right('CERTIFICATE ID', fy + 30, sansBold, 7.5, t.faint);
  right(no, fy + 12, mono, 14, t.ink);
  const url = safe(opts.verifyUrl ?? `Verify online with this ID`);
  right(url.length > 52 ? url.slice(0, 51) + '...' : url, fy - 4, sans, 8.5, t.bright);
  right('Anyone can check this certificate on the SkillBridge verification page.', fy - 17, sans, 7.5, t.faint);

  uf?.finish();
  doc.setTitle(`Certificate of Completion - ${safe(c.courseTitle)}`); doc.setAuthor('SkillBridge'); doc.setSubject(`Certificate ${no}`); doc.setCreator('SkillBridge'); doc.setProducer('pdf-lib');
  return doc.save();
}
