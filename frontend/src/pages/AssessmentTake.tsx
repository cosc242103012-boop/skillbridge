import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { CodeBlock } from '../components/learn/Blocks';
import { ScoreRing, SkillMeter } from '../components/SkillMeter';
import { Skeleton } from '../components/Skeleton';
import { api } from '../lib/api';
import { useFetch } from '../lib/useFetch';
import { formatDate } from '../lib/certificate';
import { ease } from '../lib/motion';
import type { SkillResult, TakeQuestion, TakeRes } from '../lib/learnTypes';

type Answer = { selectedIndex?: number; selectedIndexes?: number[]; text?: string };
const hint = { SINGLE: 'Choose one answer', MULTIPLE: 'Select all that apply', SHORT: 'Practical: type your answer' } as const;
const answered = (q: TakeQuestion, a?: Answer) => (q.kind === 'SINGLE' ? a?.selectedIndex !== undefined : q.kind === 'MULTIPLE' ? (a?.selectedIndexes?.length ?? 0) > 0 : !!a?.text?.trim());

export default function AssessmentRoute() { const { slug = '' } = useParams(); return <AssessmentTake key={slug} slug={slug} />; }

function AssessmentTake({ slug }: { slug: string }) {
  const { data, error, loading, reload } = useFetch<TakeRes>(`/assessments/${slug}`);
  const [phase, setPhase] = useState<'intro' | 'taking'>('intro');
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [result, setResult] = useState<SkillResult | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');

  if (loading && !data) return <main className="container-x space-y-4 pt-36"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-48 w-full" /></main>;
  if (error || !data) return <main className="container-x pt-40"><p role="alert" className="text-red-300">{error ?? 'Assessment not found.'}</p><Link to="/assessments" className="text-brand-bright">Back to assessments</Link></main>;
  const { assessment: a, questions, attempts } = data;
  const done = questions.filter((q) => answered(q, answers[q.id])).length;
  const set = (id: string, v: Answer) => setAnswers((s) => ({ ...s, [id]: v }));

  const submit = async () => {
    if (done < questions.length && !window.confirm(`You have answered ${done} of ${questions.length} questions. Submit anyway? Unanswered questions score zero.`)) return;
    setBusy(true); setErr('');
    try {
      const body = { answers: questions.map((q) => ({ questionId: q.id, ...(q.kind === 'SINGLE' ? { selectedIndex: answers[q.id]?.selectedIndex ?? null } : q.kind === 'MULTIPLE' ? { selectedIndexes: answers[q.id]?.selectedIndexes ?? [] } : { text: answers[q.id]?.text ?? '' }) })) };
      setResult(await api<SkillResult>(`/assessments/${slug}/submit`, { method: 'POST', body })); await reload();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not submit. Your answers are still here, so try again.'); } finally { setBusy(false); }
  };
  const retake = () => { setAnswers({}); setResult(null); setPhase('intro'); setErr(''); window.scrollTo({ top: 0 }); };

  // ───── results ─────
  if (result) {
    const g = result.grade, byId = new Map(g.results.map((r) => [r.questionId, r]));
    return (
      <main className="container-x max-w-4xl pb-10 pt-32">
        <Link to="/assessments" className="flex items-center gap-2 text-sm text-[var(--muted)] hover:text-white"><ArrowLeft size={14} />All assessments</Link>
        <motion.section initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease }} className={`card mt-6 grid items-center gap-8 p-8 md:grid-cols-[auto_1fr] ${g.passed ? '!border-emerald-400/40' : '!border-amber-400/40'}`} role="status">
          <ScoreRing percent={g.scorePercent} passed={g.passed} />
          <div><p className="text-sm text-[var(--muted)]">{a.title}</p><h1 className="font-display text-3xl font-bold">{g.passed ? 'You passed!' : 'Not passed yet'}</h1>
            <p className="mt-1 text-[var(--muted)]">{g.earned} of {g.total} points. Pass mark {result.passMarkPercent}%.{result.previousBest !== null && <> Your previous best was {result.previousBest}%.{result.improved ? ' New best!' : ''}</>}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3"><span className="text-sm text-[var(--muted)]">{a.skill} level</span><SkillMeter level={result.skill.level} name={result.skill.levelName} /></div>
            <p className="mt-2 text-xs text-[var(--muted)]">Saved to your profile: your level uses your best score of {result.skill.scorePercent}%.</p></div>
        </motion.section>

        <section className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="card p-6"><h2 className="font-display text-lg font-semibold">Score by topic</h2><ul className="mt-4 space-y-3">{g.topics.map((t) => <li key={t.topic}><div className="mb-1 flex justify-between text-sm"><span>{t.topic}</span><b>{t.percent}%</b></div><div className="h-2 overflow-hidden rounded bg-white/10"><motion.div className={`h-full rounded ${t.percent >= 60 ? 'bg-emerald-400' : 'bg-amber-400'}`} initial={{ width: 0 }} animate={{ width: `${t.percent}%` }} transition={{ duration: 1, ease }} /></div></li>)}</ul></div>
          <div className="card p-6"><h2 className="font-display text-lg font-semibold">What to do next</h2>
            {g.weakTopics.length > 0 ? <p className="mt-3 text-sm text-[var(--muted)]">Review these topics: <b className="text-white">{g.weakTopics.join(', ')}</b>.</p> : <p className="mt-3 text-sm text-[var(--muted)]">No weak topics. Nice work.</p>}
            {result.recommendedCourseSlug && <Link to={`/courses/${result.recommendedCourseSlug}`} className="btn btn-primary mt-5">Recommended course</Link>}
            <button className="btn btn-ghost mt-3" onClick={retake}><RotateCcw size={16} />Retake assessment</button></div>
        </section>

        <h2 className="mt-12 font-display text-2xl font-bold">Review your answers</h2>
        <ol className="mt-6 space-y-5">{questions.map((q, i) => { const r = byId.get(q.id)!; return (
          <li key={q.id} className="card p-5"><div className="flex items-start justify-between gap-3"><p className="font-semibold">{i + 1}. {q.prompt}</p>{r.correct ? <span className="flex shrink-0 items-center gap-1 text-sm text-emerald-400"><CheckCircle2 size={16} />Correct</span> : <span className="flex shrink-0 items-center gap-1 text-sm text-red-400"><XCircle size={16} />{r.earned > 0 ? `Partly correct (${r.earned}/${r.points})` : 'Incorrect'}</span>}</div>
            {q.codeSnippet && <CodeBlock code={q.codeSnippet} />}
            {q.kind === 'SHORT' ? <div className="mt-3 space-y-1 text-sm"><p>Your answer: <code className="rounded bg-white/10 px-1.5 py-0.5">{r.text || '(blank)'}</code></p>{!r.correct && <p>Accepted: <code className="rounded bg-white/10 px-1.5 py-0.5">{r.acceptedAnswers[0]}</code></p>}</div> : (
              <ul className="mt-3 space-y-1.5">{q.options.map((o, oi) => { const picked = r.selectedIndexes.includes(oi), right = r.correctIndexes.includes(oi); return <li key={oi} className={`rounded-lg border px-3 py-2 text-sm ${right ? 'border-emerald-400/60 bg-emerald-400/10' : picked ? 'border-red-400/60 bg-red-400/10' : 'border-white/10'}`}>{o}{right && <span className="ml-2 text-xs text-emerald-300">correct answer</span>}{picked && !right && <span className="ml-2 text-xs text-red-300">your choice</span>}{picked && right && <span className="ml-2 text-xs text-emerald-300">your choice</span>}</li>; })}</ul>)}
            {r.explanation && <p className="mt-3 rounded-lg bg-white/5 p-3 text-sm text-[#d5dcec]"><b>Why: </b>{r.explanation}</p>}</li>); })}</ol>
      </main>
    );
  }

  // ───── intro ─────
  if (phase === 'intro') return (
    <main className="container-x max-w-3xl pb-10 pt-36">
      <Link to="/assessments" className="flex items-center gap-2 text-sm text-[var(--muted)] hover:text-white"><ArrowLeft size={14} />All assessments</Link>
      <p className="mt-6 text-sm font-semibold uppercase tracking-wide text-brand-bright">{a.skill}</p><h1 className="mt-1 text-4xl font-bold">{a.title}</h1><p className="mt-3 text-[var(--muted)]">{a.description}</p>
      <ul className="card mt-8 space-y-2 p-6 text-sm text-[#d5dcec]"><li>{a.questionCount} questions, about {a.estimatedMinutes} minutes. Pass mark {a.passMarkPercent}%.</li><li>Question types: choose one, select all that apply (partial credit, but wrong picks cancel right ones), and practical typed answers.</li><li>Practical answers ignore capital letters and spaces.</li><li>You will see the correct answers and explanations after you submit. You can retake any time.</li></ul>
      {attempts.length > 0 && <div className="mt-6"><h2 className="font-semibold">Recent attempts</h2><ul className="mt-2 space-y-1 text-sm text-[var(--muted)]">{attempts.map((t) => <li key={t.id}>{formatDate(t.attemptedAt)}: <b className={t.passed ? 'text-emerald-400' : 'text-amber-300'}>{t.scorePercent}%</b></li>)}</ul></div>}
      <button className="btn btn-primary mt-8" onClick={() => setPhase('taking')}>Start the assessment</button>
    </main>
  );

  // ───── taking ─────
  return (
    <main className="container-x max-w-3xl pb-24 pt-32">
      <div className="sticky top-3 z-20 rounded-2xl border border-white/10 bg-navy-950/85 p-4 backdrop-blur-xl"><div className="flex items-center justify-between gap-4 text-sm"><b className="truncate">{a.title}</b><span className="shrink-0 text-[var(--muted)]">{done} of {questions.length} answered</span></div>
        <div className="mt-2 h-1.5 overflow-hidden rounded bg-white/10"><motion.div className="h-full rounded bg-gradient-to-r from-brand to-brand-purple" animate={{ width: `${(done / questions.length) * 100}%` }} transition={{ duration: 0.5, ease }} /></div></div>
      <ol className="mt-8 space-y-6">{questions.map((q, i) => { const ans = answers[q.id]; return (
        <li key={q.id} className="card p-5"><p className="text-xs font-semibold uppercase tracking-wide text-brand-bright">Question {i + 1} · {hint[q.kind]}</p><p className="mt-2 font-semibold">{q.prompt}</p>
          {q.codeSnippet && <CodeBlock code={q.codeSnippet} />}
          {q.kind === 'SHORT' ? <div className="mt-3"><label className="sr-only" htmlFor={`a-${q.id}`}>Your answer</label><input id={`a-${q.id}`} className="input font-mono" placeholder="Type your answer" autoComplete="off" spellCheck={false} maxLength={300} value={ans?.text ?? ''} onChange={(e) => set(q.id, { text: e.target.value })} /></div> : (
            <div className="mt-3 space-y-2" role={q.kind === 'SINGLE' ? 'radiogroup' : 'group'} aria-label={`Question ${i + 1} options`}>{q.options.map((o, oi) => {
              const on = q.kind === 'SINGLE' ? ans?.selectedIndex === oi : !!ans?.selectedIndexes?.includes(oi);
              return <label key={oi} className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-sm transition-colors ${on ? 'border-brand-bright bg-brand/15' : 'border-white/10 hover:border-white/30'}`}>
                <input type={q.kind === 'SINGLE' ? 'radio' : 'checkbox'} name={q.id} className="mt-1 accent-[#3478f6]" checked={on}
                  onChange={() => q.kind === 'SINGLE' ? set(q.id, { selectedIndex: oi }) : set(q.id, { selectedIndexes: on ? (ans?.selectedIndexes ?? []).filter((x) => x !== oi) : [...(ans?.selectedIndexes ?? []), oi] })} /><span>{o}</span></label>; })}</div>)}
        </li>); })}</ol>
      <div className="mt-8"><button className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? 'Marking...' : 'Submit answers'}</button>{err && <p role="alert" className="mt-3 text-sm text-red-300">{err}</p>}</div>
      <AnimatePresence />
    </main>
  );
}
