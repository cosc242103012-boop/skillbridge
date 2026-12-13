// Embeds TrueType fonts into a pdf-lib document as Type0 / Identity-H fonts, WITHOUT @pdf-lib/fontkit.
// Scope: simple left-to-right glyph placement of already-shaped text (see arabicShaping.ts for shaping and bidi). Several faces can be
// combined (Latin/Cyrillic/Greek/Arabic-script, then Chinese/Japanese/Korean); each character uses the first face that has it.
// Kerning and mark positioning are not applied, which is fine for names and titles.
// Every embedded face is reduced to the glyphs actually used (subsetTrueType), so a certificate stays small even though the
// CJK font file holds ~35,000 glyphs.
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, PDFHexString, PDFName, PDFPage, PDFRef, PDFString, RGB, beginText, endText, moveText, setFillingColor, setFontAndSize, showText } from 'pdf-lib';
import { requiredGlyphChoices, toVisual } from './arabicShaping';

export const DEFAULT_FONT_PATH = path.resolve(__dirname, '../../assets/fonts/FreeSerif-Subset.ttf');
export const DEFAULT_CJK_FONT_PATH = path.resolve(__dirname, '../../assets/fonts/WenQuanYiZenHei-Subset.ttf');

export interface FontMetrics { unitsPerEm: number; ascent: number; descent: number; capHeight: number; bbox: [number, number, number, number]; numGlyphs: number; cmap: Map<number, number>; advance: (gid: number) => number }

export function parseTrueType(buf: Uint8Array): FontMetrics {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const tag = (o: number) => String.fromCharCode(buf[o], buf[o + 1], buf[o + 2], buf[o + 3]);
  const sig = dv.getUint32(0);
  if (sig !== 0x00010000 && tag(0) !== 'true') throw new Error('Not a TrueType (glyf) font. Use a .ttf file.');
  const tables: Record<string, number> = {};
  for (let i = 0, n = dv.getUint16(4); i < n; i++) tables[tag(12 + i * 16)] = dv.getUint32(12 + i * 16 + 8);
  for (const t of ['head', 'hhea', 'hmtx', 'maxp', 'cmap']) if (tables[t] === undefined) throw new Error(`Font is missing the ${t} table.`);
  const head = tables.head, hhea = tables.hhea, maxp = tables.maxp;
  const unitsPerEm = dv.getUint16(head + 18);
  const numGlyphs = dv.getUint16(maxp + 4), numHM = dv.getUint16(hhea + 34);
  const advance = (gid: number) => dv.getUint16(tables.hmtx + 4 * Math.min(gid, numHM - 1));
  const cmap = new Map<number, number>();
  const base = tables.cmap, count = dv.getUint16(base + 2);
  let best = -1, bestFmt = 0;
  for (let i = 0; i < count; i++) {
    const pid = dv.getUint16(base + 4 + i * 8), eid = dv.getUint16(base + 6 + i * 8), off = base + dv.getUint32(base + 8 + i * 8), fmt = dv.getUint16(off);
    const rank = pid === 3 && eid === 10 && fmt === 12 ? 3 : pid === 3 && eid === 1 && fmt === 4 ? 2 : pid === 0 && (fmt === 4 || fmt === 12) ? 1 : 0;
    if (rank > bestFmt) { bestFmt = rank; best = off; }
  }
  if (best < 0) throw new Error('Font has no usable Unicode cmap.');
  const fmt = dv.getUint16(best);
  if (fmt === 4) {
    const segX2 = dv.getUint16(best + 6), endO = best + 14, startO = endO + segX2 + 2, deltaO = startO + segX2, rangeO = deltaO + segX2;
    for (let s = 0; s < segX2 / 2; s++) {
      const end = dv.getUint16(endO + s * 2), start = dv.getUint16(startO + s * 2), delta = dv.getInt16(deltaO + s * 2), ro = dv.getUint16(rangeO + s * 2);
      for (let c = start; c <= end && c !== 0xffff; c++) {
        let g = 0;
        if (ro === 0) g = (c + delta) & 0xffff;
        else { const a = rangeO + s * 2 + ro + (c - start) * 2; if (a + 2 <= buf.length) { g = dv.getUint16(a); if (g) g = (g + delta) & 0xffff; } }
        if (g) cmap.set(c, g);
      }
    }
  } else if (fmt === 12) {
    for (let i = 0, n = dv.getUint32(best + 12); i < n; i++) {
      const o = best + 16 + i * 12, s = dv.getUint32(o), e = dv.getUint32(o + 4), g = dv.getUint32(o + 8);
      for (let c = s; c <= e; c++) cmap.set(c, g + (c - s));
    }
  } else throw new Error(`Unsupported cmap format ${fmt}.`);
  const os2 = tables['OS/2'];
  const cap = os2 !== undefined && dv.getUint16(os2) >= 2 && os2 + 90 <= buf.length ? dv.getInt16(os2 + 88) : 0;
  return { unitsPerEm, ascent: dv.getInt16(hhea + 4), descent: dv.getInt16(hhea + 6), capHeight: cap || Math.round(unitsPerEm * 0.7), bbox: [dv.getInt16(head + 36), dv.getInt16(head + 38), dv.getInt16(head + 40), dv.getInt16(head + 42)], numGlyphs, cmap, advance };
}


