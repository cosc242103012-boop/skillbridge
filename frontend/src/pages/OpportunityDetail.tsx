import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, ExternalLink, Flag } from 'lucide-react';
import { Reveal } from '../components/Reveal';
import Button from '../components/Button';
import { Skeleton } from '../components/Skeleton';
import { TextArea } from '../components/Field';
import { Badge } from '../components/dashboard/parts';
import { Chips, CompanyMark, ErrorBox, MatchBadge, Meta } from '../components/opportunity/parts';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../lib/api';
import { useFetch } from '../lib/useFetch';
import { safeHref, STATUS_LABEL, statusTone, typeLabel, type OppDetail } from '../lib/opportunities';

const REPORT_REASONS = [['SCAM', 'It looks like a scam or asks for money'], ['MISLEADING', 'It is misleading or false'], ['DISCRIMINATORY', 'It is discriminatory'], ['DUPLICATE', 'It is a duplicate'], ['OTHER', 'Something else']] as const;
function ReportListing({ id }: { id: string }) {
  const [open, setOpen] = useState(false); const [reason, setReason] = useState<string>('SCAM'); const [details, setDetails] = useState(''); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const send = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null); setErr('');
    try { await api(`/opportunities/${id}/report`, { method: 'POST', body: { reason, details } }); setMsg({ ok: true, text: 'Thank you. Our team will review this listing.' }); setOpen(false); }
    catch (er) { if (er instanceof ApiError && er.fields?.details) setErr(er.fields.details[0]); setMsg({ ok: false, text: er instanceof Error ? er.message : 'Could not send the report.' }); } finally { setBusy(false); }
  };
  return (
    <div className="text-sm">
      {!open && !msg?.ok && <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-[var(--muted)] hover:text-white"><Flag size={14} />Report this listing</button>}
      {open && <form onSubmit={send} noValidate className="card space-y-3 p-4"><label htmlFor="rr" className="block font-medium">What is wrong?</label>
        <select id="rr" className="input" value={reason} onChange={(e) => setReason(e.target.value)}>{REPORT_REASONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <TextArea id="rd" label={reason === 'OTHER' ? 'Details (required)' : 'Details (optional)'} rows={3} maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} error={err} />
        <div className="flex items-center gap-3"><Button type="submit">{busy ? 'Sending…' : 'Send report'}</Button><button type="button" onClick={() => setOpen(false)} className="text-[var(--muted)]">Cancel</button></div></form>}
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`mt-2 ${msg.ok ? 'text-emerald-300' : 'text-red-300'}`}>{msg.text}</p>}
    </div>
  );
}

function ApplyPanel({ o, reload }: { o: OppDetail; reload: () => void }) {
  const { user } = useAuth(); const nav = useNavigate();
  const [letter, setLetter] = useState(''); const [share, setShare] = useState(true);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null); const [fieldErr, setFieldErr] = useState('');
  const v = o.viewer;

  if (!user) return <div className="space-y-3"><p className="text-sm text-[var(--muted)]">Log in with a student account to apply.</p><Button to="/login" arrow>Log in to apply</Button><p className="text-xs text-[var(--muted)]">New here? <Link to="/register" className="text-brand-bright">Create a free account</Link></p></div>;
  if (user.role !== 'STUDENT') return <p className="text-sm text-[var(--muted)]">Only student accounts can apply to listings.</p>;
  if (v?.application) {
    const a = v.application;
    return <div className="space-y-3"><div className="flex items-center gap-2"><Badge tone={statusTone(a.status)}>{STATUS_LABEL[a.status]}</Badge><span className="text-xs text-[var(--muted)]">applied {new Date(a.appliedAt).toLocaleDateString('en-GB')}</span></div>
      <Link to="/student/applications" className="text-sm text-brand-bright">Track this application →</Link></div>;
  }
  if (!o.acceptingApplications) return <p className="text-sm text-amber-300">{o.status === 'CLOSED' ? 'This listing is closed.' : 'The deadline has passed.'}</p>;

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null); setFieldErr('');
    try { await api(`/opportunities/${o.id}/apply`, { method: 'POST', body: { coverLetter: letter, sharePortfolio: v?.hasPortfolio ? share : false } }); setMsg({ ok: true, text: 'Application sent. The employer has been notified.' }); reload(); }
    catch (err) { if (err instanceof ApiError && err.fields?.coverLetter) setFieldErr(err.fields.coverLetter[0]); setMsg({ ok: false, text: err instanceof Error ? err.message : 'Could not send your application.' }); if (err instanceof ApiError && err.status === 401) nav('/login'); }
    finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <TextArea id="coverLetter" label="Note to the employer (optional)" rows={5} maxLength={2000} value={letter} onChange={(e) => setLetter(e.target.value)} error={fieldErr} placeholder="Why are you a good fit? Mention a relevant project or course." />
      {v?.hasPortfolio
        ? <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 accent-[#3478f6]" checked={share} onChange={(e) => setShare(e.target.checked)} /><span>Let this employer open my portfolio, even if it is private.</span></label>
        : <p className="text-xs text-[var(--muted)]">Tip: <Link to="/student/portfolio" className="text-brand-bright">build a portfolio</Link> first so employers can see your projects.</p>}
      <p className="text-xs text-[var(--muted)]">The employer will see your name, email, profile, skills and this note.</p>
      <div className="flex items-center gap-4"><Button type="submit">{busy ? 'Sending…' : 'Apply now'}</Button></div>
      {msg && <p role="status" className={`text-sm ${msg.ok ? 'text-emerald-300' : 'text-red-300'}`}>{msg.text}</p>}
    </form>
  );
}

