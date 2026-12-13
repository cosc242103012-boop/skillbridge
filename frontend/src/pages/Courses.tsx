import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Search } from 'lucide-react';
import CatalogCard from '../components/CatalogCard';
import { CardSkeleton } from '../components/Skeleton';
import { SplitText } from '../components/Reveal';
import { useFetch } from '../lib/useFetch';
import type { CatalogCourse } from '../lib/learnTypes';

const levels = [['', 'All levels'], ['BEGINNER', 'Beginner'], ['INTERMEDIATE', 'Intermediate'], ['ADVANCED', 'Advanced']];

// Search, category, level and sort are all applied by the API (GET /api/courses).
export default function Courses() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [debounced, setDebounced] = useState(q);
  const [category, setCategory] = useState(params.get('category') ?? '');
  const [level, setLevel] = useState(params.get('level') ?? '');
  const [sort, setSort] = useState(params.get('sort') ?? 'popular');
  useEffect(() => { const t = setTimeout(() => setDebounced(q.trim()), 300); return () => clearTimeout(t); }, [q]);

  const qs = new URLSearchParams();
  if (debounced) qs.set('q', debounced); if (category) qs.set('category', category); if (level) qs.set('level', level); if (sort !== 'popular') qs.set('sort', sort);
  const query = qs.toString();
  useEffect(() => { setParams(qs, { replace: true }); /* keep the address bar shareable */ }, [query]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data, error, loading, reload } = useFetch<{ courses: CatalogCourse[]; categories: string[] }>(`/courses${query ? `?${query}` : ''}`);

  const chip = (on: boolean) => `rounded-full border px-4 py-1.5 text-sm transition-colors ${on ? 'border-brand-bright bg-brand/20 text-white' : 'border-white/15 text-[var(--muted)] hover:text-white'}`;
  return (
    <main className="container-x pt-36">
      <h1 className="text-5xl font-bold"><SplitText text="Learning paths" /></h1>
      <p className="mt-4 max-w-xl text-[var(--muted)]">Structured courses with a roadmap, lessons, exercises, quizzes and projects. Enroll to track your progress and download the guide.</p>
      <div className="mt-8 flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-md"><Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><input className="input !pl-11" placeholder="Search courses or lessons" aria-label="Search courses" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <select className="input !w-44" aria-label="Sort courses" value={sort} onChange={(e) => setSort(e.target.value)}><option value="popular">Most popular</option><option value="newest">Newest</option><option value="title">Title A to Z</option></select>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Category">{['', ...(data?.categories ?? [])].map((c) => <button key={c || 'all'} onClick={() => setCategory(c)} className={chip(category === c)}>{c || 'All categories'}</button>)}</div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Level">{levels.map(([v, l]) => <button key={v || 'all'} onClick={() => setLevel(v)} className={chip(level === v)}>{l}</button>)}</div>
      </div>
      {error && <p role="alert" className="mt-8 text-red-300">{error} <button className="underline" onClick={() => void reload()}>Try again</button></p>}
      <div className={`mt-10 grid gap-6 transition-opacity sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${loading && data ? 'opacity-60' : ''}`}>
        {!data && !error ? Array.from({ length: 8 }).map((_, i) => <CardSkeleton key={i} />) : (
          <AnimatePresence mode="popLayout">
            {data?.courses.map((c) => <motion.div key={c.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.4 }}><CatalogCard c={c} /></motion.div>)}
          </AnimatePresence>)}
      </div>
      {data && data.courses.length === 0 && <p className="mt-10 text-[var(--muted)]">No courses match your search. Clear a filter or try another word.</p>}
    </main>
  );
}
