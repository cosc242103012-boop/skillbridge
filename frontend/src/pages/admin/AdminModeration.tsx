import { useEffect, useState } from 'react';
import { BadgeCheck, Flag } from 'lucide-react';
import { Badge, EmptyState } from '../../components/dashboard/parts';
import { ErrorBox, Pager } from '../../components/opportunity/parts';
import { Skeleton } from '../../components/Skeleton';
import { api } from '../../lib/api';
import { errorText, fieldErrors } from '../../lib/forms';
import { toQuery } from '../../lib/opportunities';
import { useFetch } from '../../lib/useFetch';

interface Item { id: string; title: string; type: 'JOB' | 'INTERNSHIP'; category: string; location: string; status: 'DRAFT' | 'OPEN' | 'CLOSED'; moderation: 'CLEAR' | 'REMOVED'; moderationNote: string | null; createdAt: string; openReports: number; applicationCount: number; company: { name: string; verified: boolean; email: string } }
interface Res { items: Item[]; total: number; page: number; totalPages: number }
interface Detail { listing: Item & { description: string }; reports: { id: string; reporterName: string; reason: string; details: string | null; status: 'OPEN' | 'ACTIONED' | 'DISMISSED'; createdAt: string }[] }
const REASON: Record<string, string> = { SCAM: 'Scam or asks for money', MISLEADING: 'Misleading', DISCRIMINATORY: 'Discriminatory', DUPLICATE: 'Duplicate', OTHER: 'Other' };
type Action = 'REMOVE' | 'CLOSE' | 'RESTORE';

