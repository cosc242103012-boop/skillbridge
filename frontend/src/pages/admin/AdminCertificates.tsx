import { useEffect, useState } from 'react';
import { Download, RotateCcw, Search, ShieldX } from 'lucide-react';
import { Badge, EmptyState } from '../../components/dashboard/parts';
import { Skeleton } from '../../components/Skeleton';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { formatDate } from '../../lib/certificate';

interface Row { id: string; certificateNo: string; studentName: string; studentEmail: string; courseTitle: string; issuedAt: string; finalScorePercent: number | null; revokedAt: string | null; revokedReason: string | null }
interface Res { items: Row[]; total: number; page: number; pageSize: number; counts: { valid: number; revoked: number } }

// Admin certificate management: search by ID, student, email or course; revoke with a reason; reinstate.
export default function AdminCertificates() {
  const [q, setQ] = useState(''); const [dq, setDq] = useState(''); const [status, setStatus] = useState<'all' | 'valid' | 'revoked'>('all'); const [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setDq(q.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [q]);
  const qs = new URLSearchParams({ status, page: String(page), pageSize: '8', ...(dq && { q: dq }) }).toString();
  const { data, error, loading, reload } = useFetch<Res>(`/admin/certificates?${qs}`);
  const [revoking, setRevoking] = useState<string | null>(null); const [reason, setReason] = useState(''); const [msg, setMsg] = useState('');
  const run = async (fn: () => Promise<unknown>) => { setMsg(''); try { await fn(); setRevoking(null); setReason(''); await reload(); } catch (e) { setMsg(e instanceof Error ? e.message : 'Action failed.'); } };
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const chip = (on: boolean) => `rounded-full border px-3 py-1 text-xs transition-colors ${on ? 'border-brand-bright bg-brand/20' : 'border-white/15 text-[var(--muted)] hover:text-white'}`;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[14rem] flex-1"><Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><input className="input !py-2 !pl-10 text-sm" aria-label="Search certificates" placeholder="Search ID, student, email or course" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="flex gap-2" role="group" aria-label="Status">{(['all', 'valid', 'revoked'] as const).map((s) => <button key={s} className={chip(status === s)} onClick={() => { setStatus(s); setPage(1); }}>{s === 'all' ? 'All' : s === 'valid' ? 'Valid' : 'Revoked'}</button>)}</div>
      </div>
      {data && <p className="mt-3 text-sm text-[var(--muted)]">{data.counts.valid} valid · {data.counts.revoked} revoked</p>}
      {msg && <p role="alert" className="mt-3 rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{msg}</p>}
      {error && <p role="alert" className="mt-3 text-red-300">{error}</p>}
      {loading && !data ? <div className="mt-4 space-y-2"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div> : data && data.items.length === 0 ? <div className="mt-4"><EmptyState text="No certificates match. They appear here when students complete courses." /></div> : data && (
        <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-[var(--muted)]"><tr><th className="py-2 pr-3 font-medium">Certificate</th><th className="pr-3 font-medium">Student</th><th className="pr-3 font-medium">Course</th><th className="pr-3 font-medium">Status</th><th className="text-right font-medium">Actions</th></tr></thead>
          <tbody>{data.items.flatMap((c) => [
            <tr key={c.id} className="border-t border-white/10 align-top">
              <td className="py-3 pr-3"><code className="font-mono text-xs">{c.certificateNo}</code><div className="text-xs text-[var(--muted)]">{formatDate(c.issuedAt)}</div></td>
              <td className="pr-3"><b>{c.studentName}</b><div className="text-xs text-[var(--muted)]">{c.studentEmail}</div></td>
              <td className="pr-3">{c.courseTitle}{c.finalScorePercent != null && <div className="text-xs text-[var(--muted)]">Final {c.finalScorePercent}%</div>}</td>
              <td className="pr-3">{c.revokedAt ? <Badge tone="red">Revoked</Badge> : <Badge tone="green">Valid</Badge>}{c.revokedReason && <div className="mt-1 max-w-[14rem] text-xs text-[var(--muted)]">{c.revokedReason}</div>}</td>
              <td className="text-right"><span className="inline-flex flex-wrap justify-end gap-2">
                <a className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 hover:border-brand-bright" href={`/api/certificates/${c.certificateNo}/pdf`} download><Download size={14} />PDF</a>
                {c.revokedAt ? <button className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 hover:border-emerald-400" onClick={() => run(() => api(`/admin/certificates/${c.id}/reinstate`, { method: 'POST' }))}><RotateCcw size={14} />Reinstate</button>
                  : <button className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 hover:border-red-400" onClick={() => { setRevoking(revoking === c.id ? null : c.id); setReason(''); }}><ShieldX size={14} />Revoke</button>}</span></td>
            </tr>,
            ...(revoking === c.id ? [<tr key={`${c.id}-r`}><td colSpan={5} className="pb-4"><div className="flex flex-wrap items-end gap-3 rounded-xl border border-red-400/30 bg-red-400/5 p-4"><label className="min-w-[14rem] flex-1 text-sm"><span className="mb-1 block text-[var(--muted)]">Reason (3 to 300 characters, shown only to admins; the student is notified)</span><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} /></label>
              <button className="btn btn-primary !bg-none !bg-red-500 !py-2" disabled={reason.trim().length < 3} onClick={() => run(() => api(`/admin/certificates/${c.id}/revoke`, { method: 'POST', body: { reason: reason.trim() } }))}>Confirm revoke</button>
              <button className="btn btn-ghost !py-2" onClick={() => setRevoking(null)}>Cancel</button></div></td></tr>] : []),
          ])}</tbody></table></div>)}
      {data && pages > 1 && <div className="mt-4 flex items-center justify-between text-sm"><button className="btn btn-ghost !py-1.5" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span className="text-[var(--muted)]">Page {page} of {pages}</span><button className="btn btn-ghost !py-1.5" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></div>}
    </div>
  );
}
