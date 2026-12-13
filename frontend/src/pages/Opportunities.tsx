import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Reveal, SplitText } from '../components/Reveal';
import { Skeleton } from '../components/Skeleton';
import { ErrorBox, EmptyIcon, OpportunityCard, Pager } from '../components/opportunity/parts';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { toQuery, type Opp, type Page } from '../lib/opportunities';

type Result = Page<Opp> & { categories: string[]; matchSortCapped: boolean };
const PAGE_SIZE = 10;

// Filters live in the URL (?q=&category=&mode=&sort=&page=), so a search can be shared and the back button works.
export default function Opportunities({ type }: { type: 'job' | 'internship' }) {
  const { user } = useAuth(); const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const get = (k: string) => sp.get(k) ?? '';
  const [text, setText] = useState(get('q'));
  const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState(''); const [loading, setLoading] = useState(true);
  const label = type === 'job' ? 'Jobs' : 'Internships';
  const isStudent = user?.role === 'STUDENT';
  const page = Math.max(1, Number(get('page')) || 1);

  const set = useCallback((patch: Record<string, string>) => {
    const next = new URLSearchParams(sp); for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    if (!('page' in patch)) next.delete('page'); setSp(next, { replace: true });
  }, [sp, setSp]);

  useEffect(() => { const t = setTimeout(() => { if (text.trim() !== get('q')) set({ q: text.trim() }); }, 350); return () => clearTimeout(t); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setText(get('q')); }, [type]); // eslint-disable-line react-hooks/exhaustive-deps

  const qs = toQuery({ type, q: get('q'), category: get('category'), workMode: get('mode'), sort: get('sort'), page, pageSize: PAGE_SIZE });
  useEffect(() => {
    let live = true; setLoading(true); setError('');
    api<Result>(`/opportunities${qs}`).then((r) => { if (live) setData(r); }).catch((e) => { if (live) setError(e instanceof Error ? e.message : 'Could not load listings.'); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [qs, user?.id]);

  const toggleSave = async (o: Opp) => {
    if (!user) { nav('/login'); return; }
    const was = !!o.saved; setData((d) => d && { ...d, items: d.items.map((x) => (x.id === o.id ? { ...x, saved: !was } : x)) }); // optimistic
    try { await api(`/opportunities/${o.id}/save`, { method: was ? 'DELETE' : 'POST' }); }
    catch (e) { setData((d) => d && { ...d, items: d.items.map((x) => (x.id === o.id ? { ...x, saved: was } : x)) }); setError(e instanceof Error ? e.message : 'Could not update saved listings.'); }
  };
  const chip = (on: boolean) => `rounded-full border px-4 py-1.5 text-sm transition-colors ${on ? 'border-brand-bright bg-brand/20' : 'border-white/15 text-[var(--muted)] hover:text-white'}`;
  const filtered = !!(get('q') || get('category') || get('mode'));

  return (
    <main className="container-x pb-24 pt-36">
      <h1 className="text-5xl font-bold"><SplitText text={label} /></h1>
      <p className="mt-4 max-w-xl text-[var(--muted)]">{type === 'job' ? 'Roles posted by employers on SkillBridge. Log in as a student to apply, save listings and see how your skills match.' : 'Internships to turn learning into experience. Log in as a student to apply and track your applications.'}</p>

      <div className="mt-8 flex flex-col gap-4">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative max-w-md flex-1"><Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><input className="input !pl-11" type="search" placeholder="Search title, company or skill" aria-label={`Search ${label}`} value={text} onChange={(e) => setText(e.target.value)} /></div>
          <select className="input md:w-44" aria-label="Work mode" value={get('mode')} onChange={(e) => set({ mode: e.target.value })}><option value="">Any work mode</option><option value="remote">Remote</option><option value="hybrid">Hybrid</option><option value="onsite">On-site</option></select>
          <select className="input md:w-52" aria-label="Sort by" value={get('sort')} onChange={(e) => set({ sort: e.target.value })}><option value="">Newest first</option><option value="deadline">Closing soonest</option>{isStudent && <option value="match">Best skill match</option>}</select>
        </div>
        {data && data.categories.length > 0 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
            <button onClick={() => set({ category: '' })} aria-pressed={!get('category')} className={chip(!get('category'))}>All</button>
            {data.categories.map((c) => <button key={c} onClick={() => set({ category: c })} aria-pressed={get('category') === c} className={chip(get('category').toLowerCase() === c.toLowerCase())}>{c}</button>)}
          </div>)}
      </div>

      {error && <div className="mt-8"><ErrorBox>{error}</ErrorBox></div>}
      {loading && !data && <div className="mt-10 grid gap-5 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-64" />)}</div>}
      {data && (
        <>
          <p className="mt-8 text-sm text-[var(--muted)]" aria-live="polite">{loading ? 'Updating…' : `${data.total} ${data.total === 1 ? 'listing' : 'listings'}`}{data.matchSortCapped ? ' · matching the 200 newest' : ''}</p>
          <div className={`mt-4 grid gap-5 transition-opacity md:grid-cols-2 ${loading ? 'opacity-60' : ''}`}>
            {data.items.map((o, i) => <Reveal key={o.id} delay={(i % 2) * 0.08}><OpportunityCard o={o} canSave={isStudent || !user} onToggleSave={toggleSave} /></Reveal>)}
          </div>
          {data.items.length === 0 && !loading && (
            <div className="mt-6 rounded-2xl border border-dashed border-white/15 px-6 py-12 text-center"><EmptyIcon />
              <p className="text-[var(--muted)]">{filtered ? 'No listings match your filters.' : `No ${label.toLowerCase()} are open right now. Check back soon.`}</p>
              {filtered && <button onClick={() => { setText(''); setSp({}, { replace: true }); }} className="mt-3 text-sm text-brand-bright">Clear filters</button>}
            </div>)}
          <Pager page={data.page} totalPages={data.totalPages} onPage={(p) => { set({ page: String(p) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
        </>)}
    </main>
  );
}
