import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, BookOpen, Clock, Users } from 'lucide-react';
import Media from './Media';
import { levelLabel, type CatalogCourse } from '../lib/learnTypes';

const tints: Record<string, [string, string]> = { Development: ['#3478F6', '#7C5CFF'], Programming: ['#3478F6', '#FBBF24'], Design: ['#10B981', '#3478F6'], Marketing: ['#F59E0B', '#EF4444'], Mobile: ['#22C55E', '#06B6D4'], Data: ['#0EA5E9', '#7C5CFF'] };

export default function CatalogCard({ c }: { c: CatalogCourse }) {
  const [from, to] = tints[c.category] ?? ['#3478F6', '#7C5CFF'];
  return (
    <motion.div whileHover={{ y: -8 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="h-full">
      <Link to={`/courses/${c.slug}`} className="card group flex h-full flex-col">
        <div className="relative h-44 overflow-hidden">
          <Media src={c.coverImageUrl ?? ''} alt={`${c.title} course cover`} from={from} to={to} reveal={false} className="h-full w-full [&_.media-img]:transition-transform [&_.media-img]:duration-700 group-hover:[&_.media-img]:scale-110" />
          {c.badge && <span className="absolute left-3 top-3 rounded-lg bg-gradient-to-r from-brand to-brand-purple px-3 py-1 text-xs font-semibold">{c.badge}</span>}
          {c.enrollment && <span className="absolute right-3 top-3 rounded-lg bg-emerald-500/90 px-3 py-1 text-xs font-semibold">{c.enrollment === 'COMPLETED' ? 'Completed' : 'Enrolled'}</span>}
        </div>
        <div className="flex flex-1 flex-col p-5">
          <p className="text-xs font-medium text-brand-bright">{c.category} · {levelLabel(c.difficulty)}</p>
          <h3 className="mt-1 text-lg font-semibold">{c.title}</h3>
          <p className="mt-1 flex-1 text-sm text-[var(--muted)]">{c.summary}</p>
          <div className="mt-4 flex items-center justify-between text-sm text-[var(--muted)]">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="flex items-center gap-1"><BookOpen size={14} />{c.lessons} lessons</span>
              <span className="flex items-center gap-1"><Clock size={14} />{c.estimatedHours}h</span>
              {c.learners > 0 && <span className="flex items-center gap-1"><Users size={14} />{c.learners}</span>}
            </span>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand transition-transform duration-300 group-hover:translate-x-1"><ArrowRight size={16} /></span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
