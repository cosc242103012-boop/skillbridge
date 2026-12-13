import { FormEvent, useState } from 'react';
import { BadgeCheck, Clock, ShieldAlert } from 'lucide-react';
import Button from '../Button';
import { TextArea } from '../Field';
import { Skeleton } from '../Skeleton';
import { api } from '../../lib/api';
import { errorText, fieldErrors } from '../../lib/forms';
import { useFetch } from '../../lib/useFetch';

interface State {
  verified: boolean; canSubmit: boolean; reason: string | null; readiness: { ready: boolean; missing: string[] };
  request: null | { id: string; status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVOKED'; message: string; reviewNote: string | null; createdAt: string; reviewedAt: string | null };
}

// Employers ask, admins decide. Verified companies get a badge on their listings and can use candidate search.
export default function EmployerVerification({ onChanged }: { onChanged: () => void }) {
  const { data, loading, error, reload } = useFetch<State>('/employer/verification');
  const [message, setMessage] = useState(''); const [errs, setErrs] = useState<Record<string, string>>({}); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(''); setErrs({});
    try { await api('/employer/verification', { method: 'POST', body: { message } }); setMessage(''); reload(); onChanged(); } catch (er) { setErrs(fieldErrors(er)); setMsg(errorText(er)); } finally { setBusy(false); }
  };
  if (loading && !data) return <Skeleton className="h-28" />;
  if (error) return <p role="alert" className="text-red-300">{error}</p>;
  if (!data) return null;
  const r = data.request;
  return (
    <div className="space-y-4">
      {data.verified ? (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4"><BadgeCheck className="mt-0.5 shrink-0 text-emerald-400" /><div className="text-sm"><b>Your company is verified.</b><p className="mt-1 text-[var(--muted)]">Students see the badge on your listings, and you can use <a className="text-brand-bright" href="/employer/candidates">candidate search</a>. Changing your company name or website removes the badge until an admin reviews it again.</p></div></div>
      ) : r?.status === 'PENDING' ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4"><Clock className="mt-0.5 shrink-0 text-amber-300" /><div className="text-sm"><b>Your request is waiting for review.</b><p className="mt-1 text-[var(--muted)]">Sent {new Date(r.createdAt).toLocaleDateString('en-GB')}. You will get a notification when an admin decides.</p></div></div>
      ) : (
        <>
          {(r?.status === 'REJECTED' || r?.status === 'REVOKED') && <div className="flex items-start gap-3 rounded-2xl border border-red-400/30 bg-red-400/10 p-4"><ShieldAlert className="mt-0.5 shrink-0 text-red-300" /><div className="text-sm"><b>{r.status === 'REVOKED' ? 'Your verification was removed.' : 'Your last request was not approved.'}</b>{r.reviewNote && <p className="mt-1 text-[var(--muted)]">Reason: {r.reviewNote}</p>}</div></div>}
          <p className="text-sm text-[var(--muted)]">Verification tells students your company is real. An admin checks your website and contact details. Until then, your listings show an “Unverified” label and candidate search is locked.</p>
          {!data.readiness.ready && <p role="status" className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">Complete your company profile first: {data.readiness.missing.join(', ')}.</p>}
          {data.canSubmit ? (
            <form onSubmit={submit} noValidate className="space-y-3">
              <TextArea id="vmessage" label="How can we confirm your company?" rows={4} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} error={errs.message} placeholder="For example: our registration number, a page on our website that lists you, or a work email on our company domain." />
              <div className="flex items-center gap-4"><Button type="submit">{busy ? 'Sending…' : 'Request verification'}</Button>{msg && <span role="alert" className="text-sm text-red-300">{msg}</span>}</div>
            </form>
          ) : data.reason && !data.readiness.missing.length && <p className="text-sm text-[var(--muted)]">{data.reason}</p>}
        </>)}
    </div>
  );
}
