import { Link, Navigate, useParams } from 'react-router-dom';
import { Award, CheckCircle2 } from 'lucide-react';
import { useLearn } from './LearnLayout';

// /learn/:slug: send the student to the next unfinished lesson, or show what is left once every lesson is done.
export default function Resume() {
  const { outline: o } = useLearn();
  const { slug } = useParams();
  if (o.nextLessonId) return <Navigate to={`/learn/${slug}/lesson/${o.nextLessonId}`} replace />;
  const quizzes = [...o.modules.map((m) => m.quiz), o.finalExam].filter((q): q is NonNullable<typeof q> => !!q && !q.passed);
  const projectsLeft = o.projects.filter((p) => p.isFinal && !p.submitted);
  return (
    <div className="card p-8 text-center">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-500/20">{o.status === 'COMPLETED' ? <Award size={30} className="text-emerald-300" /> : <CheckCircle2 size={30} className="text-emerald-300" />}</span>
      <h1 className="mt-4 text-3xl font-bold">{o.status === 'COMPLETED' ? 'You completed this course' : 'All lessons finished'}</h1>
      {o.status !== 'COMPLETED' && <><p className="mt-2 text-[var(--muted)]">To complete the course you still need to:</p>
        <ul className="mx-auto mt-4 max-w-md space-y-2 text-left text-sm">
          {quizzes.map((q) => <li key={q.id}><Link className="text-brand-bright hover:underline" to={`/learn/${slug}/quiz/${q.id}`}>Pass: {q.title} ({q.passMarkPercent}% needed)</Link></li>)}
          {projectsLeft.map((p) => <li key={p.id}><Link className="text-brand-bright hover:underline" to={`/learn/${slug}/projects`}>Submit the final project: {p.title}</Link></li>)}
        </ul></>}
      <div className="mt-8 flex flex-wrap justify-center gap-3"><Link className="btn btn-ghost" to={`/learn/${slug}/lesson/${o.modules[0]?.lessons[0]?.id}`}>Review lessons</Link><Link className="btn btn-primary" to={`/courses/${slug}`}>Course page</Link></div>
    </div>
  );
}
