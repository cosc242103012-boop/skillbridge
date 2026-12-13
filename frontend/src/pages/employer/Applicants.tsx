import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Github, Linkedin, Mail, MapPin } from 'lucide-react';
import SubPage from '../../components/dashboard/SubPage';
import { Badge, EmptyState } from '../../components/dashboard/parts';
import { Skeleton } from '../../components/Skeleton';
import { Chips, ErrorBox, MatchBadge } from '../../components/opportunity/parts';
import { api } from '../../lib/api';
import { errorText } from '../../lib/forms';
import { safeHref, STATUS_LABEL, statusTone, type AppStatus, type Opp, type SkillMatch } from '../../lib/opportunities';

interface Applicant {
  id: string; status: AppStatus; nextStatuses: AppStatus[]; appliedAt: string; coverLetter: string | null; employerNote: string | null; match: SkillMatch | null; portfolioSlug: string | null;
  candidate: { fullName: string; email: string; headline: string | null; location: string | null; education: string | null; githubUrl: string | null; linkedinUrl: string | null; skills: { name: string; level: number }[] };
}
interface Result { listing: Opp; counts: Record<string, number>; applicants: Applicant[] }
const FILTERS: (AppStatus | '')[] = ['', 'SUBMITTED', 'REVIEWING', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'REJECTED', 'WITHDRAWN'];

function Card({ a, onChanged, listingSkills }: { a: Applicant; onChanged: () => void; listingSkills: string[] }) {
  const [next, setNext] = useState<AppStatus | ''>(''); const [note, setNote] = useState(a.employerNote ?? ''); const [msg, setMsg] = useState(''); const [open, setOpen] = useState(false);
  const c = a.candidate; const gh = safeHref(c.githubUrl); const li = safeHref(c.linkedinUrl);
  useEffect(() => { setNote(a.employerNote ?? ''); setNext(''); }, [a.status, a.employerNote]);
  const save = async () => {
    setMsg(''); const status = (next || a.status) as AppStatus;
    try { await api(`/employer/applications/${a.id}`, { method: 'PATCH', body: { status, employerNote: note } }); setMsg('Saved.'); onChanged(); } catch (e) { setMsg(errorText(e)); }
  };
  const final = a.status === 'WITHDRAWN';
  return (
    <li className="card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><h2 className="text-lg font-semibold">{c.fullName}</h2>{c.headline && <p className="text-sm text-[var(--muted)]">{c.headline}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--muted)]">
            {c.location && <span className="flex items-center gap-1.5"><MapPin size={14} />{c.location}</span>}
            <a href={`mailto:${c.email}`} className="flex items-center gap-1.5 text-brand-bright"><Mail size={14} />{c.email}</a>
            {gh && <a href={gh} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-1.5 text-brand-bright"><Github size={14} />GitHub</a>}
            {li && <a href={li} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-1.5 text-brand-bright"><Linkedin size={14} />LinkedIn</a>}
            {a.portfolioSlug ? <Link to={`/portfolio/${a.portfolioSlug}`} target="_blank" className="text-brand-bright">View portfolio</Link> : <span>No portfolio shared</span>}</div></div>
        <div className="flex flex-col items-end gap-2"><Badge tone={statusTone(a.status)}>{STATUS_LABEL[a.status]}</Badge><MatchBadge match={a.match} /></div>
      </div>
      {c.skills.length > 0 && <div className="mt-4"><Chips items={c.skills.map((s) => s.name)} highlight={listingSkills} /></div>}
      {a.match && a.match.missing.length > 0 && <p className="mt-2 text-xs text-[var(--muted)]">Missing from the listing: {a.match.missing.join(', ')}</p>}
      {c.education && <p className="mt-2 text-sm text-[var(--muted)]">{c.education}</p>}
      {a.coverLetter && <div className="mt-4"><button onClick={() => setOpen(!open)} aria-expanded={open} className="text-sm text-brand-bright">{open ? 'Hide note' : 'Read note from applicant'}</button>{open && <p className="mt-2 whitespace-pre-line rounded-xl bg-white/5 p-4 text-sm text-[var(--muted)]">{a.coverLetter}</p>}</div>}
      {!final && (
        <div className="mt-5 grid gap-3 border-t border-white/10 pt-4 md:grid-cols-[200px_1fr_auto] md:items-end">
          <div><label htmlFor={`st-${a.id}`} className="mb-1.5 block text-xs text-[var(--muted)]">Move to</label>
            <select id={`st-${a.id}`} className="input !py-2 text-sm" value={next} onChange={(e) => setNext(e.target.value as AppStatus | '')}><option value="">Keep “{STATUS_LABEL[a.status]}”</option>{a.nextStatuses.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></div>
          <div><label htmlFor={`nt-${a.id}`} className="mb-1.5 block text-xs text-[var(--muted)]">Private note (never shown to the student)</label><input id={`nt-${a.id}`} className="input !py-2 text-sm" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></div>
          <button onClick={save} className="btn btn-primary !py-2 text-sm">Save</button>
          {msg && <p role="status" className="text-sm text-[var(--muted)] md:col-span-3">{msg}</p>}
        </div>)}
      {final && <p className="mt-4 text-sm text-[var(--muted)]">The applicant withdrew. Nothing more can be done with this application.</p>}
    </li>
  );
}

export default function Applicants() {
  const { id } = useParams();
  const [filter, setFilter] = useState<AppStatus | ''>(''); const [q, setQ] = useState('');
  const [data, setData] = useState<Result | null>(null); const [error, setError] = useState(''); const [tick, setTick] = useState(0); const [loading, setLoading] = useState(true);
  useEffect(() => {
    let live = true; const qs = new URLSearchParams(); if (filter) qs.set('status', filter); if (q.trim()) qs.set('q', q.trim());
    const t = setTimeout(() => {
      setLoading(true); api<Result>(`/employer/listings/${id}/applicants${qs.toString() ? `?${qs}` : ''}`).then((r) => { if (live) { setData(r); setError(''); } }).catch((e) => live && setError(errorText(e))).finally(() => live && setLoading(false));
    }, q ? 300 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [id, filter, q, tick]);
  const total = data ? Object.values(data.counts).reduce((a, b) => a + b, 0) : 0;
  return (
    <SubPage title={data ? `Applicants: ${data.listing.title}` : 'Applicants'} subtitle="Move candidates through your hiring steps. Students are notified of every change." back="/employer/listings" backLabel="Back to listings">
      {error && <ErrorBox>{error}</ErrorBox>}{loading && !data && <Skeleton className="h-48" />}
      {data && <>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">{FILTERS.map((s) => { const n = s ? data.counts[s] ?? 0 : total; return <button key={s || 'all'} onClick={() => setFilter(s)} aria-pressed={filter === s} className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${filter === s ? 'border-brand-bright bg-brand/20' : 'border-white/15 text-[var(--muted)] hover:text-white'}`}>{s ? STATUS_LABEL[s] : 'All'} ({n})</button>; })}</div>
          <input className="input md:w-64" type="search" aria-label="Search applicants" placeholder="Search name, headline or skill" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {data.applicants.length === 0 ? <EmptyState text={total === 0 ? 'No applications yet. They appear here as soon as students apply.' : 'No applicants match this filter.'} /> :
          <ul className={`space-y-4 ${loading ? 'opacity-60' : ''}`}>{data.applicants.map((a) => <Card key={a.id} a={a} listingSkills={data.listing.skills} onChanged={() => setTick((t) => t + 1)} />)}</ul>}
      </>}
    </SubPage>
  );
}
