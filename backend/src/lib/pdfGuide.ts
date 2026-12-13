// Course guide and roadmap PDF generator (pdf-lib, pure JavaScript: no native build step).
// A4 pages, cover, table of contents with page numbers, headings, wrapped text, code blocks, callouts,
// checklists, quiz practice questions with an answer key, headers and "Page n of N" footers.
import { PDFDocument, PDFFont, PDFPage, RGB, StandardFonts, rgb } from 'pdf-lib';
import { parseMarkdown, parseInline, type Block, type Inline } from './markdown';
import type { CourseContent } from './courseSchema';

const A4: [number, number] = [595.28, 841.89];
const M = { left: 56, right: 56, top: 70, bottom: 64 };
const W = A4[0] - M.left - M.right;
const C = {
  ink: rgb(0.1, 0.13, 0.21), gray: rgb(0.4, 0.44, 0.53), light: rgb(0.93, 0.95, 0.98), rule: rgb(0.8, 0.84, 0.9),
  blue: rgb(0.2, 0.47, 0.96), purple: rgb(0.49, 0.36, 1), codeBg: rgb(0.95, 0.96, 0.98),
  tip: rgb(0.06, 0.62, 0.45), note: rgb(0.2, 0.47, 0.96), warning: rgb(0.85, 0.45, 0.05),
};

interface Run { text: string; font: PDFFont; color: RGB; size?: number }
interface TocEntry { level: 1 | 2; text: string; page: number }

export interface GuideOptions { kind: 'guide' | 'roadmap' }

class Builder {
  doc!: PDFDocument; regular!: PDFFont; bold!: PDFFont; mono!: PDFFont; monoBold!: PDFFont;
  page!: PDFPage; y = 0; toc: TocEntry[] = []; chars = new Set<number>();
  tocPages: PDFPage[] = []; coverPage!: PDFPage;

  static async create() {
    const b = new Builder();
    b.doc = await PDFDocument.create();
    b.regular = await b.doc.embedFont(StandardFonts.Helvetica);
    b.bold = await b.doc.embedFont(StandardFonts.HelveticaBold);
    b.mono = await b.doc.embedFont(StandardFonts.Courier);
    b.monoBold = await b.doc.embedFont(StandardFonts.CourierBold);
    b.chars = new Set(b.regular.getCharacterSet());
    return b;
  }

  // Standard PDF fonts only cover Latin-1; map common symbols and replace anything else so drawing never throws.
  clean(s: string): string {
    const map: Record<string, string> = { '→': '->', '←': '<-', '✓': 'x', '✔': 'x', '≥': '>=', '≤': '<=', '≠': '!=', '…': '...', '\u00a0': ' ', '\t': '    ', '‑': '-', '−': '-' };
    let out = '';
    for (const ch of s) {
      const m = map[ch]; if (m !== undefined) { out += m; continue; }
      const cp = ch.codePointAt(0)!;
      out += cp === 10 || cp === 13 ? ' ' : this.chars.has(cp) ? ch : '?';
    }
    return out;
  }

  newPage(): PDFPage { this.page = this.doc.addPage(A4); this.y = A4[1] - M.top; return this.page; }
  ensure(h: number) { if (this.y - h < M.bottom) this.newPage(); }
  get pageNo() { return this.doc.getPageCount(); }

  width(run: Run, text = run.text) { return run.font.widthOfTextAtSize(text, run.size ?? 10.5); }

