import { Link, useSearchParams } from 'react-router-dom';
import { Award, BookOpen, Lightbulb, MessageCircle, TrendingUp } from 'lucide-react';
import SubPage from '../../components/dashboard/SubPage';
import { Badge, EmptyState, ProgressBar } from '../../components/dashboard/parts';
import { ErrorBox } from '../../components/opportunity/parts';
import { Skeleton } from '../../components/Skeleton';
import { PRIORITY_LABEL, type RecResult } from '../../lib/ai';
import { toQuery } from '../../lib/opportunities';
import { useFetch } from '../../lib/useFetch';

const tone = { high: 'green', medium: 'blue', low: 'amber' } as const;

// Explainable skill suggestions: every item says why it is suggested and what it would change for the student.
export default function Recommendations() {
  const [sp, setSp] = useSearchParams(); const role = sp.get('role') ?? '';
  const { data, loading, error } = useFetch<RecResult>(`/ai/recommendations${toQuery({ role })}`);
  const target = data?.basis.targetRole ?? data?.basis.inferredRole ?? null;
  return (
    <SubPage title="Skill recommendations" subtitle="What to learn next, based on real open listings, the skills you already have and the role you are heading for." back="/student" backLabel="Back to dashboard"
      actions={<Link to="/student/assistant" className="btn btn-ghost"><MessageCircle size={16} />Ask the career assistant</Link>}>
      <section className="card grid gap-4 p-5 md:grid-cols-[260px_1fr] md:items-end" aria-label="Role">
        <div><label htmlFor="role" className="mb-1.5 block text-sm">Aim for a role</label>
          <select id="role" className="input" value={role} onChange={(e) => { const n = new URLSearchParams(sp); if (e.target.value) n.set('role', e.target.value); else n.delete('role'); setSp(n, { replace: true }); }}>
            <option value="">Closest to my skills</option>{data?.roles.map((r) => <option key={r.key} value={r.key}>{r.title}</option>)}</select></div>
        {data && <p className="text-sm text-[var(--muted)]" aria-live="polite">Based on {data.basis.openListings} open {data.basis.openListings === 1 ? 'listing' : 'listings'} and {data.skills} {data.skills === 1 ? 'skill' : 'skills'} you list.{target ? ` Role in focus: ${target.title}${data.basis.targetRole ? '' : ' (the closest to your current skills)'}.` : ''}</p>}
      </section>
      {loading && !data && <Skeleton className="h-64" />}{error && <ErrorBox>{error}</ErrorBox>}
      {data && <>
        {data.notes.length > 0 && <ul className="space-y-2" aria-label="Notes">{data.notes.map((n) => <li key={n} role="note" className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">{n} {/not listed any skills/.test(n) && <Link to="/student/portfolio" className="underline">Add your skills</Link>}</li>)}</ul>}
        {data.roleFit.length > 0 && <section aria-label="Role fit"><h2 className="font-display text-xl font-semibold">How close you are to common roles</h2>
          <ul className="mt-4 grid gap-4 md:grid-cols-3">{data.roleFit.map((f) => <li key={f.key} className="card p-5"><button onClick={() => { const n = new URLSearchParams(sp); n.set('role', f.key); setSp(n, { replace: true }); }} className="text-left font-semibold hover:text-brand-bright">{f.title}</button>
            <div className="mt-3"><ProgressBar percent={f.coverage} /></div><p className="mt-2 text-xs text-[var(--muted)]">{f.missingCore.length === 0 ? 'You list every core skill.' : `Still to learn: ${f.missingCore.join(', ')}`}</p></li>)}</ul></section>}

        <section aria-label="Recommended skills"><h2 className="font-display text-xl font-semibold">Skills to learn next</h2>
          {data.recommendations.length === 0 ? <div className="mt-4"><EmptyState text="You already list every skill I can suggest from today's listings. Keep building projects and strengthening what you have." /></div> : (
            <ol className="mt-4 space-y-4">{data.recommendations.map((r, i) => (
              <li key={r.skill} className="card p-6">
                <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="flex items-center gap-3 text-lg font-semibold"><span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-brand to-brand-purple text-sm">{i + 1}</span>{r.skill}</h3><Badge tone={tone[r.priority]}>{PRIORITY_LABEL[r.priority]}</Badge></div>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[var(--muted)]">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
                {r.improves.length > 0 && <div className="mt-4 rounded-xl bg-white/5 p-4 text-sm"><p className="flex items-center gap-2 font-medium"><TrendingUp size={15} className="text-emerald-400" />What it would change</p>
                  <ul className="mt-2 space-y-1 text-[var(--muted)]">{r.improves.slice(0, 2).map((m) => <li key={m.id}>Your match for <Link to={`/jobs/${m.id}`} className="text-brand-bright">{m.title}</Link> would go from {m.from}% to {m.to}%.</li>)}</ul></div>}
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                  {r.courses.slice(0, 2).map((c) => <Link key={c} to={`/courses/${c}`} className="inline-flex items-center gap-1.5 text-brand-bright"><BookOpen size={14} />{data.courseTitles[c] ?? c}</Link>)}
                  {r.assessments.slice(0, 1).map((a) => <Link key={a} to={`/assessments/${a}`} className="inline-flex items-center gap-1.5 text-brand-bright"><Award size={14} />Take the assessment</Link>)}
                  {r.courses.length === 0 && r.practice && <p className="flex items-start gap-1.5 text-[var(--muted)]"><Lightbulb size={14} className="mt-0.5 shrink-0 text-amber-300" /><span><b className="text-white">No SkillBridge course yet.</b> {r.practice}</span></p>}
                </div>
              </li>))}</ol>)}
        </section>
        {data.strengthen.length > 0 && <section aria-label="Skills to strengthen"><h2 className="font-display text-xl font-semibold">Skills to strengthen</h2><ul className="mt-4 grid gap-3 md:grid-cols-2">{data.strengthen.map((s) => <li key={s.skill} className="card p-5 text-sm"><b className="text-base">{s.skill}</b><p className="mt-1 text-[var(--muted)]">{s.reason}.</p>{s.assessments[0] && <Link to={`/assessments/${s.assessments[0]}`} className="mt-2 inline-block text-brand-bright">Prove your level with the assessment →</Link>}</li>)}</ul></section>}
        <p className="text-xs text-[var(--muted)]">These suggestions are calculated by SkillBridge from the listings that are open today. They are guidance, not a guarantee of any job, and they change as listings and your skills change.</p>
      </>}
    </SubPage>
  );
}
