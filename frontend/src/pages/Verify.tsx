import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Search, SearchX } from 'lucide-react';
import CertificateCard from '../components/CertificateCard';
import Button from '../components/Button';
import { Skeleton } from '../components/Skeleton';
import { SplitText } from '../components/Reveal';
import { useFetch } from '../lib/useFetch';
import { looksLikeCertificateNo, normalizeCertificateInput } from '../lib/certificate';
import type { VerifyRes } from '../lib/learnTypes';

// Public page: anyone (an employer, for example) can check a certificate by its ID. No login needed.
function Result({ no }: { no: string }) {
  const { data, error, loading } = useFetch<VerifyRes>(`/certificates/verify/${encodeURIComponent(no)}`);
  if (loading && !data) return <div className="mt-10 space-y-4"><Skeleton className="h-12 w-1/2" /><Skeleton className="aspect-[1.414/1] w-full max-w-3xl" /></div>;
  if (error || !data) return <p role="alert" className="mt-10 text-red-300">{error ?? 'Could not check this certificate right now. Please try again.'}</p>;
  if (data.status === 'invalid-format') return <Banner tone="amber" icon={<AlertTriangle />} title="That does not look like a valid certificate ID" text="Certificate IDs look like SB-2026-7K3M-9QX4-R. Check for a mistyped character and try again." />;
  if (data.status === 'not-found') return <Banner tone="red" icon={<SearchX />} title="No certificate found" text="The ID is well formed but no certificate has been issued with it. Make sure you copied it exactly." />;
  const revoked = data.status === 'revoked';
  return (
    <div className="mt-10">
      <Banner tone={revoked ? 'amber' : 'green'} icon={revoked ? <AlertTriangle /> : <CheckCircle2 />} title={revoked ? 'This certificate has been revoked' : 'Valid certificate'}
        text={revoked ? 'It was issued by SkillBridge but is no longer valid.' : `Issued by SkillBridge to ${data.certificate.studentName}.`} />
      <div className="mt-8"><CertificateCard c={data.certificate} revoked={revoked} /></div>
    </div>
  );
}
const tones = { green: 'border-emerald-400/50 bg-emerald-400/10 text-emerald-300', amber: 'border-amber-400/50 bg-amber-400/10 text-amber-200', red: 'border-red-400/50 bg-red-400/10 text-red-300' };
function Banner({ tone, icon, title, text }: { tone: keyof typeof tones; icon: React.ReactNode; title: string; text: string }) {
  return <div role="status" className={`mt-10 flex items-start gap-3 rounded-2xl border p-5 ${tones[tone]}`}><span className="mt-0.5 shrink-0">{icon}</span><div><p className="font-display text-lg font-semibold text-white">{title}</p><p className="text-sm">{text}</p></div></div>;
}

export default function Verify() {
  const { no } = useParams();
  const nav = useNavigate();
  const [value, setValue] = useState(no ?? '');
  const [hint, setHint] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = normalizeCertificateInput(value);
    if (!v) return setHint('Enter the certificate ID.');
    setHint(looksLikeCertificateNo(v) ? '' : 'Tip: the ID should look like SB-2026-7K3M-9QX4-R.');
    nav(`/verify/${encodeURIComponent(v)}`);
  };
  return (
    <main className="container-x pb-10 pt-36">
      <h1 className="text-5xl font-bold"><SplitText text="Verify a certificate" /></h1>
      <p className="mt-4 max-w-xl text-[var(--muted)]">Enter the certificate ID printed on a SkillBridge certificate to confirm it is genuine, who earned it and for which course.</p>
      <form onSubmit={submit} className="mt-8 flex max-w-xl flex-wrap gap-3" role="search">
        <div className="relative min-w-[16rem] flex-1"><Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><input className="input !pl-11 font-mono" aria-label="Certificate ID" placeholder="SB-2026-7K3M-9QX4-R" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" spellCheck={false} /></div>
        <Button type="submit">Verify</Button>
      </form>
      {hint && <p className="mt-2 text-sm text-amber-200">{hint}</p>}
      {no && <Result key={no} no={no} />}
      {!no && <p className="mt-10 text-sm text-[var(--muted)]">Want to earn one? <Link to="/courses" className="text-brand-bright">Browse courses</Link>.</p>}
    </main>
  );
}
