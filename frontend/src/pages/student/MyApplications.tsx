import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BadgeCheck, Bookmark } from 'lucide-react';
import SubPage from '../../components/dashboard/SubPage';
import { Badge, EmptyState } from '../../components/dashboard/parts';
import { Skeleton } from '../../components/Skeleton';
import { CompanyMark, ErrorBox, MatchBadge, Meta, oppPath } from '../../components/opportunity/parts';
import { api } from '../../lib/api';
import { errorText } from '../../lib/forms';
import { useFetch } from '../../lib/useFetch';
import { STATUS_LABEL, statusTone, typeLabel, type AppStatus, type Opp } from '../../lib/opportunities';

interface Invite { id: string; message: string; status: 'SENT' | 'SEEN' | 'DISMISSED'; createdAt: string; listingId: string | null; listingTitle: string | null; company: { name: string; verified: boolean } }
interface App { id: string; status: AppStatus; appliedAt: string; statusUpdatedAt: string; coverLetter: string | null; canWithdraw: boolean; opportunity: Opp }
const STEPS: AppStatus[] = ['SUBMITTED', 'REVIEWING', 'SHORTLISTED', 'INTERVIEW', 'OFFERED'];

function Stepper({ status }: { status: AppStatus }) {
  if (status === 'REJECTED' || status === 'WITHDRAWN') return <p className="text-sm text-[var(--muted)]">{status === 'REJECTED' ? 'The employer did not move forward with this application.' : 'You withdrew this application.'}</p>;
  const at = STEPS.indexOf(status);
  return <ol className="flex items-center gap-1.5" aria-label={`Progress: ${STATUS_LABEL[status]}`}>{STEPS.map((s, i) => <li key={s} className="flex flex-1 flex-col gap-1.5"><span className={`h-1.5 rounded-full ${i <= at ? 'bg-gradient-to-r from-brand to-brand-purple' : 'bg-white/10'}`} /><span className={`hidden text-[11px] sm:block ${i === at ? 'font-semibold text-white' : 'text-[var(--muted)]'}`}>{STATUS_LABEL[s]}</span></li>)}</ol>;
}

