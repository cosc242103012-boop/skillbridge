import { Link, useParams } from 'react-router-dom';
import { Award, Github, Linkedin, MapPin, ShieldCheck } from 'lucide-react';
import { Reveal } from '../components/Reveal';
import { Skeleton } from '../components/Skeleton';
import { Badge } from '../components/dashboard/parts';
import ProjectCard, { type ProjectView } from '../components/opportunity/ProjectCard';
import { CompanyMark, ErrorBox } from '../components/opportunity/parts';
import { useFetch } from '../lib/useFetch';
import { safeHref } from '../lib/opportunities';
import { formatDate } from '../lib/certificate';

interface View {
  slug: string; title: string; about: string | null; isPublic: boolean; isOwner: boolean;
  owner: { fullName: string; avatarUrl: string | null; headline: string | null; location: string | null; education: string | null; githubUrl: string | null; linkedinUrl: string | null; openToWork: boolean };
  skills: { name: string; level: number; verified: boolean }[]; certificates: { certificateNo: string; courseTitle: string; issuedAt: string }[]; projects: ProjectView[];
}
const LEVELS = ['', 'Beginner', 'Basic', 'Intermediate', 'Advanced', 'Expert'];

export default function PortfolioPublic() {
  const { slug } = useParams();
  const { data: p, loading, error } = useFetch<View>(slug ? `/portfolio/public/${encodeURIComponent(slug)}` : null);
  const gh = safeHref(p?.owner.githubUrl); const li = safeHref(p?.owner.linkedinUrl);
  return (
    <main className="container-x pb-24 pt-32">
      {loading && <div className="space-y-4"><Skeleton className="h-40" /><Skeleton className="h-64" /></div>}
      {error && <ErrorBox>{error === 'Portfolio not found.' ? 'This portfolio does not exist or is not public.' : error}</ErrorBox>}
      {p && <>
        {p.isOwner && !p.isPublic && <div role="status" className="mb-6 rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-200">Only you can see this page right now. <Link to="/student/portfolio" className="underline">Publish your portfolio</Link> to share it.</div>}
        <Reveal y={24}>
          <header className="glass relative overflow-hidden p-8 md:p-10">
            <div className="aurora opacity-40" />
            <div className="relative flex flex-wrap items-center gap-6">
              <CompanyMark name={p.owner.fullName} logoUrl={safeHref(p.owner.avatarUrl) ?? null} size={88} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-3"><h1 className="text-3xl font-bold md:text-5xl">{p.owner.fullName}</h1>{p.owner.openToWork && <Badge tone="green">Open to work</Badge>}</div>
                {p.owner.headline && <p className="mt-2 text-lg text-[var(--muted)]">{p.owner.headline}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[var(--muted)]">
                  {p.owner.location && <span className="flex items-center gap-1.5"><MapPin size={14} />{p.owner.location}</span>}{p.owner.education && <span>{p.owner.education}</span>}
                  {gh && <a href={gh} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-1.5 text-brand-bright"><Github size={14} />GitHub</a>}
                  {li && <a href={li} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-1.5 text-brand-bright"><Linkedin size={14} />LinkedIn</a>}
                </div>
              </div>
            </div>
          </header>
        </Reveal>
        {p.about && <Reveal><section className="mt-10 max-w-3xl"><h2 className="font-display text-2xl font-semibold">{p.title}</h2><p className="mt-3 whitespace-pre-line leading-relaxed text-[var(--muted)]">{p.about}</p></section></Reveal>}
        {p.skills.length > 0 && <Reveal><section className="mt-10"><h2 className="font-display text-2xl font-semibold">Skills</h2>
          <ul className="mt-4 flex flex-wrap gap-3">{p.skills.map((s) => <li key={s.name} className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm"><span className="flex items-center gap-2 font-medium">{s.name}{s.verified && <ShieldCheck size={14} className="text-emerald-400" aria-label="Level confirmed by a SkillBridge assessment" />}</span><span className="text-xs text-[var(--muted)]">{LEVELS[s.level] ?? ''}</span></li>)}</ul>
          {p.skills.some((s) => s.verified) && <p className="mt-2 text-xs text-[var(--muted)]">The shield marks skills whose level was measured by a SkillBridge assessment. Other levels are self-rated.</p>}</section></Reveal>}
        <section className="mt-12"><h2 className="font-display text-2xl font-semibold">Projects</h2>
          {p.projects.length === 0 ? <p className="mt-4 text-[var(--muted)]">No projects added yet.</p>
            : <div className="mt-6 grid gap-8 md:grid-cols-2 lg:grid-cols-3">{p.projects.map((x, i) => <Reveal key={x.id} delay={(i % 3) * 0.08}><ProjectCard p={x} /></Reveal>)}</div>}</section>
        {p.certificates.length > 0 && <Reveal><section className="mt-12"><h2 className="font-display text-2xl font-semibold">Certificates</h2>
          <ul className="mt-4 grid gap-3 md:grid-cols-2">{p.certificates.map((c) => <li key={c.certificateNo} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4"><Award className="shrink-0 text-amber-300" /><div className="min-w-0 text-sm"><b className="block">{c.courseTitle}</b><span className="text-[var(--muted)]">Issued {formatDate(c.issuedAt)} · </span><Link to={`/verify/${c.certificateNo}`} className="text-brand-bright">Verify</Link></div></li>)}</ul></section></Reveal>}
      </>}
    </main>
  );
}
