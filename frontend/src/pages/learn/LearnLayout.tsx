import { useState } from 'react';
import { Link, NavLink, Outlet, useOutletContext, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Award, BookOpenCheck, CheckCircle2, Circle, ClipboardCheck, Download, FolderKanban, Menu, X } from 'lucide-react';
import { ProgressBar } from '../../components/dashboard/parts';
import { Skeleton } from '../../components/Skeleton';
import { useFetch } from '../../lib/useFetch';
import type { LearnCtx, Outline } from '../../lib/learnTypes';
import { ease } from '../../lib/motion';

export const useLearn = () => useOutletContext<LearnCtx>();

function Row({ to, done, icon, children }: { to: string; done?: boolean; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <NavLink to={to} className={({ isActive }) => `flex items-start gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${isActive ? 'bg-brand/20 text-white' : 'text-[var(--muted)] hover:bg-white/5 hover:text-white'}`}>
      <span className="mt-0.5 shrink-0">{icon ?? (done ? <CheckCircle2 size={16} className="text-emerald-400" /> : <Circle size={16} />)}</span><span>{children}</span>
    </NavLink>
  );
}

function Sidebar({ o, base, close }: { o: Outline; base: string; close: () => void }) {
  return (
    <nav aria-label="Course outline" className="space-y-5 p-4" onClick={close}>
      {o.modules.map((m) => (
        <div key={m.id}>
          <p className="px-3 text-xs font-semibold uppercase tracking-wide text-brand-bright">Stage {m.number}</p>
          <p className="px-3 pb-1 text-sm font-semibold">{m.title}</p>
          {m.lessons.map((l) => <Row key={l.id} to={`${base}/lesson/${l.id}`} done={l.completed}>{l.title}</Row>)}
          {m.quiz && <Row to={`${base}/quiz/${m.quiz.id}`} done={m.quiz.passed} icon={m.quiz.passed ? <CheckCircle2 size={16} className="text-emerald-400" /> : <ClipboardCheck size={16} />}>Stage quiz{m.quiz.bestScore !== null && <span className="ml-1 text-xs">({m.quiz.bestScore}%)</span>}</Row>}
        </div>
      ))}
      <div className="border-t border-white/10 pt-4">
        {o.finalExam && <Row to={`${base}/quiz/${o.finalExam.id}`} done={o.finalExam.passed} icon={o.finalExam.passed ? <CheckCircle2 size={16} className="text-emerald-400" /> : <Award size={16} />}>Final exam</Row>}
        <Row to={`${base}/projects`} done={o.projects.length > 0 && o.projects.every((p) => p.submitted)} icon={<FolderKanban size={16} />}>Projects</Row>
      </div>
    </nav>
  );
}

// Shell for the whole learning experience: outline sidebar, progress bar, and the current lesson/quiz/projects page.
export default function LearnLayout() {
  const { slug = '' } = useParams();
  const { data, error, loading, reload } = useFetch<Outline>(`/learn/${slug}`);
  const [open, setOpen] = useState(false);
  const base = `/learn/${slug}`;

  if (loading && !data) return <div className="grid min-h-screen gap-6 p-6 lg:grid-cols-[320px_1fr]"><Skeleton className="hidden h-[80vh] lg:block" /><div className="space-y-4"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-96 w-full" /></div></div>;
  if (error || !data) return (
    <main className="container-x grid min-h-screen place-items-center text-center"><div><h1 className="text-3xl font-bold">We couldn't open this course</h1><p className="mt-3 text-[var(--muted)]">{error}</p>
      <Link className="btn btn-primary mt-6" to={`/courses/${slug}`}>Go to the course page</Link></div></main>);

  const p = data.progress;
  return (
    <div className="relative min-h-screen">
      <div className="aurora opacity-40" />
      <div className="relative grid min-h-screen lg:grid-cols-[320px_1fr]">
        <aside className="sticky top-0 hidden h-screen overflow-y-auto border-r border-white/10 bg-navy-950/60 backdrop-blur lg:block">
          <div className="border-b border-white/10 p-4"><Link to={`/courses/${slug}`} className="flex items-center gap-2 text-sm text-[var(--muted)] hover:text-white"><ArrowLeft size={14} />Course page</Link><h2 className="mt-3 font-display text-lg font-semibold">{data.course.title}</h2></div>
          <Sidebar o={data} base={base} close={() => undefined} />
        </aside>
        <div className="min-w-0">
          <header className="sticky top-0 z-30 border-b border-white/10 bg-navy-950/80 backdrop-blur-xl">
            <div className="flex items-center gap-4 px-4 py-3 lg:px-8">
              <button className="grid h-10 w-10 place-items-center rounded-full border border-white/15 lg:hidden" onClick={() => setOpen(true)} aria-label="Open course outline"><Menu size={18} /></button>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{data.course.title}</p>{p && <div className="mt-1.5 flex items-center gap-3"><div className="h-1.5 flex-1 overflow-hidden rounded bg-white/10"><motion.div className="h-full rounded bg-gradient-to-r from-brand to-brand-purple" animate={{ width: `${p.percent}%` }} transition={{ duration: 0.8, ease }} /></div><span className="text-xs text-[var(--muted)]">{p.doneLessons}/{p.totalLessons} lessons</span></div>}</div>
              <a className="hidden items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs hover:border-brand-bright sm:flex" href={`/api/courses/${slug}/roadmap.pdf`} download><Download size={13} />Roadmap</a>
              <a className="hidden items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs hover:border-brand-bright sm:flex" href={`/api/courses/${slug}/guide.pdf`} download><BookOpenCheck size={13} />Guide</a>
            </div>
            {data.status === 'COMPLETED' && <div className="bg-emerald-500/15 px-4 py-2 text-center text-sm text-emerald-300" role="status">Course complete! Your certificate will be issued here once certificates are added in Phase 5.</div>}
          </header>
          <main className="mx-auto w-full max-w-3xl px-4 py-10 lg:px-8"><Outlet context={{ outline: data, reload } satisfies LearnCtx} /></main>
        </div>
      </div>
      <AnimatePresence>
        {open && <>
          <motion.div className="fixed inset-0 z-40 bg-black/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.aside className="fixed inset-y-0 left-0 z-50 w-80 max-w-[85vw] overflow-y-auto border-r border-white/10 bg-navy-900 lg:hidden" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ duration: 0.4, ease }}>
            <div className="flex items-center justify-between border-b border-white/10 p-4"><b>{data.course.title}</b><button onClick={() => setOpen(false)} aria-label="Close outline"><X size={18} /></button></div>
            <Sidebar o={data} base={base} close={() => setOpen(false)} />
          </motion.aside>
        </>}
      </AnimatePresence>
    </div>
  );
}
