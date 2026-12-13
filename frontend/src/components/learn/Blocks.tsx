import { useState } from 'react';
import { Check, Copy, Info, Lightbulb, TriangleAlert } from 'lucide-react';
import { Reveal } from '../Reveal';
import type { Block, Inline } from '../../lib/learnTypes';

// Lesson content arrives as parsed blocks from the server, so nothing here ever injects raw HTML.
export function Inlines({ items }: { items: Inline[] }) {
  return <>{items.map((i, k) =>
    i.t === 'bold' ? <strong key={k} className="font-semibold text-white">{i.text}</strong>
    : i.t === 'code' ? <code key={k} className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[0.88em] text-brand-bright">{i.text}</code>
    : i.t === 'link' && i.href ? <a key={k} href={i.href} target="_blank" rel="noopener noreferrer" className="text-brand-bright underline underline-offset-2">{i.text}</a>
    : <span key={k}>{i.text}</span>)}</>;
}

export function CodeBlock({ code, label }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard may be blocked */ }
  };
  return (
    <figure className="my-5 overflow-hidden rounded-2xl border border-white/10 bg-[#0a1020]">
      <figcaption className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-xs text-[var(--muted)]">
        <span>{label ?? 'Code'}</span>
        <button onClick={copy} className="flex items-center gap-1.5 rounded-md px-2 py-1 hover:bg-white/10" aria-label="Copy code">{copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}{copied ? 'Copied' : 'Copy'}</button>
      </figcaption>
      <pre className="overflow-x-auto p-4 text-[13px] leading-relaxed"><code className="font-mono">{code}</code></pre>
    </figure>
  );
}

const callout = { tip: { icon: Lightbulb, cls: 'border-emerald-400/40 bg-emerald-400/10', label: 'Tip' }, note: { icon: Info, cls: 'border-brand-bright/40 bg-brand/10', label: 'Note' }, warning: { icon: TriangleAlert, cls: 'border-amber-400/40 bg-amber-400/10', label: 'Warning' } };

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-4 leading-relaxed text-[#d5dcec]">
      {blocks.map((b, i) => {
        let el;
        if (b.type === 'heading') el = <h3 className={`font-display font-semibold text-white ${b.level === 2 ? 'mt-6 text-xl' : 'mt-4 text-lg'}`}>{b.text}</h3>;
        else if (b.type === 'paragraph') el = <p><Inlines items={b.inline} /></p>;
        else if (b.type === 'list') { const L = b.ordered ? 'ol' : 'ul'; el = <L className={`space-y-1.5 pl-6 ${b.ordered ? 'list-decimal' : 'list-disc'} marker:text-brand-bright`}>{b.items.map((it, k) => <li key={k}><Inlines items={it} /></li>)}</L>; }
        else if (b.type === 'code') el = <CodeBlock code={b.code} label={b.language !== 'text' ? b.language : undefined} />;
        else { const c = callout[b.kind], Icon = c.icon; el = <div className={`flex gap-3 rounded-xl border p-4 text-sm ${c.cls}`} role="note"><Icon size={18} className="mt-0.5 shrink-0" /><p><b>{c.label}: </b><Inlines items={b.inline} /></p></div>; }
        return <Reveal key={i} y={16}>{el}</Reveal>;
      })}
    </div>
  );
}
