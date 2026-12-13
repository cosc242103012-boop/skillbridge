import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Clock, Gauge } from 'lucide-react';
import Media from './Media';
import type { PathInfo } from '../lib/data';

export default function CourseCard({ p }: { p: PathInfo }) {
  const Icon = p.icon;
  return (
    <motion.div whileHover={{ y: -8 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="h-full">
      <Link to={`/courses/${p.slug}`} className="card group flex h-full flex-col">
        <div className="relative h-44 overflow-hidden">
          <Media src={p.image} alt={`${p.title} course`} from={p.from} to={p.to} reveal={false} className="h-full w-full [&_.media-img]:transition-transform [&_.media-img]:duration-700 group-hover:[&_.media-img]:scale-110" />
          {p.badge && <span className="absolute left-3 top-3 rounded-lg bg-gradient-to-r from-brand to-brand-purple px-3 py-1 text-xs font-semibold">{p.badge}</span>}
          <span className="absolute bottom-3 left-3 grid h-10 w-10 place-items-center rounded-xl bg-navy-950/80 backdrop-blur"><Icon size={20} className="text-brand-bright" /></span>
        </div>
        <div className="flex flex-1 flex-col p-5">
          <h3 className="text-lg font-semibold">{p.title}</h3>
          <p className="mt-1 flex-1 text-sm text-[var(--muted)]">{p.blurb}</p>
          <div className="mt-4 flex items-center justify-between text-sm text-[var(--muted)]">
            <span className="flex items-center gap-3">
              <span className="flex items-center gap-1"><Gauge size={14} />{p.level}</span>
              <span className="flex items-center gap-1"><Clock size={14} />{p.hours}h</span>
            </span>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-brand transition-transform duration-300 group-hover:translate-x-1"><ArrowRight size={16} /></span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
