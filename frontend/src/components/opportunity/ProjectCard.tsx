import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ExternalLink, Github, Star } from 'lucide-react';
import Media from '../Media';
import { safeHref } from '../../lib/opportunities';

export interface ProjectView { id: string; title: string; description: string; techStack: string[]; imageUrl: string | null; liveUrl: string | null; repoUrl: string | null; featured: boolean; role: string | null }
const tints: [string, string][] = [['#3478F6', '#7C5CFF'], ['#10B981', '#3478F6'], ['#F59E0B', '#EF4444'], ['#0EA5E9', '#7C5CFF'], ['#22C55E', '#06B6D4']];
const tintFor = (id: string): [string, string] => tints[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % tints.length];

export default function ProjectCard({ p, owner }: { p: ProjectView; owner?: { name: string; portfolioSlug: string } }) {
  const [from, to] = tintFor(p.id); const live = safeHref(p.liveUrl); const repo = safeHref(p.repoUrl); const img = safeHref(p.imageUrl);
  return (
    <motion.article whileHover={{ y: -6 }} transition={{ duration: 0.3 }} className="card flex h-full flex-col">
      <div className="relative">
        {img ? <Media src={img} alt={`Screenshot of ${p.title}`} from={from} to={to} reveal={false} className="aspect-[16/10]" />
          : <div aria-hidden className="grid aspect-[16/10] place-items-center font-display text-5xl font-bold text-white/70" style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}>{p.title.slice(0, 1).toUpperCase()}</div>}
        {p.featured && <span className="absolute left-3 top-3 flex items-center gap-1 rounded-lg bg-gradient-to-r from-brand to-brand-purple px-3 py-1 text-xs font-semibold"><Star size={12} />Featured</span>}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-semibold">{p.title}</h3>
        {owner && <p className="text-sm text-[var(--muted)]">by <Link to={`/portfolio/${owner.portfolioSlug}`} className="text-brand-bright hover:underline">{owner.name}</Link>{p.role ? ` · ${p.role}` : ''}</p>}
        {!owner && p.role && <p className="text-sm text-[var(--muted)]">{p.role}</p>}
        <p className="mt-2 flex-1 whitespace-pre-line text-sm text-[var(--muted)]">{p.description}</p>
        {p.techStack.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{p.techStack.map((t) => <span key={t} className="rounded-full bg-white/8 px-3 py-1 text-xs">{t}</span>)}</div>}
        {(live || repo) && <div className="mt-4 flex flex-wrap gap-4 text-sm">
          {live && <a href={live} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 text-brand-bright"><ExternalLink size={14} />Live demo<span className="sr-only"> of {p.title}</span></a>}
          {repo && <a href={repo} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 text-brand-bright"><Github size={14} />Source code<span className="sr-only"> of {p.title}</span></a>}</div>}
      </div>
    </motion.article>
  );
}
