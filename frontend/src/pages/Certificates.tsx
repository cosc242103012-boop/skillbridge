import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Check, Copy, Download, ExternalLink, Printer } from 'lucide-react';
import CertificateCard from '../components/CertificateCard';
import { Skeleton } from '../components/Skeleton';
import { Reveal, SplitText } from '../components/Reveal';
import { api } from '../lib/api';
import { useFetch } from '../lib/useFetch';
import type { CertListItem } from '../lib/learnTypes';

interface Mine { certificates: CertListItem[]; claimable: { courseId: string; slug: string; title: string }[] }

export default function Certificates() {
  const { data, error, loading, reload } = useFetch<Mine>('/certificates/mine');
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(''); const [copied, setCopied] = useState('');
  const claim = async (slug: string) => {
    setBusy(slug); setMsg('');
    try { await api(`/certificates/claim/${slug}`, { method: 'POST' }); await reload(); }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Could not issue the certificate.'); } finally { setBusy(''); }
  };
  const copy = async (no: string) => {
    try { await navigator.clipboard.writeText(`${window.location.origin}/verify/${no}`); setCopied(no); setTimeout(() => setCopied(''), 1800); } catch { /* clipboard may be blocked */ }
  };
  return (
    <main className="container-x pb-10 pt-36">
      <h1 className="text-5xl font-bold"><SplitText text="Your certificates" /></h1>
      <p className="mt-4 max-w-xl text-[var(--muted)]">Certificates are issued automatically when you meet every requirement of a course. Each has a unique ID that anyone can verify online.</p>
      {loading && !data && <div className="mt-10 space-y-4"><Skeleton className="aspect-[1.414/1] w-full max-w-3xl" /></div>}
      {error && <p role="alert" className="mt-8 text-red-300">{error}</p>}
      {msg && <p role="alert" className="mt-6 rounded-xl bg-red-500/10 p-4 text-sm text-red-300">{msg}</p>}
      {data && data.claimable.length > 0 && (
        <section className="mt-10 space-y-3" aria-label="Completed courses waiting for a certificate">
          {data.claimable.map((c) => (
            <div key={c.courseId} className="card flex flex-wrap items-center justify-between gap-3 p-5"><span><b>{c.title}</b> <span className="text-[var(--muted)]">is complete. Your certificate is ready to be issued.</span></span>
              <button className="btn btn-primary !py-2" disabled={busy === c.slug} onClick={() => claim(c.slug)}><Award size={16} />{busy === c.slug ? 'Issuing...' : 'Get my certificate'}</button></div>))}
        </section>)}
      {data && data.certificates.length === 0 && data.claimable.length === 0 && (
        <div className="card mt-10 p-10 text-center"><Award size={36} className="mx-auto text-brand-bright" /><h2 className="mt-3 text-2xl font-bold">No certificates yet</h2>
          <p className="mx-auto mt-2 max-w-md text-[var(--muted)]">Finish all lessons, pass every quiz and the final exam, and submit the final project to earn your first one.</p>
          <Link to="/courses" className="btn btn-primary mt-6">Browse courses</Link></div>)}
      <div className="mt-12 space-y-16">
        {data?.certificates.map((c) => (
          <Reveal key={c.id}>
            <CertificateCard c={c} revoked={c.revoked} />
            <div className="mx-auto mt-5 flex max-w-3xl flex-wrap items-center justify-center gap-3">
              {!c.revoked && <>
                <a className="btn btn-primary !py-2" href={`/api/certificates/${c.certificateNo}/pdf`} download><Download size={16} />Download PDF</a>
                <a className="btn btn-ghost !py-2" href={`/api/certificates/${c.certificateNo}/pdf?theme=light&inline=1`} target="_blank" rel="noopener noreferrer"><Printer size={16} />Print version</a>
                <button className="btn btn-ghost !py-2" onClick={() => copy(c.certificateNo)}>{copied === c.certificateNo ? <Check size={16} /> : <Copy size={16} />}{copied === c.certificateNo ? 'Link copied' : 'Copy verification link'}</button></>}
              <Link className="btn btn-ghost !py-2" to={`/verify/${c.certificateNo}`}><ExternalLink size={16} />Public page</Link>
              {c.revoked && <p className="text-sm text-amber-200">This certificate was revoked and can no longer be downloaded.</p>}
            </div>
          </Reveal>))}
      </div>
    </main>
  );
}
