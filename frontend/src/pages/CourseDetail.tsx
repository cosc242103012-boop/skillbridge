import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { BookOpen, CheckCircle2, Clock, Download, ExternalLink, FileText, Gauge, Printer, Users } from 'lucide-react';
import Media from '../components/Media';
import Button from '../components/Button';
import { Reveal, SplitText } from '../components/Reveal';
import { Skeleton } from '../components/Skeleton';
import { ProgressBar } from '../components/dashboard/parts';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { useFetch } from '../lib/useFetch';
import { levelLabel, type CourseDetailRes } from '../lib/learnTypes';

export default function CourseDetail() {
  const { slug } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const { data, error, loading } = useFetch<CourseDetailRes>(`/courses/${slug}`);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  if (loading && !data) return <main className="container-x space-y-5 pt-36"><Skeleton className="h-12 w-2/3" /><Skeleton className="h-64 w-full" /><Skeleton className="h-40 w-full" /></main>;
  if (error || !data) return <main className="container-x pt-40"><h1 className="text-4xl font-bold">Course not found</h1><p className="mt-3 text-[var(--muted)]">{error} <Link className="text-brand-bright" to="/courses">Browse all courses</Link>.</p></main>;

  const { course: c, stages, projects, resources, me, finalExam } = data;
  const enrolled = !!me?.enrolled;
  const stageStatus = new Map(me?.progress?.stages.map((s) => [s.moduleId, s]));
  const enrollNow = async () => {
    if (!user) return nav('/login', { state: { from: `/courses/${c.slug}` } });
    setBusy(true); setMsg('');
    try { await api(`/courses/${c.slug}/enroll`, { method: 'POST' }); nav(`/learn/${c.slug}`); }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Could not enroll.'); } finally { setBusy(false); }
  };
  const dl = (kind: 'guide' | 'roadmap') => `/api/courses/${c.slug}/${kind}.pdf`;
  const lessonTotal = stages.reduce((n, s) => n + s.lessons.length, 0);

  return (
    <main className="container-x pt-32">
      <div className="grid items-center gap-10 md:grid-cols-2">
        <div>
          <p className="text-sm text-brand-bright">{c.category}</p>
          <h1 className="mt-2 text-5xl font-bold"><SplitText text={c.title} /></h1>
          <p className="mt-4 text-lg text-[var(--muted)]">{c.summary}</p>
          <div className="mt-6 flex flex-wrap gap-5 text-sm text-[var(--muted)]">
            <span className="flex items-center gap-1.5"><Clock size={15} />~{c.estimatedHours} hours</span><span className="flex items-center gap-1.5"><Gauge size={15} />{levelLabel(c.difficulty)}</span>
            <span className="flex items-center gap-1.5"><BookOpen size={15} />{stages.length} stages, {lessonTotal} lessons</span>{c.learners > 0 && <span className="flex items-center gap-1.5"><Users size={15} />{c.learners} learners</span>}
          </div>
          {enrolled && me?.progress && <div className="mt-6 max-w-sm"><ProgressBar percent={me.progress.percent} label={`${me.progress.doneLessons} of ${me.progress.totalLessons} lessons complete`} /></div>}
          <div className="mt-8 flex flex-wrap gap-4">
            {enrolled ? <Button to={`/learn/${c.slug}`} arrow>{me?.status === 'COMPLETED' ? 'Review course' : me?.progress?.doneLessons ? 'Continue learning' : 'Start learning'}</Button>
              : user && user.role !== 'STUDENT' ? <p className="rounded-xl border border-white/15 px-4 py-3 text-sm text-[var(--muted)]">Only student accounts can enroll.</p>
              : <Button onClick={enrollNow} arrow>{busy ? 'Enrolling...' : user ? 'Enroll for free' : 'Log in to enroll'}</Button>}
            <Button to="/courses" variant="ghost">All courses</Button>
          </div>
          {msg && <p role="alert" className="mt-3 text-sm text-red-300">{msg}</p>}
        </div>
        <Media src={c.coverImageUrl ?? ''} alt={`${c.title} cover`} className="aspect-[4/3] rounded-3xl" parallax />
      </div>

      <section className="mt-20 grid gap-10 md:grid-cols-[1.4fr_1fr]">
        <Reveal><h2 className="text-3xl font-bold">About this course</h2>{c.overview.split(/\n{2,}/).map((p, i) => <p key={i} className="mt-4 text-[var(--muted)]">{p}</p>)}</Reveal>
        <Reveal delay={0.1}><div className="card space-y-5 p-6">
          <div><h3 className="font-semibold">What you will learn</h3><ul className="mt-3 space-y-2 text-sm text-[var(--muted)]">{c.objectives.map((o) => <li key={o} className="flex gap-2"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-400" />{o}</li>)}</ul></div>
          {c.prerequisites.length > 0 && <div><h3 className="font-semibold">Prerequisites</h3><ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[var(--muted)]">{c.prerequisites.map((o) => <li key={o}>{o}</li>)}</ul></div>}
        </div></Reveal>
      </section>

      <section className="mt-20" id="roadmap">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-3xl font-bold">Learning roadmap</h2>{c.roadmapSummary && <p className="mt-2 max-w-2xl text-[var(--muted)]">{c.roadmapSummary}</p>}</div></div>
        <ol className="mt-8 space-y-4">
          {stages.map((s, i) => { const st = stageStatus.get(s.id); return (
            <Reveal key={s.id} delay={Math.min(i, 3) * 0.05}>
              <li className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-4"><span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold ${st?.status === 'complete' ? 'bg-emerald-500' : 'bg-brand/25 text-brand-bright'}`}>{st?.status === 'complete' ? <CheckCircle2 size={18} /> : s.number}</span>
                    <div><h3 className="text-lg font-semibold">Stage {s.number}: {s.title}</h3>{s.summary && <p className="text-sm text-[var(--muted)]">{s.summary}</p>}</div></div>
                  {st && <span className="text-sm text-[var(--muted)]">{st.done}/{st.total} lessons</span>}
                </div>
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">{s.lessons.map((l) => <li key={l.id} className="rounded-lg bg-white/5 px-3 py-2 text-sm">{enrolled ? <Link className="hover:text-brand-bright" to={`/learn/${c.slug}/lesson/${l.id}`}>{l.title}</Link> : l.title}<span className="ml-2 text-xs text-[var(--muted)]">{l.estimatedMinutes} min</span></li>)}
                  {s.quiz && <li className="rounded-lg border border-brand-bright/30 px-3 py-2 text-sm">{enrolled ? <Link className="hover:text-brand-bright" to={`/learn/${c.slug}/quiz/${s.quiz.id}`}>Stage quiz</Link> : 'Stage quiz'}</li>}</ul>
              </li>
            </Reveal>); })}
        </ol>
        <div className="mt-4 flex flex-wrap gap-3 text-sm text-[var(--muted)]">{finalExam && <span className="rounded-full border border-white/15 px-4 py-1.5">Final exam (pass mark {c.passMarkPercent}%)</span>}{projects.map((p) => <span key={p.id} className="rounded-full border border-white/15 px-4 py-1.5">{p.isFinal ? 'Final project' : 'Mini project'}: {p.title}</span>)}</div>
      </section>

      <section className="mt-20 grid gap-6 md:grid-cols-2">
        <Reveal><div className="card h-full p-6"><h2 className="text-2xl font-bold">Download and print</h2><p className="mt-2 text-sm text-[var(--muted)]">Both PDFs include a table of contents, every stage, examples, exercises, projects, resources and a completion checklist. The guide also has the full lessons, practice questions and an answer key.</p>
          {user ? <div className="mt-5 flex flex-wrap gap-3">
            <a className="btn btn-primary" href={dl('roadmap')} download><Download size={16} />Roadmap PDF</a>
            <a className="btn btn-ghost" href={dl('guide')} download><FileText size={16} />Course guide PDF</a>
            <a className="btn btn-ghost" href={`${dl('roadmap')}?inline=1`} target="_blank" rel="noopener noreferrer"><Printer size={16} />Print roadmap</a></div>
            : <p className="mt-5 text-sm"><Link className="text-brand-bright underline" to="/login" state={{ from: `/courses/${c.slug}` }}>Log in</Link> to download the roadmap and course guide.</p>}</div></Reveal>
        <Reveal delay={0.1}><div className="card h-full p-6"><h2 className="text-2xl font-bold">Projects and resources</h2>
          <ul className="mt-3 space-y-3 text-sm">{projects.map((p) => <li key={p.id}><b>{p.isFinal ? 'Final project' : 'Mini project'}: {p.title}</b><p className="text-[var(--muted)]">{p.brief}</p></li>)}</ul>
          {resources.length > 0 && <ul className="mt-4 space-y-1.5 border-t border-white/10 pt-4 text-sm">{resources.map((r) => <li key={r.id}><a className="inline-flex items-center gap-1.5 text-brand-bright hover:underline" href={r.url} target="_blank" rel="noopener noreferrer">{r.title}<ExternalLink size={12} /></a></li>)}</ul>}
        </div></Reveal>
      </section>
      <motion.div className="h-24" />
    </main>
  );
}
