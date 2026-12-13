import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Clock, HelpCircle, Target } from 'lucide-react';
import { Reveal, SplitText } from '../components/Reveal';
import { CardSkeleton, Skeleton } from '../components/Skeleton';
import { Badge } from '../components/dashboard/parts';
import { SkillMeter } from '../components/SkillMeter';
import { useFetch } from '../lib/useFetch';
import { formatDate } from '../lib/certificate';
import type { AssessmentList, HistoryRow } from '../lib/learnTypes';

const kindLabel = { skill: 'Skill assessment', 'stage-quiz': 'Stage quiz', 'final-exam': 'Final exam' } as const;

export default function Assessments() {
  const list = useFetch<AssessmentList>('/assessments');
  const hist = useFetch<{ items: HistoryRow[] }>('/assessments/history?limit=100');
  const [filter, setFilter] = useState<'all' | HistoryRow['kind']>('all');
  const rows = (hist.data?.items ?? []).filter((r) => filter === 'all' || r.kind === filter);
  const chip = (on: boolean) => `rounded-full border px-4 py-1.5 text-sm transition-colors ${on ? 'border-brand-bright bg-brand/20' : 'border-white/15 text-[var(--muted)] hover:text-white'}`;

  return (
    <main className="container-x pb-10 pt-36">
      <h1 className="text-5xl font-bold"><SplitText text="Skill assessments" /></h1>
      <p className="mt-4 max-w-2xl text-[var(--muted)]">Short tests with single-choice, select-all and practical questions (such as "what does this code print?"). They are marked instantly, your level for each skill is saved, and you can retake them any time. Your level always uses your best score.</p>

      {list.error && <p role="alert" className="mt-8 text-red-300">{list.error}</p>}
      {list.data && list.data.skills.length > 0 && (
        <section className="mt-10" aria-label="Your skill levels"><h2 className="font-display text-xl font-semibold">Your skill levels</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{list.data.skills.map((s) => <div key={s.skill} className="card flex items-center justify-between gap-3 p-4"><div><b>{s.skill}</b><p className="text-xs text-[var(--muted)]">Best score {s.scorePercent ?? 0}%</p></div><SkillMeter level={s.level} name={s.levelName} compact /></div>)}</div></section>)}

      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {!list.data && !list.error ? Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />) : list.data?.assessments.map((a, i) => (
          <Reveal key={a.id} delay={(i % 3) * 0.08} className="h-full">
            <motion.div whileHover={{ y: -6 }} className="card flex h-full flex-col p-6">
              <div className="flex items-start justify-between gap-2"><p className="text-xs font-semibold uppercase tracking-wide text-brand-bright">{a.skill}</p>{a.passed && <Badge tone="green">Passed</Badge>}</div>
              <h3 className="mt-2 text-xl font-semibold">{a.title}</h3>
              <p className="mt-2 flex-1 text-sm text-[var(--muted)]">{a.description}</p>
              <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--muted)]"><span className="flex items-center gap-1"><HelpCircle size={13} />{a.questionCount} questions</span><span className="flex items-center gap-1"><Clock size={13} />~{a.estimatedMinutes} min</span><span className="flex items-center gap-1"><Target size={13} />Pass at {a.passMarkPercent}%</span></p>
              {a.bestScore !== null && a.bestLevel && <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4 text-sm"><span>Best: <b>{a.bestScore}%</b> <span className="text-[var(--muted)]">({a.attempts} attempt{a.attempts === 1 ? '' : 's'})</span></span><SkillMeter level={a.bestLevel.level} compact /></div>}
              <Link to={`/assessments/${a.slug}`} className="btn btn-primary mt-5 justify-center">{a.attempts ? 'Retake' : 'Start assessment'}</Link>
            </motion.div>
          </Reveal>))}
      </div>

      <section className="mt-20" aria-label="Assessment history">
        <div className="flex flex-wrap items-end justify-between gap-3"><h2 className="font-display text-2xl font-bold">Assessment history</h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter history">{([['all', 'All'], ['skill', 'Skill assessments'], ['stage-quiz', 'Stage quizzes'], ['final-exam', 'Final exams']] as const).map(([v, l]) => <button key={v} className={chip(filter === v)} onClick={() => setFilter(v)}>{l}</button>)}</div></div>
        {hist.loading && !hist.data ? <div className="mt-6 space-y-2"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div> : rows.length === 0 ? <p className="mt-6 text-[var(--muted)]">No attempts yet. Take an assessment above, or a quiz inside a course, and your results will be saved here.</p> : (
          <div className="mt-6 overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-[var(--muted)]"><tr><th className="py-2 pr-3 font-medium">Assessment</th><th className="pr-3 font-medium">Type</th><th className="pr-3 font-medium">Score</th><th className="pr-3 font-medium">Result</th><th className="font-medium">Date</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id} className="border-t border-white/10"><td className="py-3 pr-3"><b>{r.title}</b>{r.courseTitle && <div className="text-xs text-[var(--muted)]">{r.courseTitle}</div>}</td><td className="pr-3 text-[var(--muted)]">{kindLabel[r.kind]}</td><td className="pr-3 font-semibold">{r.scorePercent}%</td><td className="pr-3"><Badge tone={r.passed ? 'green' : 'amber'}>{r.passed ? 'Passed' : 'Not passed'}</Badge></td><td className="text-[var(--muted)]">{formatDate(r.attemptedAt)}</td></tr>)}</tbody></table></div>)}
      </section>
    </main>
  );
}
