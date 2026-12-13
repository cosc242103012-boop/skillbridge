// Small, safe Markdown subset used for lesson content. Parsed once on the server into blocks so the web page
// and the PDF generator render the same structure. No raw HTML is ever passed through.
export type Inline = { t: 'text' | 'bold' | 'code' | 'link'; text: string; href?: string };
export type Block =
  | { type: 'heading'; level: 2 | 3 | 4; text: string }
  | { type: 'paragraph'; inline: Inline[] }
  | { type: 'list'; ordered: boolean; items: Inline[][] }
  | { type: 'code'; language: string; code: string }
  | { type: 'callout'; kind: 'tip' | 'note' | 'warning'; inline: Inline[] };

const SAFE_HREF = /^(https?:\/\/|\/|#)/i; // blocks javascript:, data: and similar schemes

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  const re = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m.index > last) out.push({ t: 'text', text: src.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ t: 'code', text: m[1] });
    else if (m[2] !== undefined) out.push({ t: 'bold', text: m[2] });
    else if (SAFE_HREF.test(m[4])) out.push({ t: 'link', text: m[3], href: m[4] });
    else out.push({ t: 'text', text: m[3] });
    last = re.lastIndex;
  }
  if (last < src.length) out.push({ t: 'text', text: src.slice(last) });
  return out;
}

export const inlineText = (inline: Inline[]): string => inline.map((i) => i.text).join('');

export function parseMarkdown(md: string): Block[] {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;
  const isSpecial = (l: string) => /^(#{1,4}\s|```|>\s?|[-*]\s+|\d+[.)]\s+)/.test(l);
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const fence = /^```\s*([\w+#-]*)\s*$/.exec(line);
    if (fence) {
      const code: string[] = []; i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) code.push(lines[i++]);
      i++; blocks.push({ type: 'code', language: fence[1] || 'text', code: code.join('\n') }); continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) { blocks.push({ type: 'heading', level: Math.min(Math.max(h[1].length, 2), 4) as 2 | 3 | 4, text: h[2].trim() }); i++; continue; }
    if (/^>\s?/.test(line)) {
      const q: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ''));
      const text = q.join(' ').trim();
      const k = /^\*\*(tip|note|warning)[:.]?\*\*[:.]?\s*/i.exec(text);
      blocks.push({ type: 'callout', kind: k ? (k[1].toLowerCase() as 'tip' | 'note' | 'warning') : 'note', inline: parseInline(k ? text.slice(k[0].length) : text) });
      continue;
    }
    const li = /^([-*]|\d+[.)])\s+/.exec(line);
    if (li) {
      const ordered = /\d/.test(li[1]); const items: Inline[][] = [];
      while (i < lines.length) {
        const m = /^([-*]|\d+[.)])\s+(.*)$/.exec(lines[i]);
        if (!m || /\d/.test(m[1]) !== ordered) break;
        items.push(parseInline(m[2])); i++;
      }
      blocks.push({ type: 'list', ordered, items }); continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !isSpecial(lines[i])) para.push(lines[i++].trim());
    if (para.length) blocks.push({ type: 'paragraph', inline: parseInline(para.join(' ')) });
    else i++; // safety: never loop forever on an unexpected line
  }
  return blocks;
}