export default function OpportunityDetail() {
  const { id } = useParams(); const { user } = useAuth(); const nav = useNavigate();
  const { data: o, loading, error, reload, setData } = useFetch<OppDetail>(id ? `/opportunities/${id}` : null);
  const [saveErr, setSaveErr] = useState('');
  const toggleSave = async () => {
    if (!user) { nav('/login'); return; } if (!o?.viewer) return;
    const was = o.viewer.saved; setSaveErr('');
    setData({ ...o, viewer: { ...o.viewer, saved: !was } });
    try { await api(`/opportunities/${o.id}/save`, { method: was ? 'DELETE' : 'POST' }); } catch (e) { setData(o); setSaveErr(e instanceof Error ? e.message : 'Could not update.'); }
  };
  const back = o?.type === 'INTERNSHIP' ? '/internships' : '/jobs';
  const site = safeHref(o?.company.website);

  return (
    <main className="container-x pb-24 pt-32">
      <Link to={back} className="inline-flex items-center gap-2 text-sm text-[var(--muted)] hover:text-white"><ArrowLeft size={16} />Back to {back === '/jobs' ? 'jobs' : 'internships'}</Link>
      {loading && <div className="mt-8 space-y-4"><Skeleton className="h-28" /><Skeleton className="h-64" /></div>}
      {error && <div className="mt-8"><ErrorBox>{error === 'This listing was not found.' ? 'This listing does not exist or is no longer available.' : error}</ErrorBox></div>}
      {o && (
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
          <Reveal y={24}>
            <header className="flex items-start gap-5">
              <CompanyMark name={o.company.name} logoUrl={o.company.logoUrl} size={64} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><Badge>{typeLabel(o.type)}</Badge><Badge tone="blue">{o.category}</Badge>{o.status === 'CLOSED' && <Badge tone="red">Closed</Badge>}<MatchBadge match={o.viewer?.match} /></div>
                <h1 className="mt-2 text-3xl font-bold md:text-4xl">{o.title}</h1>
                <p className="mt-1 text-[var(--muted)]">{o.company.name}{o.company.verified ? ' · Verified employer' : ' · This employer has not been verified yet'}</p>
              </div>
            </header>
            <div className="mt-6"><Meta o={o} /></div>
            <section className="mt-10"><h2 className="font-display text-xl font-semibold">About the role</h2><p className="mt-3 whitespace-pre-line leading-relaxed text-[var(--muted)]">{o.description}</p></section>
            {o.requirements.length > 0 && <section className="mt-8"><h2 className="font-display text-xl font-semibold">Requirements</h2><ul className="mt-3 list-disc space-y-1.5 pl-5 text-[var(--muted)]">{o.requirements.map((r) => <li key={r}>{r}</li>)}</ul></section>}
            {o.skills.length > 0 && <section className="mt-8"><h2 className="font-display text-xl font-semibold">Skills</h2><div className="mt-3"><Chips items={o.skills} highlight={o.viewer?.match?.matched} /></div>
              {o.viewer?.match && o.viewer.match.missing.length > 0 && <p className="mt-3 text-sm text-[var(--muted)]">Skills to build: {o.viewer.match.missing.join(', ')}. <Link to="/courses" className="text-brand-bright">Find a course</Link></p>}
              {o.viewer?.match && o.viewer.match.percent === 100 && <p className="mt-3 text-sm text-emerald-300">You list every skill this listing asks for.</p>}</section>}
          </Reveal>
          <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start">
            <div className="card p-6"><h2 className="font-display text-lg font-semibold">Apply</h2><div className="mt-4"><ApplyPanel o={o} reload={reload} /></div></div>
            {user?.role === 'STUDENT' && o.status !== 'CLOSED' && <>
              <button onClick={toggleSave} aria-pressed={!!o.viewer?.saved} className="btn btn-ghost w-full justify-center"><Bookmark size={16} className={o.viewer?.saved ? 'fill-brand-bright text-brand-bright' : ''} />{o.viewer?.saved ? 'Saved' : 'Save for later'}</button>
              {saveErr && <p role="alert" className="text-sm text-red-300">{saveErr}</p>}</>}
            {user?.role === 'STUDENT' && o.status !== 'DRAFT' && <ReportListing id={o.id} />}
            <div className="card p-6 text-sm"><h2 className="font-display text-lg font-semibold">About {o.company.name}</h2>
              <dl className="mt-3 space-y-1.5 text-[var(--muted)]">{o.company.industry && <div><dt className="inline">Industry: </dt><dd className="inline">{o.company.industry}</dd></div>}{o.company.location && <div><dt className="inline">Based in: </dt><dd className="inline">{o.company.location}</dd></div>}</dl>
              {site && <a href={site} target="_blank" rel="noopener noreferrer nofollow" className="mt-3 inline-flex items-center gap-1.5 text-brand-bright">Company website<ExternalLink size={14} /></a>}</div>
          </aside>
        </div>)}
    </main>
  );
}
