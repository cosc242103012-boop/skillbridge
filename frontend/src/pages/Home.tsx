import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ArrowRight, Bot, BriefcaseBusiness, ClipboardCheck, Map, Users, FolderKanban } from 'lucide-react';
import ScrollHero from '../components/ScrollHero';
import CourseCard from '../components/CourseCard';
import Media from '../components/Media';
import Button from '../components/Button';
import { Reveal, SplitText } from '../components/Reveal';
import PlatformStats from '../components/PlatformStats';
import { features, paths } from '../lib/data';
import { useFetch } from '../lib/useFetch';
import { safeHref } from '../lib/opportunities';

const featureIcons = [Bot, ClipboardCheck, Map, FolderKanban, BriefcaseBusiness, Users];

function StatsBar() {
  return (
    <section id="after-hero" className="container-x -mt-6 scroll-mt-24">
      <Reveal><PlatformStats /><p className="mt-3 text-center text-xs text-[var(--muted)]">Live numbers from the SkillBridge platform.</p></Reveal>
    </section>
  );
}

function PopularPaths() {
  return (
    <section className="container-x mt-28">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div><p className="text-sm font-medium text-brand-bright">Our Courses</p>
          <h2 className="mt-2 text-4xl font-bold md:text-5xl"><SplitText text="Popular Learning Paths" /></h2>
          <p className="mt-4 max-w-md text-[var(--muted)]">Choose from a wide range of courses designed to boost your skills and career.</p></div>
        <Button to="/courses" variant="ghost" arrow>View All Courses</Button>
      </div>
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {paths.slice(0, 4).map((p, i) => <Reveal key={p.slug} delay={i * 0.1} className="h-full"><CourseCard p={p} /></Reveal>)}
      </div>
    </section>
  );
}

// Pinned-heading + progress-line timeline: the line fills and each stage lights up as it passes the middle of the screen.
function RoadmapTimeline() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 65%', 'end 60%'] });
  const fill = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const stages = paths[0].stages;
  return (
    <section className="container-x mt-40 grid gap-12 md:grid-cols-[1fr_1.3fr]">
      <div className="md:sticky md:top-32 md:self-start">
        <p className="text-sm font-medium text-brand-bright">Learning roadmaps</p>
        <h2 className="mt-2 text-4xl font-bold md:text-5xl"><SplitText text="A clear path from first lesson to first job." /></h2>
        <p className="mt-5 max-w-md text-[var(--muted)]">Every path is split into stages with lessons, exercises, quizzes and projects. This preview shows the Web Development roadmap.</p>
        <div className="mt-7"><Button to="/courses/web-development" arrow>See the full path</Button></div>
      </div>
      <div ref={ref} className="relative pl-10">
        <div className="absolute bottom-0 left-[15px] top-0 w-0.5 bg-white/10" />
        <motion.div className="absolute left-[15px] top-0 w-0.5 origin-top bg-gradient-to-b from-brand-bright to-brand-purple" style={{ height: '100%', scaleY: reduce ? 1 : fill }} />
        <ol className="space-y-6">{stages.map((s, i) => <Stage key={s} title={s} n={i + 1} />)}</ol>
      </div>
    </section>
  );
}

function Stage({ title, n }: { title: string; n: number }) {
  const ref = useRef<HTMLLIElement>(null);
  const active = useInView(ref, { margin: '-42% 0px -42% 0px' });
  const seen = useInView(ref, { once: true, margin: '-10% 0px' });
  return (
    <li ref={ref} className="relative">
      <motion.span className="absolute -left-10 top-4 grid h-8 w-8 place-items-center rounded-full border text-xs font-semibold"
        animate={{ backgroundColor: seen ? '#3478F6' : '#09183E', borderColor: seen ? '#5796FF' : 'rgba(255,255,255,.2)', scale: active ? 1.25 : 1 }} transition={{ duration: 0.4 }}>{n}</motion.span>
      <motion.div className="card p-5" animate={{ opacity: active ? 1 : 0.55, x: active ? 8 : 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
        <h3 className="text-lg font-semibold">Stage {n}: {title}</h3>
      </motion.div>
    </li>
  );
}

function Features() {
  return (
    <section className="container-x mt-40">
      <h2 className="max-w-2xl text-4xl font-bold md:text-5xl"><SplitText text="Everything you need to learn, build and get hired." /></h2>
      <Reveal><div className="glass mt-12 grid overflow-hidden sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {features.map((f, i) => { const Icon = featureIcons[i]; return (
          <motion.div key={f.title} whileHover={{ backgroundColor: 'rgba(255,255,255,0.05)' }} className="relative flex items-center gap-3 border-b border-white/10 p-5 sm:[&:nth-child(odd)]:border-r lg:border-r lg:[&:nth-child(3n)]:border-r-0 xl:border-b-0 xl:[&:nth-child(3n)]:border-r">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand to-brand-purple"><Icon size={20} /></span>
            <span className="min-w-0"><b className="block text-sm">{f.to ? <Link to={f.to} className="after:absolute after:inset-0 hover:text-brand-bright focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-bright">{f.title}</Link> : f.title}</b><span className="text-xs text-[var(--muted)]">{f.text}</span></span>
          </motion.div>); })}
      </div></Reveal>
    </section>
  );
}

