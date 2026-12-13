import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Trash2, Users } from 'lucide-react';
import SubPage from '../../components/dashboard/SubPage';
import { Badge, EmptyState } from '../../components/dashboard/parts';
import { Skeleton } from '../../components/Skeleton';
import { ErrorBox, oppPath } from '../../components/opportunity/parts';
import { api } from '../../lib/api';
import { errorText } from '../../lib/forms';
import { useFetch } from '../../lib/useFetch';
import { deadlineText, typeLabel, type Opp } from '../../lib/opportunities';

type Row = Opp & { applicationCount: number; expired: boolean };

export default function EmployerListings() {
  const { data, loading, error, reload } = useFetch<{ verified: boolean; listings: Row[] }>('/employer/listings');
  const [note, setNote] = useState('');
  const act = async (fn: () => Promise<unknown>) => { setNote(''); try { await fn(); reload(); } catch (e) { setNote(errorText(e)); } };
  const setStatus = (o: Row, status: 'OPEN' | 'CLOSED') => act(() => api(`/employer/listings/${o.id}/status`, { method: 'POST', body: { status } }));
  const remove = (o: Row) => { if (window.confirm(`Delete "${o.title}"? This cannot be undone.`)) void act(() => api(`/employer/listings/${o.id}`, { method: 'DELETE' })); };

  return (
    <SubPage title="Job & internship listings" subtitle="Post openings, close them when filled, and review the students who apply." back="/employer" backLabel="Back to dashboard"
      actions={<Link to="/employer/listings/new" className="btn btn-primary"><Plus size={16} />New listing</Link>}>
      {data && !data.verified && <p role="status" className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-200">Your company is not verified yet. Your listings are visible, but students will see an “Unverified” label next to your company name.</p>}
      {note && <ErrorBox>{note}</ErrorBox>}{error && <ErrorBox>{error}</ErrorBox>}
      {loading && !data && <Skeleton className="h-48" />}
      {data?.listings.length === 0 && <EmptyState text="You have not posted anything yet. Create your first listing to start receiving applications." to="/employer/listings/new" cta="Create a listing" />}
      <ul className="space-y-4">{data?.listings.map((o) => (
        <li key={o.id} className="card p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{o.title}</h2><Badge>{typeLabel(o.type)}</Badge>
              {o.status === 'DRAFT' ? <Badge tone="amber">Draft</Badge> : o.status === 'CLOSED' ? <Badge tone="red">Closed</Badge> : o.expired ? <Badge tone="red">Deadline passed</Badge> : <Badge tone="green">Open</Badge>}</div>
              <p className="mt-1 text-sm text-[var(--muted)]">{o.category} · {o.location} · {o.status === 'OPEN' ? deadlineText(o.deadline) : 'Not accepting applications'}</p></div>
            <Link to={`/employer/listings/${o.id}/applicants`} className="btn btn-ghost !py-2 text-sm"><Users size={15} />{o.applicationCount} {o.applicationCount === 1 ? 'applicant' : 'applicants'}</Link>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <Link to={`/employer/listings/${o.id}/edit`} className="inline-flex items-center gap-1.5 text-brand-bright"><Pencil size={14} />Edit</Link>
            {o.status !== 'DRAFT' && <Link to={oppPath(o)} className="text-brand-bright">View public page</Link>}
            {o.status === 'DRAFT' && <button onClick={() => setStatus(o, 'OPEN')} className="text-emerald-300">Publish</button>}
            {o.status === 'OPEN' && <button onClick={() => setStatus(o, 'CLOSED')} className="text-amber-300">Close listing</button>}
            {o.status === 'CLOSED' && <button onClick={() => setStatus(o, 'OPEN')} className="text-emerald-300">Reopen</button>}
            {o.applicationCount === 0 ? <button onClick={() => remove(o)} className="inline-flex items-center gap-1.5 text-red-300"><Trash2 size={14} />Delete</button> : <span className="text-xs text-[var(--muted)]">Has applications: close it instead of deleting</span>}
          </div>
        </li>))}</ul>
    </SubPage>
  );
}