// ───────────── runtime glyph subsetter ─────────────
// Keeps every glyph ID (so the PDF's identity CID-to-GID mapping stays valid) but empties the outlines of glyphs that are not used.
// Composite glyphs pull in the glyphs they are built from. Output tables: head, hhea, maxp, hmtx, loca (long), glyf, plus cvt/fpgm/prep if present.
export function subsetTrueType(buf: Uint8Array, keep: Iterable<number>): Uint8Array {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const tag = (o: number) => String.fromCharCode(buf[o], buf[o + 1], buf[o + 2], buf[o + 3]);
  const T: Record<string, { off: number; len: number }> = {};
  for (let i = 0, n = dv.getUint16(4); i < n; i++) { const r = 12 + i * 16; T[tag(r)] = { off: dv.getUint32(r + 8), len: dv.getUint32(r + 12) }; }
  for (const t of ['head', 'hhea', 'maxp', 'hmtx', 'loca', 'glyf']) if (!T[t]) throw new Error(`Font is missing the ${t} table.`);
  const longLoca = dv.getInt16(T.head.off + 50) === 1, numGlyphs = dv.getUint16(T.maxp.off + 4);
  const loca = (g: number) => (longLoca ? dv.getUint32(T.loca.off + g * 4) : dv.getUint16(T.loca.off + g * 2) * 2);
  const need = new Set<number>([0]); const queue = [...keep].filter((g) => g >= 0 && g < numGlyphs);
  while (queue.length) {
    const g = queue.pop()!; if (need.has(g)) continue; need.add(g);
    const s = loca(g), e = loca(g + 1); if (e - s < 10) continue;
    let p = T.glyf.off + s;
    if (dv.getInt16(p) >= 0) continue; // simple glyph
    p += 10; let flags: number;
    do {
      flags = dv.getUint16(p); const idx = dv.getUint16(p + 2); if (idx < numGlyphs && !need.has(idx)) queue.push(idx);
      p += 4 + (flags & 1 ? 4 : 2); if (flags & 8) p += 2; else if (flags & 0x40) p += 4; else if (flags & 0x80) p += 8;
    } while (flags & 0x20);
  }
  const chunks: Uint8Array[] = []; const newLoca = new Uint32Array(numGlyphs + 1); let total = 0;
  for (let g = 0; g < numGlyphs; g++) {
    newLoca[g] = total;
    if (need.has(g)) { const s = loca(g), e = loca(g + 1); if (e > s) { const pad = (4 - ((e - s) % 4)) % 4; const c = new Uint8Array(e - s + pad); c.set(buf.subarray(T.glyf.off + s, T.glyf.off + e)); chunks.push(c); total += c.length; } }
  }
  newLoca[numGlyphs] = total;
  const glyf = new Uint8Array(total); let o = 0; for (const c of chunks) { glyf.set(c, o); o += c.length; }
  const locaBytes = new Uint8Array(newLoca.buffer.slice(0)); const lv = new DataView(locaBytes.buffer); for (let i = 0; i <= numGlyphs; i++) lv.setUint32(i * 4, newLoca[i]); // big-endian
  const head = new Uint8Array(buf.subarray(T.head.off, T.head.off + T.head.len)); const hv = new DataView(head.buffer); hv.setInt16(50, 1); hv.setUint32(8, 0);
  const out: [string, Uint8Array][] = [['head', head], ['hhea', buf.subarray(T.hhea.off, T.hhea.off + T.hhea.len)], ['maxp', buf.subarray(T.maxp.off, T.maxp.off + T.maxp.len)], ['hmtx', buf.subarray(T.hmtx.off, T.hmtx.off + T.hmtx.len)], ['loca', locaBytes], ['glyf', glyf]];
  for (const t of ['cvt ', 'fpgm', 'prep']) if (T[t]) out.push([t, buf.subarray(T[t].off, T[t].off + T[t].len)]);
  out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const n = out.length; let pow = 1, log = 0; while (pow * 2 <= n) { pow *= 2; log++; }
  let size = 12 + 16 * n; const offs = out.map(([, d]) => { const x = size; size += Math.ceil(d.length / 4) * 4; return x; });
  const file = new Uint8Array(size); const fv = new DataView(file.buffer);
  fv.setUint32(0, 0x00010000); fv.setUint16(4, n); fv.setUint16(6, pow * 16); fv.setUint16(8, log); fv.setUint16(10, n * 16 - pow * 16);
  const sum = (d: Uint8Array) => { let s = 0; const p = new Uint8Array(Math.ceil(d.length / 4) * 4); p.set(d); const v = new DataView(p.buffer); for (let i = 0; i < p.length; i += 4) s = (s + v.getUint32(i)) >>> 0; return s; };
  out.forEach(([t, d], i) => {
    const r = 12 + i * 16; for (let k = 0; k < 4; k++) file[r + k] = t.charCodeAt(k);
    fv.setUint32(r + 4, sum(d)); fv.setUint32(r + 8, offs[i]); fv.setUint32(r + 12, d.length); file.set(d, offs[i]);
  });
  let whole = 0; for (let i = 0; i < file.length; i += 4) whole = (whole + fv.getUint32(i)) >>> 0;
  const headIdx = out.findIndex(([t]) => t === 'head'); fv.setUint32(offs[headIdx] + 8, (0xb1b0afba - whole) >>> 0);
  return file;
}