  // Greedy word wrap across mixed-style runs; very long words are broken by characters.
  wrap(runs: Run[], maxW: number): Run[][] {
    const lines: Run[][] = []; let line: Run[] = []; let w = 0;
    const flush = () => { while (line.length && /^\s+$/.test(line[line.length - 1].text)) line.pop(); lines.push(line); line = []; w = 0; };
    for (const r of runs) {
      for (const part of this.clean(r.text).split(/(\s+)/).filter(Boolean)) {
        const isSpace = /^\s+$/.test(part);
        const piece: Run = { ...r, text: isSpace ? ' ' : part };
        const pw = this.width(piece);
        if (isSpace) { if (line.length) { line.push(piece); w += pw; } continue; }
        if (w + pw > maxW && line.length) flush();
        if (pw > maxW) {
          let chunk = '';
          for (const ch of part) {
            if (this.width(piece, chunk + ch) > maxW - w && chunk) { line.push({ ...r, text: chunk }); flush(); chunk = ''; }
            chunk += ch;
          }
          if (chunk) { line.push({ ...r, text: chunk }); w += this.width(piece, chunk); }
          continue;
        }
        line.push(piece); w += pw;
      }
    }
    if (line.length) flush();
    return lines.length ? lines : [[]];
  }

  runsOf(inline: Inline[], size: number, base = this.regular, color = C.ink): Run[] {
    return inline.flatMap<Run>((i) => {
      if (i.t === 'bold') return [{ text: i.text, font: this.bold, color, size }];
      if (i.t === 'code') return [{ text: i.text, font: this.mono, color: C.purple, size: size - 0.5 }];
      if (i.t === 'link') return [{ text: i.text, font: base, color: C.blue, size }, ...(i.href?.startsWith('http') ? [{ text: ` (${i.href})`, font: base, color: C.gray, size: size - 1.5 }] : [])];
      return [{ text: i.text, font: base, color, size }];
    });
  }

  drawLines(lines: Run[][], x: number, lineH: number, firstPrefix?: Run) {
    lines.forEach((ln, idx) => {
      this.ensure(lineH);
      let cx = x;
      if (idx === 0 && firstPrefix) this.page.drawText(this.clean(firstPrefix.text), { x: x - 14, y: this.y - lineH + 4, size: firstPrefix.size ?? 10.5, font: firstPrefix.font, color: firstPrefix.color });
      for (const r of ln) { this.page.drawText(r.text, { x: cx, y: this.y - lineH + 4, size: r.size ?? 10.5, font: r.font, color: r.color }); cx += this.width(r); }
      this.y -= lineH;
    });
  }

  paragraph(inline: Inline[], opts: { size?: number; x?: number; gap?: number; color?: RGB } = {}) {
    const size = opts.size ?? 10.5, x = opts.x ?? M.left;
    const lines = this.wrap(this.runsOf(inline, size, this.regular, opts.color ?? C.ink), M.left + W - x);
    this.drawLines(lines, x, size * 1.45);
    this.y -= opts.gap ?? 6;
  }
  text(s: string, opts: { size?: number; bold?: boolean; color?: RGB; x?: number; gap?: number } = {}) {
    this.paragraph([{ t: 'text', text: s }], { ...opts, color: opts.color });
    return this;
  }

  heading(level: 1 | 2 | 3 | 4, text: string, toc = false) {
    const size = { 1: 22, 2: 16, 3: 13, 4: 11.5 }[level];
    this.ensure(size * 2 + 40);
    this.y -= level === 1 ? 6 : level === 2 ? 10 : 6;
    if (toc && (level === 1 || level === 2)) this.toc.push({ level: level as 1 | 2, text, page: this.pageNo });
    const lines = this.wrap([{ text, font: this.bold, color: level <= 2 ? C.ink : C.blue, size }], W);
    this.drawLines(lines, M.left, size * 1.3);
    if (level <= 2) { this.page.drawLine({ start: { x: M.left, y: this.y + 2 }, end: { x: M.left + W, y: this.y + 2 }, thickness: level === 1 ? 1.5 : 0.6, color: level === 1 ? C.blue : C.rule }); this.y -= 6; }
    else this.y -= 2;
  }

  list(items: Inline[][], ordered: boolean) {
    items.forEach((it, i) => {
      const lines = this.wrap(this.runsOf(it, 10.5), W - 18);
      this.ensure(15);
      this.drawLines(lines, M.left + 18, 15, { text: ordered ? `${i + 1}.` : '\u2022', font: this.regular, color: C.blue });
      this.y -= 2;
    });
    this.y -= 4;
  }

