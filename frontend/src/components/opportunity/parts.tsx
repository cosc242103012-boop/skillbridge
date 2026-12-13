import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Bookmark, BadgeCheck, Briefcase, CalendarClock, ChevronLeft, ChevronRight, Clock, MapPin, Wallet } from 'lucide-react';
import { Badge } from '../dashboard/parts';
import { deadlineText, initials, matchTone, MODE_LABEL, pay, typeLabel, type Opp, type SkillMatch } from '../../lib/opportunities';

export const oppPath = (o: Pick<Opp, 'id' | 'type'>) => `/${o.type === 'JOB' ? 'jobs' : 'internships'}/${o.id}`;

export function CompanyMark({ name, logoUrl, size = 48 }: { name: string; logoUrl: string | null; size?: number }) {
  return logoUrl
    ? <img src={logoUrl} alt="" width={size} height={size} loading="lazy" className="shrink-0 rounded-xl bg-white/10 object-cover" style={{ width: size, height: size }} />
    : <span aria-hidden className="grid shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand to-brand-purple font-display font-bold" style={{ width: size, height: size }}>{initials(name)}</span>;
}

export const MatchBadge = ({ match }: { match: SkillMatch | null | undefined }) => (match ? <Badge tone={matchTone(match.percent)}>{match.percent}% skill match</Badge> : null);

export function Chips({ items, highlight = [] }: { items: string[]; highlight?: string[] }) {
  const on = new Set(highlight.map((s) => s.toLowerCase()));
  return <div className="flex flex-wrap gap-2">{items.map((s) => <span key={s} className={`rounded-full px-3 py-1 text-xs ${on.has(s.toLowerCase()) ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/8'}`}>{on.has(s.toLowerCase()) && <span className="sr-only">You have this skill: </span>}{s}</span>)}</div>;
}

export function Meta({ o }: { o: Opp }) {
  const p = pay(o);
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-[var(--muted)]">
      <span className="flex items-center gap-1.5"><MapPin size={14} />{o.location} · {MODE_LABEL[o.workMode]}</span>
      {o.type === 'INTERNSHIP' && o.durationWeeks && <span className="flex items-center gap-1.5"><Clock size={14} />{o.durationWeeks} weeks</span>}
      {p && <span className="flex items-center gap-1.5"><Wallet size={14} />{p}</span>}
      <span className="flex items-center gap-1.5"><CalendarClock size={14} />{o.status === 'CLOSED' ? 'Closed' : deadlineText(o.deadline)}</span>
    </div>
  );
}

export function OpportunityCard({ o, onToggleSave, canSave }: { o: Opp; canSave: boolean; onToggleSave: (o: Opp) => void }) {
  return (
    <motion.article whileHover={{ y: -6 }} transition={{ duration: 0.3 }} className="card flex h-full flex-col p-6">
      <div className="flex items-start gap-4">
        <CompanyMark name={o.company.name} logoUrl={o.company.logoUrl} />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold leading-snug"><Link to={oppPath(o)} className="after:absolute after:inset-0 hover:text-brand-bright focus-visible:outline-none">{o.title}</Link></h3>
          <p className="flex items-center gap-1.5 text-sm text-[var(--muted)]">{o.company.name}{o.company.verified ? <BadgeCheck size={15} className="text-emerald-400" aria-label="Verified employer" /> : <span className="rounded bg-amber-500/15 px-1.5 text-[10px] text-amber-300">Unverified</span>}</p>
        </div>
        {canSave && (
          <button onClick={() => onToggleSave(o)} aria-pressed={!!o.saved} aria-label={o.saved ? `Remove ${o.title} from saved` : `Save ${o.title}`} className="relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/15 hover:border-brand-bright/60">
            <Bookmark size={16} className={o.saved ? 'fill-brand-bright text-brand-bright' : ''} />
          </button>
        )}
      </div>
      <div className="mt-4"><Meta o={o} /></div>
      <p className="mt-3 line-clamp-3 flex-1 text-sm text-[var(--muted)]">{o.description}</p>
      <div className="mt-4"><Chips items={o.skills.slice(0, 5)} highlight={o.match?.matched} /></div>
      <div className="mt-4 flex flex-wrap items-center gap-2"><Badge>{typeLabel(o.type)}</Badge><Badge tone="blue">{o.category}</Badge><MatchBadge match={o.match} /></div>
    </motion.article>
  );
}

export function Pager({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return null;
  const btn = 'grid h-10 w-10 place-items-center rounded-full border border-white/15 disabled:opacity-30 enabled:hover:border-brand-bright/60';
  return (
    <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-4">
      <button className={btn} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft size={18} /></button>
      <span className="text-sm text-[var(--muted)]" aria-live="polite">Page {page} of {totalPages}</span>
      <button className={btn} disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight size={18} /></button>
    </nav>
  );
}

export function ErrorBox({ children }: { children: ReactNode }) { return <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-red-300">{children}</p>; }
export const EmptyIcon = () => <Briefcase size={28} className="mx-auto mb-3 text-[var(--muted)]" />;