interface ShowItem { id: string; title: string; techStack: string[]; imageUrl: string | null; owner: { name: string; portfolioSlug: string } }
const tints: [string, string][] = [['#3478F6', '#7C5CFF'], ['#10B981', '#3478F6'], ['#F59E0B', '#EC4899'], ['#06B6D4', '#7C5CFF']];

// Real projects from published student portfolios. With none yet, an invitation is shown instead of invented work.
function Showcase() {
  const { data, loading } = useFetch<{ items: ShowItem[] }>('/showcase?pageSize=4');
  const items = data?.items ?? [];
  if (loading) return null;
  return (
    <section className="container-x mt-40">
      <div className="flex items-end justify-between gap-6"><h2 className="text-4xl font-bold md:text-5xl"><SplitText text="Selected student work" /></h2><Link to="/projects" className="hidden items-center gap-2 text-brand-bright sm:flex">All projects <ArrowRight size={16} /></Link></div>
      {items.length === 0 ? (
        <div className="mt-12 rounded-3xl border border-dashed border-white/15 px-6 py-14 text-center"><p className="mx-auto max-w-md text-[var(--muted)]">Student projects will appear here as portfolios are published. Build yours and be the first.</p><div className="mt-6"><Button to="/student/portfolio" arrow>Build your portfolio</Button></div></div>
      ) : (
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {items.map((s, i) => { const [from, to] = tints[i % tints.length]; const img = safeHref(s.imageUrl);
            return (
              <Reveal key={s.id} delay={(i % 2) * 0.12}>
                <Link to={`/portfolio/${s.owner.portfolioSlug}`} className="group block">
                  {img ? <Media src={img} alt={`Screenshot of ${s.title}`} from={from} to={to} parallax className="aspect-[16/10] rounded-3xl" />
                    : <div aria-hidden className="grid aspect-[16/10] place-items-center rounded-3xl font-display text-6xl font-bold text-white/70" style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}>{s.title.slice(0, 1).toUpperCase()}</div>}
                  <div className="mt-4 flex items-center justify-between gap-4"><div className="min-w-0"><h3 className="truncate text-xl font-semibold">{s.title}</h3><p className="text-sm text-[var(--muted)]">by {s.owner.name}</p></div><span className="shrink-0 text-sm text-[var(--muted)]">{s.techStack.slice(0, 3).join(' · ')}</span></div>
                </Link>
              </Reveal>); })}
        </div>)}
    </section>
  );
}

function CTA() {
  return (
    <section className="container-x mt-40">
      <Reveal><div className="glass relative overflow-hidden px-8 py-16 text-center md:py-24">
        <div className="aurora opacity-60" />
        <div className="relative"><h2 className="mx-auto max-w-2xl text-4xl font-bold md:text-6xl">Let's build your career.</h2>
          <p className="mx-auto mt-5 max-w-lg text-[var(--muted)]">Pick a learning path, track your progress and earn a certificate you can verify.</p>
          <div className="mt-8 flex justify-center gap-4"><Button to="/register" arrow>Create free account</Button><Button to="/courses" variant="ghost">Browse courses</Button></div></div>
      </div></Reveal>
    </section>
  );
}

export default function Home() {
  return (<><ScrollHero /><StatsBar /><PopularPaths /><RoadmapTimeline /><Features /><Showcase /><CTA /></>);
}