function Review({ id, onChanged }: { id: string; onChanged: () => void }) {
  const { data, loading, error, reload } = useFetch<Detail>(`/admin/listings/${id}`);
  const [action, setAction] = useState<Action>('REMOVE'); const [note, setNote] = useState(''); const [msg, setMsg] = useState(''); const [errs, setErrs] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false);
  const l = data?.listing; const removed = l?.moderation === 'REMOVED'; const open = data?.reports.filter((r) => r.status === 'OPEN').length ?? 0;
  useEffect(() => { if (l) setAction(removed ? 'RESTORE' : 'REMOVE'); }, [removed]); // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (path: string, body?: unknown) => {
    setBusy(true); setMsg(''); setErrs({});
    try { await api(path, { method: 'POST', body }); setNote(''); reload(); onChanged(); setMsg('Done. The employer has been notified.'); } catch (e) { setErrs(fieldErrors(e)); setMsg(errorText(e)); } finally { setBusy(false); }
  };
  if (loading && !data) return <Skeleton className="h-32" />;
  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!l || !data) return null;
  return (
    <div className="mt-4 space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <p className="max-h-48 overflow-y-auto whitespace-pre-line text-sm text-[var(--muted)]">{l.description}</p>
      {removed && <p className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">Removed. Reason given to the employer: {l.moderationNote}</p>}
      <div><h4 className="text-sm font-semibold">Reports ({data.reports.length})</h4>
        {data.reports.length === 0 ? <p className="mt-1 text-sm text-[var(--muted)]">No student has reported this listing.</p> : (
          <ul className="mt-2 space-y-2 text-sm">{data.reports.map((r) => <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 rounded-xl bg-white/5 px-4 py-2.5"><span><b>{REASON[r.reason] ?? r.reason}</b> · {r.reporterName}{r.details && <span className="block text-[var(--muted)]">{r.details}</span>}</span><Badge tone={r.status === 'OPEN' ? 'amber' : r.status === 'ACTIONED' ? 'green' : 'blue'}>{r.status.toLowerCase()}</Badge></li>)}</ul>)}
        {open > 0 && <button disabled={busy} onClick={() => run(`/admin/listings/${id}/dismiss-reports`)} className="mt-2 text-sm text-brand-bright">Dismiss {open} open {open === 1 ? 'report' : 'reports'} (listing stays public)</button>}
      </div>
      <div className="grid gap-3 md:grid-cols-[180px_1fr_auto] md:items-end">
        <div><label htmlFor={`act-${id}`} className="mb-1.5 block text-xs text-[var(--muted)]">Action</label>
          <select id={`act-${id}`} className="input !py-2 text-sm" value={action} onChange={(e) => setAction(e.target.value as Action)}>{removed ? <option value="RESTORE">Restore listing</option> : <><option value="REMOVE">Remove from public view</option>{l.status === 'OPEN' && <option value="CLOSE">Close listing</option>}</>}</select></div>
        <div><label htmlFor={`note-${id}`} className="mb-1.5 block text-xs text-[var(--muted)]">{action === 'RESTORE' ? 'Note to the employer (optional)' : 'Reason (the employer will read this)'}</label>
          <input id={`note-${id}`} className="input !py-2 text-sm" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={!!errs.note} />{errs.note && <p role="alert" className="mt-1 text-xs text-red-400">{errs.note}</p>}</div>
        <button disabled={busy} onClick={() => run(`/admin/listings/${id}/moderate`, { action, note })} className={`btn !py-2 text-sm ${action === 'RESTORE' ? 'btn-ghost' : 'btn-primary'}`}>{busy ? 'Working…' : action === 'REMOVE' ? 'Remove listing' : action === 'CLOSE' ? 'Close listing' : 'Restore listing'}</button>
      </div>
      {msg && <p role="status" className="text-sm text-[var(--muted)]">{msg}</p>}
    </div>
  );
}

export default function AdminModeration() {
  const [view, setView] = useState<'all' | 'reported' | 'removed'>('reported'); const [q, setQ] = useState(''); const [dq, setDq] = useState(''); const [page, setPage] = useState(1); const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => { const t = setTimeout(() => { setDq(q); setPage(1); }, 350); return () => clearTimeout(t); }, [q]);
  const qs = toQuery({ q: dq, reported: view === 'reported' ? 'true' : undefined, moderation: view === 'removed' ? 'REMOVED' : undefined, page, pageSize: 10 });
  const { data, loading, error, reload } = useFetch<Res>(`/admin/listings${qs}`);
  const chip = (on: boolean) => `rounded-full border px-4 py-1.5 text-sm transition-colors ${on ? 'border-brand-bright bg-brand/20' : 'border-white/15 text-[var(--muted)] hover:text-white'}`;
  return (
    <div>
      <p className="mb-4 text-sm text-[var(--muted)]">Students can report listings that look like scams or are misleading. Reported listings come first. Removing a listing hides it from the public, keeps its applications, and tells the employer why.</p>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Listing filter">{(['reported', 'removed', 'all'] as const).map((v) => <button key={v} aria-pressed={view === v} onClick={() => { setView(v); setPage(1); setOpenId(null); }} className={chip(view === v)}>{v === 'reported' ? 'Reported' : v === 'removed' ? 'Removed' : 'All listings'}</button>)}</div>
        <input type="search" className="input md:w-64" placeholder="Search title or company" aria-label="Search listings" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {error && <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>}
      {loading && !data && <Skeleton className="mt-4 h-32" />}
      {data?.items.length === 0 && <div className="mt-4"><EmptyState text={view === 'reported' ? 'No listing has open reports. Nothing to review.' : 'No listings match.'} /></div>}
      <ul className={`mt-4 space-y-3 ${loading ? 'opacity-60' : ''}`}>{data?.items.map((o) => (
        <li key={o.id} className="rounded-2xl bg-white/5 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><b className="truncate">{o.title}</b><Badge>{o.type === 'JOB' ? 'Job' : 'Internship'}</Badge>
              {o.moderation === 'REMOVED' ? <Badge tone="red">Removed</Badge> : <Badge tone={o.status === 'OPEN' ? 'green' : o.status === 'DRAFT' ? 'amber' : 'blue'}>{o.status.toLowerCase()}</Badge>}
              {o.openReports > 0 && <Badge tone="red"><span className="inline-flex items-center gap-1"><Flag size={11} />{o.openReports} {o.openReports === 1 ? 'report' : 'reports'}</span></Badge>}</div>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-[var(--muted)]">{o.company.name}{o.company.verified ? <BadgeCheck size={14} className="text-emerald-400" aria-label="Verified employer" /> : <span className="rounded bg-amber-500/15 px-1.5 text-[10px] text-amber-300">Unverified</span>} · {o.company.email} · {o.applicationCount} {o.applicationCount === 1 ? 'application' : 'applications'}</p></div>
            <button onClick={() => setOpenId(openId === o.id ? null : o.id)} aria-expanded={openId === o.id} className="text-sm text-brand-bright">{openId === o.id ? 'Close review' : 'Review'}</button>
          </div>
          {openId === o.id && <Review id={o.id} onChanged={reload} />}
        </li>))}</ul>
      {data && <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />}
    </div>
  );
}