export default function MyApplications() {
  const apps = useFetch<{ applications: App[] }>('/me/applications'); const saved = useFetch<{ saved: Opp[] }>('/me/saved');
  const [sp] = useSearchParams(); const invites = useFetch<{ invitations: Invite[] }>('/me/invitations');
  const [tab, setTab] = useState<'applications' | 'saved' | 'invitations'>(sp.get('tab') === 'invitations' ? 'invitations' : 'applications'); const [note, setNote] = useState('');
  const mark = async (i: Invite, status: 'SEEN' | 'DISMISSED') => { setNote(''); try { await api(`/me/invitations/${i.id}/status`, { method: 'POST', body: { status } }); invites.reload(); } catch (e) { setNote(errorText(e)); } };
  const unread = invites.data?.invitations.filter((i) => i.status === 'SENT').length ?? 0;
  const withdraw = async (a: App) => { if (!window.confirm(`Withdraw your application for "${a.opportunity.title}"?`)) return; setNote(''); try { await api(`/me/applications/${a.id}/withdraw`, { method: 'POST' }); apps.reload(); } catch (e) { setNote(errorText(e)); } };
  const unsave = async (o: Opp) => { setNote(''); try { await api(`/opportunities/${o.id}/save`, { method: 'DELETE' }); saved.reload(); } catch (e) { setNote(errorText(e)); } };
  const tabBtn = (id: typeof tab, label: string, n?: number) => <button role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`rounded-full border px-5 py-2 text-sm transition-colors ${tab === id ? 'border-brand-bright bg-brand/20' : 'border-white/15 text-[var(--muted)] hover:text-white'}`}>{label}{n !== undefined ? ` (${n})` : ''}</button>;

  return (
    <SubPage title="My applications" subtitle="Track every application and keep listings you want to come back to." back="/student" backLabel="Back to dashboard">
      <div role="tablist" className="flex gap-3">{tabBtn('applications', 'Applications', apps.data?.applications.length)}{tabBtn('saved', 'Saved', saved.data?.saved.length)}{tabBtn('invitations', unread > 0 ? `Invitations · ${unread} new` : 'Invitations', undefined)}</div>
      {note && <ErrorBox>{note}</ErrorBox>}
      {tab === 'applications' && <>
        {apps.loading && !apps.data && <Skeleton className="h-40" />}{apps.error && <ErrorBox>{apps.error}</ErrorBox>}
        {apps.data?.applications.length === 0 && <EmptyState text="You have not applied to anything yet. Browse open roles and internships to get started." to="/jobs" cta="Browse jobs" />}
        <ul className="space-y-4">{apps.data?.applications.map((a) => (
          <li key={a.id} className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-4"><CompanyMark name={a.opportunity.company.name} logoUrl={a.opportunity.company.logoUrl} />
                <div className="min-w-0"><h2 className="text-lg font-semibold"><Link to={oppPath(a.opportunity)} className="hover:text-brand-bright">{a.opportunity.title}</Link></h2><p className="text-sm text-[var(--muted)]">{a.opportunity.company.name} · {typeLabel(a.opportunity.type)}</p></div></div>
              <Badge tone={statusTone(a.status)}>{STATUS_LABEL[a.status]}</Badge>
            </div>
            <div className="mt-5"><Stepper status={a.status} /></div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--muted)]"><span>Applied {new Date(a.appliedAt).toLocaleDateString('en-GB')} · updated {new Date(a.statusUpdatedAt).toLocaleDateString('en-GB')}{a.opportunity.status === 'CLOSED' ? ' · listing closed' : ''}</span>
              {a.canWithdraw && <button onClick={() => withdraw(a)} className="text-red-300 hover:underline">{a.status === 'OFFERED' ? 'Decline offer' : 'Withdraw'}</button>}</div>
          </li>))}</ul></>}
      {tab === 'saved' && <>
        {saved.loading && !saved.data && <Skeleton className="h-40" />}{saved.error && <ErrorBox>{saved.error}</ErrorBox>}
        {saved.data?.saved.length === 0 && <EmptyState text="Nothing saved yet. Tap the bookmark on a listing to keep it here." to="/jobs" cta="Browse jobs" />}
        <ul className="grid gap-4 md:grid-cols-2">{saved.data?.saved.map((o) => (
          <li key={o.id} className="card flex flex-col gap-3 p-5">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="font-semibold"><Link to={oppPath(o)} className="hover:text-brand-bright">{o.title}</Link></h2><p className="text-sm text-[var(--muted)]">{o.company.name}</p></div>
              <button onClick={() => unsave(o)} aria-label={`Remove ${o.title} from saved`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/15 hover:border-red-400/60"><Bookmark size={16} className="fill-brand-bright text-brand-bright" /></button></div>
            <Meta o={o} /><div className="flex flex-wrap gap-2"><MatchBadge match={o.match} />{!o.acceptingApplications && <Badge tone="red">{o.status === 'CLOSED' ? 'Closed' : 'Deadline passed'}</Badge>}</div>
          </li>))}</ul></>}
      {tab === 'invitations' && <>
        {invites.loading && !invites.data && <Skeleton className="h-40" />}{invites.error && <ErrorBox>{invites.error}</ErrorBox>}
        <p className="text-sm text-[var(--muted)]">Verified employers can invite students who chose to be discoverable. Your email is never shared: reply by applying to a listing. You can turn discoverability off on your <Link to="/student#profile" className="text-brand-bright">dashboard</Link>.</p>
        {invites.data?.invitations.length === 0 && <EmptyState text="No invitations yet. Switch on “Let verified employers find me” in your profile to be discoverable." to="/student#profile" cta="Open profile settings" />}
        <ul className="space-y-4">{invites.data?.invitations.filter((i) => i.status !== 'DISMISSED').map((i) => (
          <li key={i.id} className={`card p-6 ${i.status === 'SENT' ? 'border-brand-bright/50' : ''}`}>
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="flex items-center gap-2 text-lg font-semibold">{i.company.name}{i.company.verified ? <BadgeCheck size={16} className="text-emerald-400" aria-label="Verified employer" /> : <Badge tone="amber">Unverified</Badge>}</h2>
              <p className="text-xs text-[var(--muted)]">{new Date(i.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}{i.listingTitle ? ` · about “${i.listingTitle}”` : ''}</p></div>{i.status === 'SENT' && <Badge tone="blue">New</Badge>}</div>
            <p className="mt-3 whitespace-pre-line text-sm text-[var(--muted)]">{i.message}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">{i.listingId && <Link to={`/jobs/${i.listingId}`} className="text-brand-bright">View the listing</Link>}{i.status === 'SENT' && <button onClick={() => mark(i, 'SEEN')} className="text-[var(--muted)] hover:text-white">Mark as read</button>}<button onClick={() => mark(i, 'DISMISSED')} className="text-red-300 hover:underline">Dismiss</button></div>
          </li>))}</ul></>}
    </SubPage>
  );
}