// ───────────── loading faces ─────────────
export interface Face { path: string; name: string; bytes: Uint8Array; metrics: FontMetrics }
const faceCache = new Map<string, Face | null>();
const FACE_NAMES: Record<string, string> = { [DEFAULT_FONT_PATH]: 'SkillBridgeSerifSubset', [DEFAULT_CJK_FONT_PATH]: 'SkillBridgeCJKSubset' };
export function loadUnicodeFont(fontPath = process.env.CERT_UNICODE_FONT || DEFAULT_FONT_PATH): Face | null {
  if (faceCache.has(fontPath)) return faceCache.get(fontPath)!;
  let face: Face | null = null;
  try { const bytes = new Uint8Array(fs.readFileSync(fontPath)); face = { path: fontPath, name: FACE_NAMES[fontPath] ?? 'SkillBridgeCustomFont', bytes, metrics: parseTrueType(bytes) }; } catch { face = null; }
  faceCache.set(fontPath, face); return face;
}
/** Ordered faces: an optional custom font (CERT_UNICODE_FONT) first, then Latin/Cyrillic/Greek/Arabic-script, then Chinese/Japanese/Korean. */
export function loadFaces(): Face[] {
  const paths = [process.env.CERT_UNICODE_FONT, DEFAULT_FONT_PATH, DEFAULT_CJK_FONT_PATH].filter((p, i, a): p is string => !!p && a.indexOf(p) === i);
  return paths.map((p) => loadUnicodeFont(p)).filter((f): f is Face => !!f);
}