  checklist(items: string[]) {
    for (const it of items) {
      const lines = this.wrap([{ text: it, font: this.regular, color: C.ink, size: 10.5 }], W - 24);
      this.ensure(16);
      this.page.drawRectangle({ x: M.left, y: this.y - 12, width: 9, height: 9, borderColor: C.blue, borderWidth: 1 });
      this.drawLines(lines, M.left + 20, 15);
      this.y -= 2;
    }
    this.y -= 4;
  }

  code(code: string, label?: string) {
    const size = 8.5, lh = 11.5, pad = 7, cw = this.mono.widthOfTextAtSize('M', size), max = Math.max(20, Math.floor((W - pad * 2) / cw));
    const rows: string[] = [];
    for (const raw of code.replace(/\r/g, '').split('\n')) {
      let s = this.clean(raw).replace(/\s+$/, '');
      if (!s) { rows.push(''); continue; }
      while (s.length > max) { rows.push(s.slice(0, max)); s = '  ' + s.slice(max); }
      rows.push(s);
    }
    if (label) { this.ensure(lh * 3 + 16); this.text(label, { size: 8.5, color: C.gray, gap: 2 }); }
    let i = 0;
    while (i < rows.length) {
      this.ensure(lh * 2 + pad * 2);
      const fit = Math.max(1, Math.min(rows.length - i, Math.floor((this.y - M.bottom - pad * 2) / lh)));
      const chunk = rows.slice(i, i + fit);
      const h = chunk.length * lh + pad * 2;
      this.page.drawRectangle({ x: M.left, y: this.y - h, width: W, height: h, color: C.codeBg, borderColor: C.rule, borderWidth: 0.5 });
      chunk.forEach((r, k) => { if (r) this.page.drawText(r, { x: M.left + pad, y: this.y - pad - (k + 1) * lh + 3, size, font: this.mono, color: C.ink }); });
      this.y -= h; i += fit;
    }
    this.y -= 8;
  }

  callout(kind: 'tip' | 'note' | 'warning', inline: Inline[]) {
    const color = C[kind];
    const label: Run = { text: kind.toUpperCase() + ': ', font: this.bold, color, size: 9.5 };
    const lines = this.wrap([label, ...this.runsOf(inline, 10)], W - 16);
    const lh = 14.5, h = lines.length * lh + 8;
    this.ensure(Math.min(h, 120));
    if (this.y - h < M.bottom) this.newPage();
    this.page.drawRectangle({ x: M.left, y: this.y - h, width: W, height: h, color: C.light });
    this.page.drawRectangle({ x: M.left, y: this.y - h, width: 3, height: h, color });
    this.y -= 4; this.drawLines(lines, M.left + 12, lh); this.y -= 8;
  }

  blocks(bs: Block[]) {
    for (const b of bs) {
      if (b.type === 'heading') this.heading(b.level === 2 ? 3 : 4, b.text);
      else if (b.type === 'paragraph') this.paragraph(b.inline);
      else if (b.type === 'list') this.list(b.items, b.ordered);
      else if (b.type === 'code') this.code(b.code, b.language !== 'text' ? b.language : undefined);
      else this.callout(b.kind, b.inline);
    }
  }

  tocRowsPerPage() { return Math.floor((A4[1] - M.top - M.bottom - 40) / 17); }

