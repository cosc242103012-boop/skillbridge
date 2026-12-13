import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { Skeleton } from '../../components/Skeleton';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import type { QuizRes, QuizResult } from '../../lib/learnTypes';
import { useLearn } from './LearnLayout';

export default function QuizRoute() { const { quizId = '' } = useParams(); return <QuizView key={quizId} id={quizId} />; }

function QuizView({ id }: { id: string }) {
  const { slug } = useParams();
  const { reload } = useLearn();
  const { data, error, loading, reload: reloadQuiz } = useFetch<QuizRes>(`/learn/quizzes/${id}`);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (loading && !data) return <div className="space-y-4"><Skeleton className="h-8 w-1/2" /><Skeleton className="h-48 w-full" /><Skeleton className="h-48 w-full" /></div>;
  if (error || !data) return <p role="alert" className="text-red-300">{error ?? 'Quiz not found.'}</p>;
  const { quiz, attempts } = data;
  const answered = quiz.questions.filter((q) => answers[q.id] !== undefined).length;
  const byId = new Map(result?.grade.results.map((r) => [r.questionId, r]));

  const submit = async () => {
    if (answered < quiz.questions.length) { setErr(`Answer every question first (${answered} of ${quiz.questions.length} answered).`); return; }
    setBusy(true); setErr('');
    try {
      const r = await api<QuizResult>(`/learn/quizzes/${id}/submit`, { method: 'POST', body: { answers: quiz.questions.map((q) => ({ questionId: q.id, selectedIndex: answers[q.id] })) } });
      setResult(r); await reload(); await reloadQuiz();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not submit the quiz.'); } finally { setBusy(false); }
  };
  const retry = () => { setAnswers({}); setResult(null); setErr(''); window.scrollTo({ top: 0 }); };

  return (
    <div>
      <p className="text-sm text-brand-bright">{quiz.isFinalExam ? 'Final exam' : 'Stage quiz'}</p>
      <h1 className="mt-1 font-display text-3xl font-bold">{quiz.title}</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">{quiz.questions.length} questions. You need {quiz.passMarkPercent}% to pass. You can retry as many times as you like.</p>

      <AnimatePresence>{result && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className={`card mt-6 p-6 text-center ${result.grade.passed ? '!border-emerald-400/50' : '!border-amber-400/50'}`} role="status">
          <p className="font-display text-5xl font-extrabold">{result.grade.scorePercent}%</p>
          <p className="mt-2 text-lg font-semibold">{result.grade.passed ? 'Passed!' : 'Not passed yet'}</p>
          <p className="text-sm text-[var(--muted)]">{result.grade.earned} of {result.grade.total} points. {result.grade.passed ? 'Your progress has been saved.' : `Review the explanations below, then try again. Pass mark: ${result.passMarkPercent}%.`}</p>
          {result.answersHidden && <p className="mx-auto mt-3 max-w-md text-sm text-amber-200">Answers are not shown after a failed final exam, so the exam stays meaningful. Review the lessons and try again after the short waiting time.</p>}
          <div className="mt-5 flex flex-wrap justify-center gap-3"><button className="btn btn-ghost" onClick={retry}><RotateCcw size={16} />Retry quiz</button>
            <Link className="btn btn-primary" to={result.nextLessonId ? `/learn/${slug}/lesson/${result.nextLessonId}` : `/learn/${slug}`}>Continue<ArrowRight size={16} /></Link></div>
        </motion.div>)}</AnimatePresence>

      <ol className="mt-8 space-y-6">
        {quiz.questions.map((q, qi) => { const r = byId.get(q.id); return (
          <li key={q.id} className="card p-5">
            <p className="font-semibold">{qi + 1}. {q.prompt}</p>
            <div className="mt-3 space-y-2" role="radiogroup" aria-label={`Question ${qi + 1}`}>
              {q.options.map((o, oi) => {
                const picked = answers[q.id] === oi, isRight = r && oi === r.correctIndex, isWrong = r && picked && !r.correct;
                return (
                  <label key={oi} className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-sm transition-colors ${isRight ? 'border-emerald-400 bg-emerald-400/10' : isWrong ? 'border-red-400 bg-red-400/10' : picked ? 'border-brand-bright bg-brand/15' : 'border-white/10 hover:border-white/30'} ${result ? 'cursor-default' : ''}`}>
                    <input type="radio" name={q.id} className="mt-1 accent-[#3478f6]" checked={picked} disabled={!!result} onChange={() => setAnswers((a) => ({ ...a, [q.id]: oi }))} />
                    <span className="flex-1">{o}</span>{isRight && <CheckCircle2 size={18} className="text-emerald-400" aria-label="Correct answer" />}{isWrong && <XCircle size={18} className="text-red-400" aria-label="Your answer was wrong" />}
                  </label>);
              })}
            </div>
            {r?.explanation && <p className="mt-3 rounded-lg bg-white/5 p-3 text-sm text-[#d5dcec]"><b>Why: </b>{r.explanation}</p>}
          </li>); })}
      </ol>

      {!result && <div className="mt-8"><button className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? 'Checking...' : `Submit answers (${answered}/${quiz.questions.length})`}</button>{err && <p role="alert" className="mt-3 text-sm text-red-300">{err}</p>}</div>}
      {attempts.length > 0 && <section className="mt-12"><h2 className="font-display text-lg font-semibold">Your previous attempts</h2><ul className="mt-3 space-y-1 text-sm text-[var(--muted)]">{attempts.map((a) => <li key={a.id}>{new Date(a.attemptedAt).toLocaleString()}: <b className={a.passed ? 'text-emerald-400' : 'text-amber-300'}>{a.scorePercent}%</b> {a.passed ? '(passed)' : '(not passed)'}</li>)}</ul></section>}
    </div>
  );
}
