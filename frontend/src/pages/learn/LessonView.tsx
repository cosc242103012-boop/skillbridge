import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, ClipboardCheck, Clock, Eye, EyeOff, Undo2 } from 'lucide-react';
import { Blocks, CodeBlock } from '../../components/learn/Blocks';
import VideoPlayer from '../../components/learn/VideoPlayer';
import { Reveal } from '../../components/Reveal';
import { Skeleton } from '../../components/Skeleton';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import type { LessonRes } from '../../lib/learnTypes';
import { useLearn } from './LearnLayout';

export default function LessonRoute() { const { lessonId = '' } = useParams(); return <LessonView key={lessonId} id={lessonId} />; }

function LessonView({ id }: { id: string }) {
  const { slug } = useParams();
  const { outline, reload } = useLearn();
  const { data, error, loading } = useFetch<LessonRes>(`/learn/lessons/${id}`);
  const [done, setDone] = useState<boolean | null>(null);
  const [hints, setHints] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (loading && !data) return <div className="space-y-4"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-4 w-1/4" /><Skeleton className="h-64 w-full" /></div>;
  if (error || !data) return <p role="alert" className="text-red-300">{error ?? 'Lesson not found.'}</p>;

  const { lesson, module, next, prev } = data;
  const completed = done ?? data.completed;
  const mod = outline.modules.find((m) => m.id === module.id);
  const isLastInModule = !!mod && mod.lessons[mod.lessons.length - 1]?.id === lesson.id;

  const toggle = async () => {
    setBusy(true); setErr('');
    try { await api(`/learn/lessons/${lesson.id}/complete`, { method: completed ? 'DELETE' : 'POST' }); setDone(!completed); await reload(); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Could not save your progress.'); } finally { setBusy(false); }
  };

  return (
    <article>
      <p className="text-sm text-brand-bright">{module.title}</p>
      <h1 className="mt-1 font-display text-3xl font-bold md:text-4xl">{lesson.title}</h1>
      <p className="mt-2 flex items-center gap-1.5 text-sm text-[var(--muted)]"><Clock size={14} />{lesson.estimatedMinutes} min{completed && <span className="ml-3 flex items-center gap-1 text-emerald-400"><CheckCircle2 size={14} />Completed</span>}</p>
      {lesson.videoUrl && <div className="mt-8"><VideoPlayer url={lesson.videoUrl} title={lesson.title} /></div>}
      <div className="mt-8"><Blocks blocks={lesson.blocks} /></div>

      {lesson.codeExamples.length > 0 && <section className="mt-10"><h2 className="font-display text-xl font-semibold">Examples</h2>{lesson.codeExamples.map((c, i) => <CodeBlock key={i} code={c.code} label={`${c.title} (${c.language})`} />)}</section>}

      {lesson.exercises.length > 0 && (
        <section className="mt-10"><h2 className="font-display text-xl font-semibold">Practice exercises</h2>
          <div className="mt-4 space-y-4">{lesson.exercises.map((e, i) => (
            <Reveal key={e.id} y={16}><div className="card p-5"><p><b>Exercise {i + 1}.</b> {e.prompt}</p>
              {e.starterCode && <CodeBlock code={e.starterCode} label="Starter code" />}
              {e.solutionNote && <><button className="mt-3 flex items-center gap-2 text-sm text-brand-bright" onClick={() => setHints((h) => ({ ...h, [e.id]: !h[e.id] }))} aria-expanded={!!hints[e.id]}>{hints[e.id] ? <EyeOff size={15} /> : <Eye size={15} />}{hints[e.id] ? 'Hide hint' : 'Show hint'}</button>
                {hints[e.id] && <p className="mt-2 rounded-lg bg-white/5 p-3 text-sm text-[#d5dcec]">{e.solutionNote}</p>}</>}
            </div></Reveal>))}</div></section>)}

      {err && <p role="alert" className="mt-6 text-sm text-red-300">{err}</p>}
      <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6">
        {prev ? <Link to={`/learn/${slug}/lesson/${prev.id}`} className="btn btn-ghost"><ArrowLeft size={16} />Previous</Link> : <span />}
        <button onClick={toggle} disabled={busy} className={`btn ${completed ? 'btn-ghost' : 'btn-primary'}`}>{completed ? <><Undo2 size={16} />Mark as not done</> : <><CheckCircle2 size={16} />{busy ? 'Saving...' : 'Mark complete'}</>}</button>
        {next ? <Link to={`/learn/${slug}/lesson/${next.id}`} className={`btn ${completed ? 'btn-primary' : 'btn-ghost'}`}>Next<ArrowRight size={16} /></Link> : <Link to={`/learn/${slug}`} className="btn btn-ghost">Finish<ArrowRight size={16} /></Link>}
      </div>
      {isLastInModule && mod?.quiz && <div className="card mt-6 flex flex-wrap items-center justify-between gap-3 p-5"><span><b>Stage complete?</b> <span className="text-[var(--muted)]">Test yourself with the {mod.quiz.questions}-question quiz.</span></span><Link className="btn btn-primary" to={`/learn/${slug}/quiz/${mod.quiz.id}`}><ClipboardCheck size={16} />Take the stage quiz</Link></div>}
    </article>
  );
}
