import { useState } from 'react';
import { Badge, EmptyState } from '../../components/dashboard/parts';
import { Skeleton } from '../../components/Skeleton';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';

type Status = 'NEW' | 'READ' | 'HANDLED';
interface Msg { id: string; name: string; email: string; subject: string; message: string; status: Status; createdAt: string }
interface Res { items: Msg[]; total: number; page: number; pageSize: number; newCount: number }

export default function AdminMessages() {
  const [status, setStatus] = useState<'' | Status>(''); const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch<Res>(`/admin/messages?page=${page}${status ? `&status=${status}` : ''}`);
  const [err, setErr] = useState('');
  const set = async (m: Msg, s: Status) => { setErr(''); try { await api(`/admin/messages/${m.id}/status`, { method: 'POST', body: { status: s } }); await reload(); } catch (e) { setErr(e instanceof Error ? e.message : 'Could not update.'); } };
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <select aria-label="Filter messages" className="input !w-44" value={status} onChange={(e) => { setStatus(e.target.value as '' | Status); setPage(1); }}><option value="">All messages</option><option value="NEW">New</option><option value="READ">Read</option><option value="HANDLED">Handled</option></select>
        {data && <span className="text-sm text-[var(--muted)]">{data.newCount} new</span>}
      </div>
      {(error || err) && <p role="alert" className="mb-3 text-sm text-red-300">{error || err}</p>}
      {loading && !data && <Skeleton className="h-32" />}
      {data && data.items.length === 0 && <EmptyState text="No messages here. Messages sent through the Contact page appear in this list." />}
      <ul className="space-y-3">
        {data?.items.map((m) => (
          <li key={m.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><b>{m.subject}</b><p className="text-xs text-[var(--muted)]">{m.name} · <a className="text-brand-bright" href={`mailto:${encodeURIComponent(m.email)}`}>{m.email}</a> · {new Date(m.createdAt).toLocaleString()}</p></div><Badge tone={m.status === 'NEW' ? 'amber' : m.status === 'HANDLED' ? 'green' : 'blue'}>{m.status.toLowerCase()}</Badge></div>
            <p className="mt-3 whitespace-pre-wrap text-sm">{m.message}</p>
            <div className="mt-3 flex gap-2 text-xs">
              {m.status !== 'READ' && m.status !== 'HANDLED' && <button onClick={() => set(m, 'READ')} className="rounded-full border border-white/20 px-3 py-1 hover:bg-white/10">Mark read</button>}
              {m.status !== 'HANDLED' ? <button onClick={() => set(m, 'HANDLED')} className="rounded-full bg-brand px-3 py-1">Mark handled</button> : <button onClick={() => set(m, 'NEW')} className="rounded-full border border-white/20 px-3 py-1 hover:bg-white/10">Reopen</button>}
            </div>
          </li>))}
      </ul>
      {data && data.total > data.pageSize && <div className="mt-4 flex items-center justify-between text-sm text-[var(--muted)]"><span>{data.total} messages</span><span className="flex items-center gap-3"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="disabled:opacity-40">Previous</button>Page {page} of {pages}<button disabled={page >= pages} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Next</button></span></div>}
    </div>
  );
}