  drawToc(entries: TocEntry[]) {
    const per = this.tocRowsPerPage();
    entries.forEach((e, i) => {
      const page = this.tocPages[Math.floor(i / per)], row = i % per;
      const y = A4[1] - M.top - 46 - row * 17, size = e.level === 1 ? 10.5 : 9.5, font = e.level === 1 ? this.bold : this.regular, x = M.left + (e.level === 1 ? 0 : 16);
      const label = this.clean(e.text), num = String(e.page);
      let shown = label; const room = W - (x - M.left) - 34;
      while (font.widthOfTextAtSize(shown, size) > room && shown.length > 4) shown = shown.slice(0, -1);
      if (shown !== label) shown = shown.slice(0, -1) + '...';
      page.drawText(shown, { x, y, size, font, color: e.level === 1 ? C.ink : C.gray });
      const tw = font.widthOfTextAtSize(shown, size), nw = font.widthOfTextAtSize(num, size);
      const dots = '. '.repeat(Math.max(0, Math.floor((W - (x - M.left) - tw - nw - 14) / this.regular.widthOfTextAtSize('. ', size))));
      page.drawText(dots, { x: x + tw + 6, y, size, font: this.regular, color: C.rule });
      page.drawText(num, { x: M.left + W - nw, y, size, font, color: C.ink });
    });
  }
}

const qLetter = (i: number) => String.fromCharCode(65 + i);

