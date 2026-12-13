import { ReactNode, useRef } from 'react';
import ErrorBoundary from '../ErrorBoundary';
import { Link } from 'react-router-dom';
import { motion, useInView } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { CountUp } from '../Reveal';
import { ease } from '../../lib/motion';

export const container = { hidden: {}, show: { transition: { staggerChildren: 0.08 } } };
export const item = { hidden: { opacity: 0, y: 28 }, show: { opacity: 1, y: 0, transition: { duration: 0.7, ease } } };

export function Panel({ id, title, action, children, className = '' }: { id?: string; title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <motion.section id={id} variants={item} className={`card scroll-mt-28 p-6 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-display text-lg font-semibold">{title}</h2>{action}</div><ErrorBoundary compact>{children}</ErrorBoundary>
    </motion.section>
  );
}

export function StatCard({ label, value, icon: Icon, suffix = '' }: { label: string; value: number; icon: LucideIcon; suffix?: string }) {
  return (
    <motion.div variants={item} whileHover={{ y: -4 }} className="card flex items-center gap-4 p-5">
      <span className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-brand to-brand-purple"><Icon size={22} /></span>
      <div><div className="font-display text-2xl font-bold"><CountUp to={value} suffix={suffix} /></div><div className="text-sm text-[var(--muted)]">{label}</div></div>
    </motion.div>
  );
}

export function ProgressBar({ percent, label }: { percent: number; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  return (
    <div ref={ref}>
      {label && <div className="mb-1.5 flex justify-between text-sm"><span>{label}</span><span className="text-[var(--muted)]">{percent}%</span></div>}
      <div className="h-2 overflow-hidden rounded bg-white/10" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <motion.div className="h-full rounded bg-gradient-to-r from-brand to-brand-purple" initial={{ width: 0 }} animate={{ width: inView ? `${percent}%` : 0 }} transition={{ duration: 1.2, ease }} />
      </div>
    </div>
  );
}

export function EmptyState({ text, to, cta }: { text: string; to?: string; cta?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/15 px-5 py-8 text-center">
      <p className="mx-auto max-w-sm text-sm text-[var(--muted)]">{text}</p>
      {to && cta && <Link to={to} className="mt-4 inline-block text-sm font-medium text-brand-bright">{cta}</Link>}
    </div>
  );
}

export const Badge = ({ children, tone = 'blue' }: { children: ReactNode; tone?: 'blue' | 'green' | 'red' | 'amber' }) => {
  const c = { blue: 'bg-brand/20 text-brand-bright', green: 'bg-emerald-500/20 text-emerald-300', red: 'bg-red-500/20 text-red-300', amber: 'bg-amber-500/20 text-amber-300' }[tone];
  return <span className={`rounded-full px-3 py-1 text-xs font-medium ${c}`}>{children}</span>;
};

export function SoonCard({ title, text, phase }: { title: string; text: string; phase: string }) {
  return <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"><div className="flex items-center justify-between gap-2"><b className="text-sm">{title}</b><Badge tone="amber">{phase}</Badge></div><p className="mt-1 text-sm text-[var(--muted)]">{text}</p></div>;
}