const MARKS_RE = /[\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/;
/** True when every character can be printed with the available faces (after shaping fallbacks). */
export function canRenderText(text: string, fontPath?: string): boolean {
  const faces = fontPath ? [loadUnicodeFont(fontPath)].filter((f): f is Face => !!f) : loadFaces(); if (!faces.length) return false;
  for (const ch of text.normalize('NFC')) {
    const cp = ch.codePointAt(0)!;
    if (cp < 0x20 || cp === 0x7f || cp === 0x200c || cp === 0x200d || MARKS_RE.test(ch)) continue;
    if (!requiredGlyphChoices(cp).some((c) => faces.some((f) => f.metrics.cmap.has(c)))) return false;
  }
  return true;
}

// ───────────── one face inside one PDF document ─────────────
class FaceEmbed {
  used = new Map<number, number[]>(); widths = new Map<number, number>(); tag: PDFName | null = null;
  readonly type0: PDFRef; private cid: PDFRef; private desc: PDFRef; private file: PDFRef; private tu: PDFRef;
  constructor(private doc: PDFDocument, readonly face: Face) { const c = doc.context; this.type0 = c.nextRef(); this.cid = c.nextRef(); this.desc = c.nextRef(); this.file = c.nextRef(); this.tu = c.nextRef(); }
  has(cp: number) { return this.face.metrics.cmap.has(cp); }
  gid(cp: number) { return this.face.metrics.cmap.get(cp) ?? 0; }
  width(gid: number) { return this.face.metrics.advance(gid); }
  note(cp: number, gid: number) {
    this.widths.set(gid, Math.round((this.face.metrics.advance(gid) * 1000) / this.face.metrics.unitsPerEm));
    if (!this.used.has(gid)) this.used.set(gid, [...String.fromCodePoint(cp).normalize('NFKC')].map((c) => c.codePointAt(0)!));
  }
  finish() {
    const ctx = this.doc.context, m = this.face.metrics, k = 1000 / m.unitsPerEm, name = this.face.name;
    const gids = [...this.widths.keys()].sort((a, b) => a - b);
    const sub = subsetTrueType(this.face.bytes, gids);
    ctx.assign(this.file, ctx.flateStream(sub, { Length1: sub.length }));
    ctx.assign(this.desc, ctx.obj({ Type: 'FontDescriptor', FontName: name, Flags: 4, FontBBox: m.bbox.map((v) => Math.round(v * k)), ItalicAngle: 0, Ascent: Math.round(m.ascent * k), Descent: Math.round(m.descent * k), CapHeight: Math.round(m.capHeight * k), StemV: 80, FontFile2: this.file }));
    ctx.assign(this.cid, ctx.obj({ Type: 'Font', Subtype: 'CIDFontType2', BaseFont: name, CIDSystemInfo: { Registry: PDFString.of('Adobe'), Ordering: PDFString.of('Identity'), Supplement: 0 }, FontDescriptor: this.desc, DW: 1000, W: gids.flatMap((g) => [g, [this.widths.get(g)!]]), CIDToGIDMap: 'Identity' }));
    ctx.assign(this.type0, ctx.obj({ Type: 'Font', Subtype: 'Type0', BaseFont: name, Encoding: 'Identity-H', DescendantFonts: [this.cid], ToUnicode: this.tu }));
    const hex16 = (cps: number[]) => cps.map((c) => { const s = String.fromCodePoint(c); let h = ''; for (let i = 0; i < s.length; i++) h += s.charCodeAt(i).toString(16).padStart(4, '0'); return h; }).join('');
    const entries = [...this.used.entries()].sort((a, b) => a[0] - b[0]).map(([g, cps]) => `<${g.toString(16).padStart(4, '0')}> <${hex16(cps)}>`);
    const blocks: string[] = []; for (let i = 0; i < entries.length; i += 100) { const part = entries.slice(i, i + 100); blocks.push(`${part.length} beginbfchar\n${part.join('\n')}\nendbfchar`); }
    ctx.assign(this.tu, ctx.flateStream(`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${blocks.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`));
  }
}

/** All faces for one PDF document. Call finish() once, after all drawing and before doc.save(). Faces never used add nothing to the file. */
export class PdfUnicodeFont {
  private faces: FaceEmbed[]; private pageTags = new Map<string, PDFName>();
  private constructor(private doc: PDFDocument, faces: Face[]) { this.faces = faces.map((f) => new FaceEmbed(doc, f)); }
  static create(doc: PDFDocument, fontPath?: string): PdfUnicodeFont | null {
    const faces = fontPath ? [loadUnicodeFont(fontPath)].filter((f): f is Face => !!f) : loadFaces();
    return faces.length ? new PdfUnicodeFont(doc, faces) : null;
  }
  canRender(text: string) { return canRenderText(text); }
  private runs(text: string) {
    const runs: { face: FaceEmbed; items: { cp: number; gid: number }[] }[] = [];
    for (const cp of toVisual(text)) {
      const face = this.faces.find((f) => f.has(cp)) ?? this.faces[0]; const gid = face.has(cp) ? face.gid(cp) : face.gid(0x3f);
      const last = runs[runs.length - 1]; if (last && last.face === face) last.items.push({ cp, gid }); else runs.push({ face, items: [{ cp, gid }] });
    }
    return runs;
  }
  widthOfTextAtSize(text: string, size: number) { return this.runs(text).reduce((a, r) => a + r.items.reduce((s, g) => s + r.face.width(g.gid), 0) * size / r.face.face.metrics.unitsPerEm, 0); }
  heightAtSize(size: number) { const m = this.faces[0].face.metrics; return (m.ascent * size) / m.unitsPerEm; }
  drawText(page: PDFPage, text: string, o: { x: number; y: number; size: number; color: RGB }) {
    const runs = this.runs(text); if (!runs.length) return;
    const ops = [beginText(), setFillingColor(o.color), moveText(o.x, o.y)];
    for (const r of runs) {
      const key = `${r.face.face.name}`; let tag = this.pageTags.get(key + page.ref.tag);
      if (!tag) { tag = page.node.newFontDictionary(`SBU${this.faces.indexOf(r.face) + 1}`, r.face.type0); this.pageTags.set(key + page.ref.tag, tag); }
      for (const { cp, gid } of r.items) r.face.note(cp, gid);
      ops.push(setFontAndSize(tag, o.size), showText(PDFHexString.of(r.items.map((x) => x.gid.toString(16).padStart(4, '0')).join(''))));
    }
    ops.push(endText()); page.pushOperators(...ops);
  }
  /** Faces that were never drawn with are not written at all (their reserved references stay unused). */
  finish() { for (const f of this.faces) if (f.widths.size) f.finish(); }
}