export async function buildPdf(c: CourseContent, opts: GuideOptions): Promise<Uint8Array> {
  const b = await Builder.create();
  const guide = opts.kind === 'guide';
  const lessonCount = c.modules.reduce((n, m) => n + m.lessons.length, 0);
  const mini = c.projects.filter((p) => !p.isFinal), final = c.projects.find((p) => p.isFinal);

  // ── cover ──
  b.coverPage = b.newPage();
  b.page.drawRectangle({ x: 0, y: 0, width: A4[0], height: A4[1], color: rgb(0.03, 0.05, 0.1) });
  b.page.drawRectangle({ x: 0, y: A4[1] - 12, width: A4[0], height: 12, color: C.blue });
  b.page.drawText('SKILLBRIDGE', { x: M.left, y: A4[1] - 100, size: 13, font: b.bold, color: rgb(0.34, 0.59, 1) });
  b.page.drawText(guide ? 'COURSE GUIDE' : 'LEARNING ROADMAP', { x: M.left, y: A4[1] - 118, size: 9.5, font: b.regular, color: rgb(0.67, 0.71, 0.8) });
  const title = b.wrap([{ text: c.title, font: b.bold, color: rgb(1, 1, 1), size: 36 }], W);
  let ty = A4[1] - 250; for (const ln of title) { let cx = M.left; for (const r of ln) { b.page.drawText(r.text, { x: cx, y: ty, size: 36, font: r.font, color: r.color }); cx += b.width(r); } ty -= 44; }
  const sub = b.wrap([{ text: c.summary, font: b.regular, color: rgb(0.67, 0.71, 0.8), size: 13 }], W - 40);
  ty -= 8; for (const ln of sub) { let cx = M.left; for (const r of ln) { b.page.drawText(r.text, { x: cx, y: ty, size: 13, font: r.font, color: r.color }); cx += b.width(r); } ty -= 19; }
  const meta = [`Level: ${c.difficulty.charAt(0) + c.difficulty.slice(1).toLowerCase()}`, `About ${c.estimatedHours} hours`, `${c.modules.length} stages, ${lessonCount} lessons`, `${c.projects.length} project${c.projects.length === 1 ? '' : 's'}`];
  meta.forEach((m, i) => b.page.drawText(b.clean(m), { x: M.left, y: 150 - i * 18, size: 11, font: b.regular, color: rgb(0.85, 0.88, 0.95) }));

  // ── reserve table-of-contents pages (filled in at the end, once page numbers are known) ──
  const tocEstimate = 4 + c.modules.length + (guide ? lessonCount : 0) + 6;
  const tocPageCount = Math.max(1, Math.ceil(tocEstimate / b.tocRowsPerPage()));
  for (let i = 0; i < tocPageCount; i++) {
    const p = b.newPage(); b.tocPages.push(p);
    if (i === 0) p.drawText('Contents', { x: M.left, y: A4[1] - M.top - 8, size: 22, font: b.bold, color: C.ink });
  }

  // ── overview ──
  b.newPage();
  b.heading(1, 'About this course', true);
  for (const para of c.overview.split(/\n{2,}/)) b.paragraph(parseInline(para.replace(/\n/g, ' ')));
  b.heading(3, 'What you will learn'); b.list(c.objectives.map((o) => parseInline(o)), false);
  if (c.prerequisites.length) { b.heading(3, 'Prerequisites'); b.list(c.prerequisites.map((o) => parseInline(o)), false); }
  b.heading(3, 'How to use this ' + (guide ? 'guide' : 'roadmap'));
  b.paragraph(parseInline(guide
    ? 'Work through the stages in order. Read each lesson, run the examples yourself, and attempt every exercise before checking the hints in the answer key at the back. Tick the checklist at the end as you finish each item.'
    : 'Follow the stages in order. Each stage lists its lessons, the quiz that closes it and the projects that prove the skill. Tick the checklist as you go. The full lessons are in the Course Guide PDF and on SkillBridge.'));

  // ── roadmap ──
  b.heading(1, 'Learning roadmap', true);
  if (c.roadmapSummary) b.paragraph(parseInline(c.roadmapSummary));
  c.modules.forEach((m, i) => {
    b.heading(3, `Stage ${i + 1}: ${m.title}`);
    if (m.summary) b.paragraph(parseInline(m.summary), { gap: 3 });
    b.list(m.lessons.map((l) => parseInline(`${l.title} (${l.estimatedMinutes} min)`)), false);
    if (m.quiz) b.paragraph(parseInline(`**Stage quiz:** ${m.quiz.title} (pass mark ${m.quiz.passMarkPercent}%)`), { gap: 3 });
  });
  if (mini.length || final) b.paragraph(parseInline(`**Projects:** ${[...mini.map((p) => p.title), ...(final ? [`${final.title} (final project)`] : [])].join('; ')}`));
  if (c.finalExam) b.paragraph(parseInline(`**Final exam:** ${c.finalExam.title} (pass mark ${c.finalExam.passMarkPercent}%)`));

  // ── lessons (guide only) ──
  if (guide) {
    c.modules.forEach((m, mi) => {
      b.newPage();
      b.heading(1, `Stage ${mi + 1}: ${m.title}`, true);
      if (m.summary) b.paragraph(parseInline(m.summary), { color: C.gray });
      m.lessons.forEach((l, li) => {
        b.heading(2, `${mi + 1}.${li + 1}  ${l.title}`, true);
        b.paragraph(parseInline(`Estimated time: ${l.estimatedMinutes} minutes`), { size: 9, color: C.gray, gap: 4 });
        b.blocks(parseMarkdown(l.content));
        l.codeExamples.forEach((ex) => b.code(ex.code, `${ex.title} (${ex.language})`));
        if (l.exercises.length) {
          b.heading(3, 'Practice exercises');
          l.exercises.forEach((e, ei) => {
            b.paragraph(parseInline(`**Exercise ${ei + 1}.** ${e.prompt}`), { gap: 3 });
            if (e.starterCode) b.code(e.starterCode, 'Starter code');
          });
        }
      });
      if (m.quiz) {
        b.heading(3, `Practice questions: ${m.quiz.title}`);
        m.quiz.questions.forEach((q, qi) => {
          b.paragraph(parseInline(`**${qi + 1}.** ${q.prompt}`), { gap: 2 });
          b.list(q.options.map((o, oi) => parseInline(`${qLetter(oi)}) ${o}`)), false);
        });
      }
    });
    if (c.finalExam) {
      b.newPage(); b.heading(1, 'Final exam practice questions', true);
      c.finalExam.questions.forEach((q, qi) => { b.paragraph(parseInline(`**${qi + 1}.** ${q.prompt}`), { gap: 2 }); b.list(q.options.map((o, oi) => parseInline(`${qLetter(oi)}) ${o}`)), false); });
    }
  }

  // ── projects ──
  if (c.projects.length) {
    b.newPage(); b.heading(1, 'Practice projects', true);
    c.projects.forEach((p) => {
      b.heading(3, `${p.isFinal ? 'Final project' : 'Mini project'}: ${p.title}`);
      b.paragraph(parseInline(p.brief));
      if (p.deliverables.length) { b.paragraph(parseInline('**Deliverables**'), { gap: 2 }); b.checklist(p.deliverables); }
    });
  }

  // ── resources ──
  if (c.resources.length) {
    b.heading(1, 'Useful learning resources', true);
    b.list(c.resources.map((r) => [{ t: 'bold', text: r.title }, { t: 'text', text: ` (${r.kind}): ${r.url}` }] as Inline[]), false);
  }

  // ── checklist ──
  b.heading(1, 'Completion checklist', true);
  c.modules.forEach((m, mi) => {
    b.heading(4, `Stage ${mi + 1}: ${m.title}`);
    b.checklist([...m.lessons.map((l) => `Lesson: ${l.title}`), ...(m.quiz ? [`Pass the stage quiz (${m.quiz.passMarkPercent}% or higher)`] : [])]);
  });
  b.heading(4, 'Projects and final assessment');
  b.checklist([...c.projects.map((p) => `${p.isFinal ? 'Final project' : 'Mini project'}: ${p.title}`), ...(c.finalExam ? [`Pass the final exam (${c.finalExam.passMarkPercent}% or higher)`] : [])]);

  // ── answer key and hints ──
  if (guide) {
    b.newPage(); b.heading(1, 'Answer key and hints', true);
    const key = (q: { prompt: string; options: string[]; correctIndex: number; explanation?: string | null }, n: number) =>
      b.paragraph(parseInline(`**${n}.** ${qLetter(q.correctIndex)}) ${q.options[q.correctIndex]}${q.explanation ? ` - ${q.explanation}` : ''}`), { gap: 3 });
    c.modules.forEach((m, mi) => {
      const hints = m.lessons.flatMap((l) => l.exercises.filter((e) => e.solutionNote).map((e) => ({ l: l.title, note: e.solutionNote as string })));
      if (!m.quiz && !hints.length) return;
      b.heading(3, `Stage ${mi + 1}: ${m.title}`);
      m.quiz?.questions.forEach((q, qi) => key(q, qi + 1));
      hints.forEach((h) => b.paragraph(parseInline(`**Hint (${h.l}):** ${h.note}`), { gap: 3 }));
    });
    if (c.finalExam) { b.heading(3, 'Final exam'); c.finalExam.questions.forEach((q, qi) => key(q, qi + 1)); }
  }

  // ── fill the reserved table of contents, then add headers and footers ──
  b.drawToc(b.toc);
  const pages = b.doc.getPages(), total = pages.length;
  pages.forEach((p, i) => {
    if (i === 0) return;
    p.drawText(b.clean(c.title), { x: M.left, y: A4[1] - 36, size: 8.5, font: b.regular, color: C.gray });
    p.drawText(guide ? 'SkillBridge Course Guide' : 'SkillBridge Learning Roadmap', { x: A4[0] - M.right - b.regular.widthOfTextAtSize(guide ? 'SkillBridge Course Guide' : 'SkillBridge Learning Roadmap', 8.5), y: A4[1] - 36, size: 8.5, font: b.regular, color: C.gray });
    p.drawLine({ start: { x: M.left, y: A4[1] - 42 }, end: { x: A4[0] - M.right, y: A4[1] - 42 }, thickness: 0.4, color: C.rule });
    const label = `Page ${i + 1} of ${total}`;
    p.drawText(label, { x: A4[0] / 2 - b.regular.widthOfTextAtSize(label, 8.5) / 2, y: 34, size: 8.5, font: b.regular, color: C.gray });
  });
  b.doc.setTitle(`${c.title} - ${guide ? 'Course Guide' : 'Learning Roadmap'}`);
  b.doc.setAuthor('SkillBridge'); b.doc.setCreator('SkillBridge'); b.doc.setProducer('pdf-lib');
  return b.doc.save();
}

export const buildGuidePdf = (c: CourseContent) => buildPdf(c, { kind: 'guide' });
export const buildRoadmapPdf = (c: CourseContent) => buildPdf(c, { kind: 'roadmap' });
