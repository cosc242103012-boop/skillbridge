import { useState } from 'react';
import { Activity, CheckCircle2, CircleAlert, PlugZap } from 'lucide-react';
import { Badge } from '../../components/dashboard/parts';
import { ErrorBox } from '../../components/opportunity/parts';
import { Skeleton } from '../../components/Skeleton';
import { api } from '../../lib/api';
import { errorText } from '../../lib/forms';
import { useFetch } from '../../lib/useFetch';
import type { AiAdminStatus, AiTestResult, AiUsage } from '../../lib/ai';

const REASON_LABEL: Record<string, string> = { timeout: 'Timed out', network: 'Could not connect', http: 'Provider refused the request', bad_response: 'Unreadable answer', circuit_open: 'Skipped (provider paused)' };

function Tile({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return <li className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"><p className="text-2xl font-bold">{value}</p><p className="text-sm text-[var(--muted)]">{label}</p>{hint && <p className="mt-1 text-xs text-[var(--muted)]">{hint}</p>}</li>;
}

export default function AdminAi() {
  const status = useFetch<AiAdminStatus>('/admin/ai/status'); const [days, setDays] = useState(7); const usage = useFetch<AiUsage>(`/admin/ai/usage?days=${days}`);
  const [test, setTest] = useState<AiTestResult | null>(null); const [testing, setTesting] = useState(false); const [testErr, setTestErr] = useState('');
  const runTest = async () => { setTesting(true); setTest(null); setTestErr(''); try { setTest(await api<AiTestResult>('/admin/ai/test', { method: 'POST' })); status.reload(); } catch (e) { setTestErr(errorText(e)); } finally { setTesting(false); } };
  const s = status.data; const u = usage.data; const peak = Math.max(1, ...(u?.daily.map((d) => d.provider + d.builtIn) ?? [1]));

  return (
    <div className="space-y-8">
      <p className="text-sm text-[var(--muted)]">The assistant works without any provider (free, built-in guidance, always labelled). A provider is optional and is set in the server environment (see docs/AI_SETUP.md). The key and the provider address are never shown here.</p>
      {status.error && <ErrorBox>{status.error}</ErrorBox>}{status.loading && !s && <Skeleton className="h-32" />}
      {s && (
        <section aria-label="Configuration" className="grid gap-4 md:grid-cols-[1fr_auto] md:items-start">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <div className="flex flex-wrap items-center gap-3"><h3 className="font-display text-lg font-semibold">{s.mode === 'provider' ? 'Provider connected' : 'Built-in guidance only'}</h3>
              <Badge tone={s.mode === 'provider' ? 'green' : 'blue'}>{s.mode === 'provider' ? 'AI answers on' : 'No provider'}</Badge>
              {s.breaker && <Badge tone={s.breaker.state === 'closed' ? 'green' : s.breaker.state === 'open' ? 'red' : 'amber'}>{s.breaker.state === 'closed' ? 'Healthy' : s.breaker.state === 'open' ? `Paused, retry in ${s.breaker.retryInSeconds}s` : 'Trying again'}</Badge>}</div>
            <dl className="mt-3 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2"><div><dt className="inline text-[var(--muted)]">Provider: </dt><dd className="inline">{s.supportedProviders.find((p) => p.id === s.activeProvider)?.label ?? s.activeProvider}</dd></div>{s.model && <div><dt className="inline text-[var(--muted)]">Model: </dt><dd className="inline">{s.model}</dd></div>}{s.breaker && s.breaker.consecutiveFailures > 0 && <div><dt className="inline text-[var(--muted)]">Failures in a row: </dt><dd className="inline">{s.breaker.consecutiveFailures}</dd></div>}</dl>
            {s.configurationProblem && <p role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100"><CircleAlert size={16} className="mt-0.5 shrink-0" />{s.configurationProblem}</p>}
          </div>
          <div className="flex flex-col items-start gap-2"><button onClick={runTest} disabled={testing || s.mode === 'local'} className="btn btn-primary disabled:opacity-50"><PlugZap size={16} />{testing ? 'Testing…' : 'Test connection'}</button><p className="max-w-56 text-xs text-[var(--muted)]">Sends one tiny request to the provider (it may use a little of a free quota).{s.mode === 'local' ? ' Disabled: no provider is configured.' : ''}</p></div>
        </section>)}
      {testErr && <ErrorBox>{testErr}</ErrorBox>}
      {test && <p role="status" className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${test.ok ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-100' : 'border-red-400/30 bg-red-400/10 text-red-200'}`}>{test.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <CircleAlert size={16} className="mt-0.5 shrink-0" />}<span>{test.ok ? `The provider answered in ${test.latencyMs} ms.` : `Test failed: ${test.reason}`}</span></p>}

      {s && <section aria-label="Supported providers"><h3 className="font-display text-lg font-semibold">Supported providers</h3>
        <ul className="mt-3 grid gap-3 md:grid-cols-2">{s.supportedProviders.map((p) => <li key={p.id} className={`rounded-2xl border p-4 text-sm ${p.id === s.activeProvider ? 'border-brand-bright/60 bg-brand/10' : 'border-white/10 bg-white/[0.03]'}`}><p className="flex flex-wrap items-center gap-2 font-semibold">{p.label}<code className="rounded bg-white/10 px-1.5 text-xs font-normal">AI_PROVIDER={p.id}</code>{p.id === s.activeProvider && <Badge tone="green">active</Badge>}</p><p className="mt-1 text-[var(--muted)]">{p.note}{p.keyRequired ? ' Needs AI_API_KEY.' : ''}</p></li>)}</ul></section>}

      <section aria-label="Usage">
        <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="flex items-center gap-2 font-display text-lg font-semibold"><Activity size={18} />Usage</h3>
          <label className="flex items-center gap-2 text-sm text-[var(--muted)]">Period<select className="input !w-auto !py-1.5" value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={14}>Last 14 days</option><option value={30}>Last 30 days</option></select></label></div>
        {usage.error && <div className="mt-3"><ErrorBox>{usage.error}</ErrorBox></div>}{usage.loading && !u && <Skeleton className="mt-3 h-28" />}
        {u && <>
          <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4"><Tile label="Questions asked" value={u.questions} /><Tile label="Students" value={u.students} /><Tile label="AI answers" value={u.providerAnswers} /><Tile label="Built-in answers" value={u.builtInAnswers} />
            <Tile label="Provider failures" value={u.fallbackAfterError} hint={u.fallbackRatePercent === null ? 'No provider attempts in this period' : `${u.fallbackRatePercent}% of ${u.providerAttempts} attempts`} /></ul>
          {Object.keys(u.failureReasons).length > 0 && <p className="mt-3 text-sm text-[var(--muted)]">Why built-in answers replaced the provider: {Object.entries(u.failureReasons).map(([k, n]) => `${REASON_LABEL[k] ?? k} (${n})`).join(', ')}.</p>}
          <div className="mt-5" role="img" aria-label={`Answers per day: ${u.daily.map((d) => `${d.date}: ${d.provider} AI, ${d.builtIn} built-in`).join('; ')}`}>
            <div className="flex h-32 items-end gap-1">{u.daily.map((d) => <div key={d.date} title={`${d.date}: ${d.provider} AI, ${d.builtIn} built-in`} className="flex min-w-0 flex-1 flex-col justify-end"><div className="rounded-t bg-gradient-to-t from-brand to-brand-purple" style={{ height: `${(d.provider / peak) * 100}%` }} /><div className="bg-white/25" style={{ height: `${(d.builtIn / peak) * 100}%` }} /></div>)}</div>
            <div className="mt-2 flex flex-wrap gap-4 text-xs text-[var(--muted)]"><span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded bg-brand" />AI answers</span><span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded bg-white/25" />Built-in answers</span><span>{u.daily[0]?.date} to {u.daily[u.daily.length - 1]?.date}</span></div></div>
        </>}
      </section>
    </div>
  );
}
