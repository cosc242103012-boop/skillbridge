import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bookmark, Lock, Search, ShieldCheck } from 'lucide-react';
import SubPage from '../../components/dashboard/SubPage';
import { Badge, EmptyState } from '../../components/dashboard/parts';
import { Chips, ErrorBox, MatchBadge, Pager, CompanyMark } from '../../components/opportunity/parts';
import { Skeleton } from '../../components/Skeleton';
import { api, ApiError } from '../../lib/api';
import { errorText } from '../../lib/forms';
import { toQuery, type Opp, type Page } from '../../lib/opportunities';
import { LEVEL_NAMES, type Candidate } from '../../lib/candidates';
import { useFetch } from '../../lib/useFetch';

type Result = Page<Candidate> & { matchingAgainst: { id: string; title: string } | null; matchSortCapped: boolean };

export function CandidateCard({ c, onToggleSave, highlight }: { c: Candidate; onToggleSave?: (c: Candidate) => void; highlight?: string[] }) {
  return (
    <li className="card flex flex-col gap-3 p-5">
      <div className="flex items-start gap-4">
        <CompanyMark name={c.fullName} logoUrl={null} size={48} />
        <div className="min-w-0 flex-1"><h2 className="text-lg font-semibold"><Link to={`/employer/candidates/${c.userId}`} className="hover:text-brand-bright">{c.fullName}</Link></h2>
          <p className="text-sm text-[var(--muted)]">{c.headline ?? 'No headline yet'}{c.location ? ` · ${c.location}` : ''}</p></div>
        {onToggleSave && <button onClick={() => onToggleSave(c)} aria-pressed={c.saved} aria-label={c.saved ? `Remove ${c.fullName} from saved candidates` : `Save ${c.fullName}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/15 hover:border-brand-bright/60"><Bookmark size={16} className={c.saved ? 'fill-brand-bright text-brand-bright' : ''} /></button>}
      </div>
      {c.skills.length > 0 && <Chips items={c.skills.slice(0, 8).map((s) => s.name)} highlight={highlight ?? c.match?.matched} />}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <MatchBadge match={c.match} />{c.skills.some((s) => s.verified) && <Badge tone="green"><span className="inline-flex items-center gap-1"><ShieldCheck size={11} />{c.skills.filter((s) => s.verified).length} assessed</span></Badge>}
        {c.certificateCount > 0 && <Badge>{c.certificateCount} {c.certificateCount === 1 ? 'certificate' : 'certificates'}</Badge>}{c.portfolioSlug && <Badge tone="blue">Public portfolio</Badge>}{c.education && <span className="text-[var(--muted)]">{c.education}</span>}
      </div>
    </li>
  );
}

// Students appear here only if they chose to be discoverable. No email addresses are shown; reach out with an invitation from the profile page.
export default function Candidates() {
  const [sp, setSp] = useSearchParams(); const get = (k: string) => sp.get(k) ?? '';
  const [text, setText] = useState(get('q')); const [skillsText, setSkillsText] = useState(get('skills'));
  const [data, setData] = useState<Result | null>(null); const [error, setError] = useState<{ message: string; locked: boolean } | null>(null); const [loading, setLoading] = useState(true);
  const listings = useFetch<{ listings: (Opp & { status: string })[] }>('/employer/listings');
  const page = Math.max(1, Number(get('page')) || 1);
  const set = (patch: Record<string, string>) => { const n = new URLSearchParams(sp); for (const [k, v] of Object.entries(patch)) { if (v) n.set(k, v); else n.delete(k); } if (!('page' in patch)) n.delete('page'); setSp(n, { replace: true }); };
  useEffect(() => { const t = setTimeout(() => { if (text.trim() !== get('q')) set({ q: text.trim() }); if (skillsText.trim() !== get('skills')) set({ skills: skillsText.trim() }); }, 450); return () => clearTimeout(t); }, [text, skillsText]); // eslint-disable-line react-hooks/exhaustive-deps
  const qs = toQuery({ q: get('q'), skills: get('skills'), minLevel: get('minLevel'), assessedOnly: get('assessed'), openToWork: get('open'), location: get('location'), education: get('education'), listingId: get('listing'), page, pageSize: 12 });
  useEffect(() => {
    let live = true; setLoading(true);
    api<Result>(`/employer/candidates${qs}`).then((r) => { if (live) { setData(r); setError(null); } }).catch((e) => { if (live) setError({ message: errorText(e, 'Could not search.'), locked: e instanceof ApiError && e.status === 403 }); }).finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [qs]);
  const toggle = async (c: Candidate) => {
    const was = c.saved; setData((d) => d && { ...d, items: d.items.map((x) => (x.userId === c.userId ? { ...x, saved: !was } : x)) });
    try { await api(`/employer/candidates/${c.userId}/save`, { method: was ? 'DELETE' : 'PUT', body: was ? undefined : {} }); } catch { setData((d) => d && { ...d, items: d.items.map((x) => (x.userId === c.userId ? { ...x, saved: was } : x)) }); }
  };
  const open = (listings.data?.listings ?? []).filter((l) => l.status === 'OPEN');

  return (
    <SubPage title="Candidate search" subtitle="Find students who chose to be discoverable. Skills marked as assessed were confirmed by a SkillBridge assessment." back="/employer" backLabel="Back to dashboard" actions={<Link to="/employer/candidates/saved" className="btn btn-ghost"><Bookmark size={16} />Saved candidates</Link>}>
      {error?.locked ? (
        <div className="card flex flex-col items-center gap-3 p-10 text-center"><Lock className="text-amber-300" size={30} /><h2 className="font-display text-xl font-semibold">Candidate search is for verified employers</h2><p className="max-w-md text-[var(--muted)]">{error.message}</p><Link to="/employer#verification" className="btn btn-primary">Request verification</Link></div>
      ) : (<>
        <section className="card grid gap-4 p-5 md:grid-cols-4" aria-label="Filters">
          <div className="relative md:col-span-2"><Search size={16} className="absolute left-4 top-[2.6rem] -translate-y-1/2 text-[var(--muted)]" /><label htmlFor="cq" className="mb-1.5 block text-sm">Keywords</label><input id="cq" className="input !pl-11" placeholder="Name, headline or skill" value={text} onChange={(e) => setText(e.target.value)} /></div>
          <div className="md:col-span-2"><label htmlFor="cs" className="mb-1.5 block text-sm">Must have skills (comma separated, up to 8)</label><input id="cs" className="input" placeholder="React, CSS" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} /></div>
          <div><label htmlFor="cl" className="mb-1.5 block text-sm">Minimum level</label><select id="cl" className="input" value={get('minLevel')} onChange={(e) => set({ minLevel: e.target.value })}><option value="">Any</option>{[2, 3, 4, 5].map((l) => <option key={l} value={l}>{LEVEL_NAMES[l]}+</option>)}</select></div>
          <div><label htmlFor="cloc" className="mb-1.5 block text-sm">Location</label><input id="cloc" className="input" defaultValue={get('location')} onBlur={(e) => set({ location: e.target.value.trim() })} onKeyDown={(e) => { if (e.key === 'Enter') set({ location: (e.target as HTMLInputElement).value.trim() }); }} /></div>
          <div><label htmlFor="clist" className="mb-1.5 block text-sm">Rank by fit with my listing</label><select id="clist" className="input" value={get('listing')} onChange={(e) => set({ listing: e.target.value })}><option value="">No listing</option>{open.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select></div>
          <div className="flex flex-col justify-end gap-2 text-sm"><label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#3478f6]" checked={get('assessed') === 'true'} onChange={(e) => set({ assessed: e.target.checked ? 'true' : '' })} />Assessed skills only</label><label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#3478f6]" checked={get('open') !== 'false'} onChange={(e) => set({ open: e.target.checked ? '' : 'false' })} />Open to work only</label></div>
        </section>
        {error && !error.locked && <ErrorBox>{error.message}</ErrorBox>}
        {loading && !data && <div className="grid gap-4 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-44" />)}</div>}
        {data && <>
          <p className="text-sm text-[var(--muted)]" aria-live="polite">{loading ? 'Searching…' : `${data.total} ${data.total === 1 ? 'candidate' : 'candidates'}`}{data.matchingAgainst ? ` · ranked by fit with “${data.matchingAgainst.title}”` : ''}</p>
          {data.items.length === 0 && !loading ? <EmptyState text="No candidates match. Fewer students are discoverable than registered, so try removing a filter." /> : (
            <ul className={`grid gap-4 md:grid-cols-2 ${loading ? 'opacity-60' : ''}`}>{data.items.map((c) => <CandidateCard key={c.userId} c={c} onToggleSave={toggle} highlight={c.match?.matched} />)}</ul>)}
          <Pager page={data.page} totalPages={data.totalPages} onPage={(p) => { set({ page: String(p) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
        </>}
      </>)}
    </SubPage>
  );
}
