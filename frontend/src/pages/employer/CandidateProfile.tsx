import { FormEvent, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Github, Linkedin, MapPin, Send, ShieldCheck } from 'lucide-react';
import SubPage from '../../components/dashboard/SubPage';
import { Badge } from '../../components/dashboard/parts';
import Button from '../../components/Button';
import { TextArea } from '../../components/Field';
import { CompanyMark, ErrorBox } from '../../components/opportunity/parts';
import { Skeleton } from '../../components/Skeleton';
import { api } from '../../lib/api';
import { errorText, fieldErrors } from '../../lib/forms';
import { safeHref, type Opp } from '../../lib/opportunities';
import { LEVEL_NAMES, type CandidateDetail } from '../../lib/candidates';
import { formatDate } from '../../lib/certificate';
import { useFetch } from '../../lib/useFetch';

export default function CandidateProfile() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch<{ candidate: CandidateDetail; canInvite: boolean; invitedRecently: boolean }>(id ? `/employer/candidates/${id}` : null);
  const listings = useFetch<{ listings: (Opp & { status: string })[] }>('/employer/listings');
  const [message, setMessage] = useState(''); const [listingId, setListingId] = useState(''); const [errs, setErrs] = useState<Record<string, string>>({}); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null); const [busy, setBusy] = useState(false);
  const open = (listings.data?.listings ?? []).filter((l) => l.status === 'OPEN');
  const send = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null); setErrs({});
    try { await api(`/employer/candidates/${id}/invite`, { method: 'POST', body: { message, listingId } }); setMsg({ ok: true, text: 'Invitation sent. The student has been notified.' }); setMessage(''); reload(); }
    catch (er) { setErrs(fieldErrors(er)); setMsg({ ok: false, text: errorText(er) }); } finally { setBusy(false); }
  };
  const c = data?.candidate; const gh = safeHref(c?.githubUrl); const li = safeHref(c?.linkedinUrl);
  return (
    <SubPage title={c?.fullName ?? 'Candidate'} back="/employer/candidates" backLabel="Back to search">
      {loading && !data && <Skeleton className="h-64" />}
      {error && <ErrorBox>{error === 'This candidate is not available.' ? 'This candidate is not available. They may have stopped being discoverable.' : error}</ErrorBox>}
      {c && data && <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-8">
          <section className="card p-6"><div className="flex flex-wrap items-center gap-5"><CompanyMark name={c.fullName} logoUrl={null} size={72} />
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="text-2xl font-bold">{c.fullName}</h2>{c.openToWork && <Badge tone="green">Open to work</Badge>}</div>{c.headline && <p className="mt-1 text-[var(--muted)]">{c.headline}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--muted)]">{c.location && <span className="flex items-center gap-1.5"><MapPin size={14} />{c.location}</span>}{c.education && <span>{c.education}</span>}
                {gh && <a href={gh} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-1.5 text-brand-bright"><Github size={14} />GitHub</a>}{li && <a href={li} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-1.5 text-brand-bright"><Linkedin size={14} />LinkedIn</a>}
                {c.portfolioSlug && <Link to={`/portfolio/${c.portfolioSlug}`} target="_blank" className="text-brand-bright">Public portfolio</Link>}</div></div></div>
            {c.bio && <p className="mt-5 whitespace-pre-line text-[var(--muted)]">{c.bio}</p>}</section>
          <section className="card p-6"><h2 className="font-display text-xl font-semibold">Skills</h2>{c.skills.length === 0 ? <p className="mt-3 text-[var(--muted)]">No skills listed.</p> : (
            <ul className="mt-4 flex flex-wrap gap-3">{c.skills.map((s) => <li key={s.name} className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm"><span className="flex items-center gap-2 font-medium">{s.name}{s.verified && <ShieldCheck size={14} className="text-emerald-400" aria-label="Level confirmed by a SkillBridge assessment" />}</span><span className="text-xs text-[var(--muted)]">{LEVEL_NAMES[s.level]}{s.verified ? ' · assessed' : ' · self-rated'}</span></li>)}</ul>)}</section>
          {c.certificates.length > 0 && <section className="card p-6"><h2 className="font-display text-xl font-semibold">Verified certificates</h2><ul className="mt-4 space-y-2 text-sm">{c.certificates.map((x) => <li key={x.certificateNo} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/5 px-4 py-2.5"><span><b>{x.courseTitle}</b> <span className="text-[var(--muted)]">· issued {formatDate(x.issuedAt)}</span></span><Link to={`/verify/${x.certificateNo}`} target="_blank" className="text-brand-bright">Verify</Link></li>)}</ul></section>}
        </div>
        <aside className="lg:sticky lg:top-28 lg:self-start"><div className="card p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><Send size={16} />Invite to talk</h2>
          {data.canInvite ? (
            <form onSubmit={send} noValidate className="mt-4 space-y-4">
              <TextArea id="invite" label="Message" rows={5} maxLength={800} value={message} onChange={(e) => setMessage(e.target.value)} error={errs.message} placeholder="Say why you are reaching out and what you have in mind." />
              <div><label htmlFor="invlist" className="mb-1.5 block text-sm">About one of your listings (optional)</label><select id="invlist" className="input" value={listingId} onChange={(e) => setListingId(e.target.value)}><option value="">No specific listing</option>{open.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select></div>
              <p className="text-xs text-[var(--muted)]">The student gets a notification with your company name. Their email stays private; they decide whether to reply or apply.</p>
              <Button type="submit">{busy ? 'Sending…' : 'Send invitation'}</Button>
            </form>) : <p className="mt-3 text-sm text-[var(--muted)]">You already contacted this student recently. You can invite them again after the cooldown.</p>}
          {msg && <p role={msg.ok ? 'status' : 'alert'} className={`mt-3 text-sm ${msg.ok ? 'text-emerald-300' : 'text-red-300'}`}>{msg.text}</p>}
        </div></aside>
      </div>}
    </SubPage>
  );
}
