import { useEffect, useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { Badge, EmptyState } from '../../components/dashboard/parts';
import { ErrorBox, Pager } from '../../components/opportunity/parts';
import { Skeleton } from '../../components/Skeleton';
import { api } from '../../lib/api';
import { errorText, fieldErrors } from '../../lib/forms';
import { safeHref, toQuery } from '../../lib/opportunities';
import { useFetch } from '../../lib/useFetch';

type VStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVOKED';
interface Req {
  id: string; status: VStatus; message: string; reviewNote: string | null; createdAt: string; reviewedAt: string | null; submitted: { companyName: string; website: string | null };
  employer: { id: string; companyName: string; website: string | null; description: string | null; verified: boolean; contactName: string; contactEmail: string };
  signals: { emailDomain: string; websiteHost: string | null; freeEmail: boolean; domainMatches: boolean }; profileChangedSinceSubmission: boolean;
}
interface Emp { id: string; companyName: string; website: string | null; verified: boolean; email: string; fullName: string; userStatus: string; listingCount: number; hasPending: boolean }
const when = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function Signals({ s }: { s: Req['signals'] }) {
  return (
    <div className="flex flex-wrap gap-2 text-xs">
      {s.domainMatches ? <Badge tone="green">Email domain matches the website</Badge> : s.freeEmail ? <Badge tone="amber">Free email address ({s.emailDomain})</Badge> : <Badge tone="red">Email domain ({s.emailDomain}) differs from the website ({s.websiteHost ?? 'none'})</Badge>}
    </div>
  );
}

function RequestCard({ r, onDone }: { r: Req; onDone: () => void }) {
  const [note, setNote] = useState(''); const [msg, setMsg] = useState(''); const [errs, setErrs] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false);
  const site = safeHref(r.submitted.website); const pending = r.status === 'PENDING';
  const decide = async (decision: 'APPROVE' | 'REJECT') => {
    setBusy(true); setMsg(''); setErrs({});
    try { await api(`/admin/verifications/${r.id}/decide`, { method: 'POST', body: { decision, note } }); onDone(); } catch (e) { setErrs(fieldErrors(e)); setMsg(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <li className="rounded-2xl bg-white/5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><h4 className="text-lg font-semibold">{r.submitted.companyName}</h4>
          <p className="text-sm text-[var(--muted)]">{r.employer.contactName} · <a className="text-brand-bright" href={`mailto:${r.employer.contactEmail}`}>{r.employer.contactEmail}</a> · requested {when(r.createdAt)}</p>
          {site ? <a href={site} target="_blank" rel="noopener noreferrer nofollow" className="text-sm text-brand-bright">{r.signals.websiteHost}</a> : <span className="text-sm text-[var(--muted)]">No valid website</span>}</div>
        <Badge tone={r.status === 'APPROVED' ? 'green' : r.status === 'PENDING' ? 'amber' : 'red'}>{r.status.toLowerCase()}</Badge>
      </div>
      <div className="mt-3"><Signals s={r.signals} /></div>
      {r.profileChangedSinceSubmission && <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">The company profile changed after this request was sent (now: {r.employer.companyName}{r.employer.website ? `, ${r.employer.website}` : ''}). Check which version you are verifying.</p>}
      {r.employer.description && <p className="mt-3 text-sm text-[var(--muted)]"><b className="text-white">Company description:</b> {r.employer.description}</p>}
      <p className="mt-3 whitespace-pre-line rounded-xl bg-white/5 p-3 text-sm"><b>Evidence from the employer:</b> {r.message}</p>
      {pending ? (
        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto_auto] md:items-end">
          <div><label htmlFor={`vn-${r.id}`} className="mb-1.5 block text-xs text-[var(--muted)]">Reason (required to reject; the employer will read it)</label><input id={`vn-${r.id}`} className="input !py-2 text-sm" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={!!errs.note} />{errs.note && <p role="alert" className="mt-1 text-xs text-red-400">{errs.note}</p>}</div>
          <button disabled={busy} onClick={() => decide('APPROVE')} className="btn btn-primary !py-2 text-sm">Approve</button>
          <button disabled={busy} onClick={() => decide('REJECT')} className="btn btn-ghost !py-2 text-sm">Reject</button>
        </div>) : r.reviewNote && <p className="mt-3 text-sm text-[var(--muted)]">Decision note: {r.reviewNote}</p>}
      {msg && <p role="alert" className="mt-2 text-sm text-red-300">{msg}</p>}
    </li>
  );
}

function Requests() {
  const [status, setStatus] = useState<VStatus | ''>('PENDING'); const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch<{ items: Req[]; total: number; page: number; totalPages: number }>(`/admin/verifications${toQuery({ status, page, pageSize: 8 })}`);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-[var(--muted)]">Oldest first. Approving gives the verified badge and unlocks candidate search.</p>
        <select aria-label="Request status" className="input md:w-48" value={status} onChange={(e) => { setStatus(e.target.value as VStatus | ''); setPage(1); }}><option value="PENDING">Waiting for review</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="">All</option></select></div>
      {error && <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>}{loading && !data && <Skeleton className="mt-4 h-32" />}
      {data?.items.length === 0 && <div className="mt-4"><EmptyState text={status === 'PENDING' ? 'No requests are waiting.' : 'Nothing here.'} /></div>}
      <ul className={`mt-4 space-y-4 ${loading ? 'opacity-60' : ''}`}>{data?.items.map((r) => <RequestCard key={r.id} r={r} onDone={reload} />)}</ul>
      {data && <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />}
    </div>
  );
}

function Employers() {
  const [v, setV] = useState<'' | 'true' | 'false'>(''); const [q, setQ] = useState(''); const [dq, setDq] = useState(''); const [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setDq(q); setPage(1); }, 350); return () => clearTimeout(t); }, [q]);
  const { data, loading, error, reload } = useFetch<{ items: Emp[]; total: number; page: number; totalPages: number }>(`/admin/employers${toQuery({ verified: v, q: dq, page, pageSize: 10 })}`);
  const [target, setTarget] = useState<string | null>(null); const [note, setNote] = useState(''); const [msg, setMsg] = useState('');
  const run = async (e: Emp) => {
    setMsg('');
    try { await api(`/admin/employers/${e.id}/${e.verified ? 'revoke' : 'verify'}`, { method: 'POST', body: { note } }); setTarget(null); setNote(''); reload(); } catch (er) { setMsg(errorText(er)); }
  };
  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <select aria-label="Verification filter" className="input md:w-48" value={v} onChange={(e) => { setV(e.target.value as typeof v); setPage(1); }}><option value="">All employers</option><option value="true">Verified</option><option value="false">Not verified</option></select>
        <input type="search" className="input md:w-64" placeholder="Search company or email" aria-label="Search employers" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {error && <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>}{loading && !data && <Skeleton className="mt-4 h-32" />}{msg && <div className="mt-4"><ErrorBox>{msg}</ErrorBox></div>}
      {data?.items.length === 0 && <div className="mt-4"><EmptyState text="No employers match." /></div>}
      <ul className={`mt-4 space-y-3 ${loading ? 'opacity-60' : ''}`}>{data?.items.map((e) => (
        <li key={e.id} className="rounded-2xl bg-white/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0"><p className="flex flex-wrap items-center gap-2 font-semibold">{e.companyName}{e.verified ? <BadgeCheck size={16} className="text-emerald-400" aria-label="Verified" /> : <Badge tone="amber">Not verified</Badge>}{e.hasPending && <Badge tone="blue">Request pending</Badge>}{e.userStatus !== 'ACTIVE' && <Badge tone="red">{e.userStatus.toLowerCase()}</Badge>}</p>
              <p className="text-sm text-[var(--muted)]">{e.fullName} · {e.email} · {e.listingCount} {e.listingCount === 1 ? 'listing' : 'listings'}</p></div>
            <button onClick={() => { setTarget(target === e.id ? null : e.id); setNote(''); setMsg(''); }} className={`text-sm ${e.verified ? 'text-red-300' : 'text-emerald-300'}`}>{e.verified ? 'Remove verification' : 'Verify without a request'}</button>
          </div>
          {target === e.id && <div className="mt-3 flex flex-wrap items-end gap-3"><div className="min-w-60 flex-1"><label htmlFor={`en-${e.id}`} className="mb-1.5 block text-xs text-[var(--muted)]">{e.verified ? 'Reason (the employer will read it)' : 'How you confirmed this company (kept as the audit record)'}</label><input id={`en-${e.id}`} className="input !py-2 text-sm" maxLength={500} value={note} onChange={(x) => setNote(x.target.value)} /></div><button onClick={() => run(e)} className={`btn !py-2 text-sm ${e.verified ? 'btn-ghost' : 'btn-primary'}`}>{e.verified ? 'Remove badge' : 'Verify employer'}</button></div>}
        </li>))}</ul>
      {data && <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />}
    </div>
  );
}

export default function AdminEmployers() {
  const [tab, setTab] = useState<'requests' | 'employers'>('requests');
  const tabBtn = (id: typeof tab, label: string) => <button role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`rounded-full border px-5 py-2 text-sm transition-colors ${tab === id ? 'border-brand-bright bg-brand/20' : 'border-white/15 text-[var(--muted)] hover:text-white'}`}>{label}</button>;
  return <div><div role="tablist" className="mb-5 flex gap-3">{tabBtn('requests', 'Verification requests')}{tabBtn('employers', 'All employers')}</div>{tab === 'requests' ? <Requests /> : <Employers />}</div>;
}
