import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Reveal, SplitText } from '../components/Reveal';
import { Skeleton } from '../components/Skeleton';
import ProjectCard, { type ProjectView } from '../components/opportunity/ProjectCard';
import { ErrorBox, Pager } from '../components/opportunity/parts';
import { api } from '../lib/api';
import { toQuery, type Page } from '../lib/opportunities';

type Item = ProjectView & { owner: { name: string; portfolioSlug: string } };
type Result = Page<Item> & { tech: string[] };

// Student projects from portfolios that their owners chose to publish.
export default function Projects() {
  const [sp, setSp] = useSearchParams(); const get = (k: string) => sp.get(k) ?? '';
  const [text, setText] = useState(get('q')); const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState(''); const [loading, setLoading] = useState(true);
  const page = Math.max(1, Number(get('page')) || 1);
  const set = (patch: Record<string, string>) => { const n = new URLSearchParams(sp); for (const [k, v] of Object.entries(patch)) { if (v) n.set(k, v); else n.delete(k); } if (!('page' in patch)) n.delete('page'); setSp(n, { replace: true }); };
  useEffect(() => { const t = setTimeout(() => { if (text.trim() !== get('q')) set({ q: text.trim() }); }, 350); return () => clearTimeout(t); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  const qs = toQuery({ q: get('q'), tech: get('tech'), page, pageSize: 12 });
  useEffect(() => {
    let live = true; setLoading(true); setError('');
    api<Result>(`/showcase${qs}`).then((r) => live && setData(r)).catch((e) => live && setError(e instanceof Error ? e.message : 'Could not load projects.')).finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [qs]);
  const chip = (on: boolean) => `rounded-full border px-4 py-1.5 text-sm transition-colors ${on ? 'border-brand-bright bg-brand/20' : 'border-white/15 text-[var(--muted)] hover:text-white'}`;

  return (
    <main className="container-x pb-24 pt-36">
      <h1 className="text-5xl font-bold"><SplitText text="Project showcase" /></h1>
      <p className="mt-4 max-w-xl text-[var(--muted)]">Real projects built by SkillBridge students. Want yours here? <Link to="/student/portfolio" className="text-brand-bright">Build your portfolio</Link> and publish it.</p>
      <div className="mt-8 flex flex-col gap-4">
        <div className="relative max-w-md"><Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><input className="input !pl-11" type="search" placeholder="Search projects or students" aria-label="Search projects" value={text} onChange={(e) => setText(e.target.value)} /></div>
        {data && data.tech.length > 0 && <div className="flex flex-wrap gap-2" role="group" aria-label="Technology"><button onClick={() => set({ tech: '' })} aria-pressed={!get('tech')} className={chip(!get('tech'))}>All</button>{data.tech.map((t) => <button key={t} onClick={() => set({ tech: t })} aria-pressed={get('tech') === t} className={chip(get('tech') === t)}>{t}</button>)}</div>}
      </div>
      {error && <div className="mt-8"><ErrorBox>{error}</ErrorBox></div>}
      {loading && !data && <div className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-80" />)}</div>}
      {data && <>
        <div className={`mt-10 grid gap-8 transition-opacity md:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>{data.items.map((p, i) => <Reveal key={p.id} delay={(i % 3) * 0.08}><ProjectCard p={p} owner={p.owner} /></Reveal>)}</div>
        {data.items.length === 0 && !loading && <p className="mt-10 text-[var(--muted)]">{get('q') || get('tech') ? 'No projects match. Try a different search or technology.' : 'No projects have been published yet. Be the first: build your portfolio and publish it.'}</p>}
        <Pager page={data.page} totalPages={data.totalPages} onPage={(p) => { set({ page: String(p) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
      </>}
    </main>
  );
}
