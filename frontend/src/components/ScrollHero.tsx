import { MouseEvent as ReactMouseEvent, ReactNode, useRef } from 'react';
import { MotionValue, motion, useMotionTemplate, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { Award, Briefcase, PlayCircle } from 'lucide-react';
import Button from './Button';
import { usePublicStats } from '../lib/useShared';

// Scroll-scrubbed hero modelled on the reference video: a pinned scene that "builds up" as you scroll,
// with a large headline that swaps between phases, floating glass chips that arrive one by one, and a
// progress ring that draws. Timings are estimates (see docs/ANIMATION_SPEC.md).
// Phase 9: the scroll track is 280vh (was 440vh) so visitors reach the page content sooner, there is a visible "Skip intro" control,
// the three headlines are one accessible <h1>, and the chips show real numbers.

function usePhase(p: MotionValue<number>, a: number, b: number, c: number, d: number) {
  const opacity = useTransform(p, [a, b, c, d], [0, 1, 1, 0]);
  const y = useTransform(p, [a, b, c, d], [56, 0, 0, -56]);
  const blur = useTransform(p, [a, b, c, d], [12, 0, 0, 12]);
  const filter = useMotionTemplate`blur(${blur}px)`;
  return { opacity, y, filter };
}

function Phase({ p, range, children, className = '' }: { p: MotionValue<number>; range: [number, number, number, number]; children: ReactNode; className?: string }) {
  const s = usePhase(p, ...range);
  return <motion.div style={s} className={`absolute inset-x-0 top-0 ${className}`}>{children}</motion.div>;
}

function Chip({ p, at, icon, title, sub, className }: { p: MotionValue<number>; at: number; icon: ReactNode; title: string; sub: string; className: string }) {
  const opacity = useTransform(p, [at, at + 0.07], [0, 1]);
  const scale = useTransform(p, [at, at + 0.07], [0.7, 1]);
  const y = useTransform(p, [at, at + 0.07, 1], [30, 0, -30]);
  return (
    <motion.div style={{ opacity, scale, y }} className={`glass absolute hidden items-center gap-3 px-4 py-3 min-[1200px]:flex ${className}`}>
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-brand to-brand-purple">{icon}</span>
      <span><b className="block text-sm">{title}</b><span className="text-sm text-[var(--muted)]">{sub}</span></span>
    </motion.div>
  );
}

function Headline({ lead, accent }: { lead?: string; accent?: string }) {
  return <p aria-hidden="true" className="font-display text-5xl font-extrabold leading-[1.05] sm:text-6xl lg:text-7xl">{lead}{accent && <span className="gradient-text">{accent}</span>}</p>;
}

function StaticHero() {
  const { data: st } = usePublicStats();
  return (
    <section className="relative flex min-h-screen items-center overflow-hidden pt-24">
      <div className="aurora" />
      <img src="/images/hero-learning.jpg" alt="" className="absolute inset-y-0 right-0 h-full w-full object-cover opacity-50 md:w-[62%]" />
      <div className="container-x relative">
        <span className="mb-5 inline-flex rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-sm">Learn · Build · Grow</span>
        <h1 className="font-display text-5xl font-extrabold leading-[1.05] lg:text-7xl">Your Skills.<br />Your Future.<br /><span className="gradient-text">Our SkillBridge.</span></h1>
        <p className="mt-6 max-w-lg text-lg text-[var(--muted)]">Discover new skills, take online courses, get certified, and connect with amazing career opportunities.</p>
        <div className="mt-8 flex flex-wrap gap-4"><Button to="/register" arrow>Start Learning Now</Button><Button to="/courses" variant="ghost">Explore Courses</Button></div>
        {/* the same live facts the animated hero shows as floating chips, here as a static row for visitors who prefer reduced motion */}
        <ul className="mt-8 flex flex-wrap gap-3 text-sm">
          <li className="glass flex items-center gap-2 px-4 py-2"><PlayCircle size={18} aria-hidden /><span><b>Online Courses</b> · {st && st.courses > 0 ? `${st.courses} learning path${st.courses === 1 ? '' : 's'}` : 'Structured learning paths'}</span></li>
          <li className="glass flex items-center gap-2 px-4 py-2"><Briefcase size={18} aria-hidden /><span><b>Job Opportunities</b> · {st && st.openOpportunities > 0 ? `${st.openOpportunities} open now` : 'Jobs & internships'}</span></li>
          <li className="glass flex items-center gap-2 px-4 py-2"><Award size={18} aria-hidden /><span><b>Certificates</b> · Verifiable online</span></li>
        </ul>
      </div>
    </section>
  );
}

export default function ScrollHero() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const p = useSpring(scrollYProgress, { stiffness: 110, damping: 28, mass: 0.35 });

  const imgScale = useTransform(p, [0, 1], [1.25, 1]);
  const imgY = useTransform(p, [0, 1], ['0%', '-6%']);
  const imgOpacity = useTransform(p, [0, 0.25], [0.45, 1]);
  const ring = useTransform(p, [0, 0.9], [0, 1]);
  const ringRotate = useTransform(p, [0, 1], [0, 140]);
  const hint = useTransform(p, [0, 0.06], [1, 0]);
  const bar = useTransform(p, [0, 1], ['0%', '100%']);

  const { data: st } = usePublicStats();
  const skip = (e: ReactMouseEvent) => { e.preventDefault(); document.getElementById('after-hero')?.scrollIntoView({ behavior: 'auto', block: 'start' }); };
  if (reduce) return <StaticHero />;

  return (
    <div ref={ref} className="relative h-[280vh]">
      <h1 className="sr-only">Your Skills. Your Future. Our SkillBridge.</h1>
      <div className="sticky top-0 h-screen overflow-hidden">
        <div className="aurora" />
        {/* scene: image on the right, fading into the navy background */}
        <motion.div className="absolute inset-y-0 right-0 w-full md:w-[64%]" style={{ scale: imgScale, y: imgY, opacity: imgOpacity, WebkitMaskImage: 'linear-gradient(to right, transparent, #000 38%)', maskImage: 'linear-gradient(to right, transparent, #000 38%)' }}>
          <img src="/images/hero-learning.jpg" alt="Student learning online with holographic course panels" className="h-full w-full object-cover" />
        </motion.div>
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-950/60 to-transparent md:via-navy-950/30" />
        <svg className="absolute right-[6%] top-1/2 hidden h-[78vh] -translate-y-1/2 md:block" viewBox="0 0 400 400" fill="none" aria-hidden>
          <defs><linearGradient id="ringg" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#5796FF" /><stop offset="1" stopColor="#7C5CFF" /></linearGradient></defs>
          <motion.circle cx="200" cy="200" r="190" stroke="url(#ringg)" strokeWidth="2" strokeLinecap="round" style={{ pathLength: ring, rotate: ringRotate, originX: '50%', originY: '50%' }} />
        </svg>

        {/* headline phases (left, like the reference design); swap as you scroll */}
        <div className="container-x relative h-full">
          <div className="absolute left-0 top-[28%] w-full max-w-2xl md:top-[26%]">
            <div className="relative h-[16rem] sm:h-[18rem]">
              <Phase p={p} range={[-0.3, -0.2, 0.22, 0.32]}><span className="mb-5 inline-flex rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-sm">Learn · Build · Grow</span><Headline lead="Your Skills." /></Phase>
              <Phase p={p} range={[0.26, 0.36, 0.54, 0.64]}><Headline lead="Your Future." /><p className="mt-5 max-w-md text-lg text-[var(--muted)]">Follow a step-by-step roadmap from first lesson to first job.</p></Phase>
              <Phase p={p} range={[0.58, 0.68, 1.2, 1.3]}>
                <Headline accent="Our SkillBridge." />
                <p className="mt-5 max-w-md text-lg text-[var(--muted)]">Discover new skills, take online courses, get certified, and connect with amazing career opportunities.</p>
                <div className="mt-7 flex flex-wrap gap-4"><Button to="/register" arrow>Start Learning Now</Button><Button to="/courses" variant="ghost">Explore Courses</Button></div>
              </Phase>
            </div>
          </div>
          <Chip p={p} at={0.12} icon={<PlayCircle size={22} />} title="Online Courses" sub={st && st.courses > 0 ? `${st.courses} learning path${st.courses === 1 ? '' : 's'}` : 'Structured learning paths'} className="left-[42%] top-[17%]" />
          <Chip p={p} at={0.3} icon={<Briefcase size={22} />} title="Job Opportunities" sub={st && st.openOpportunities > 0 ? `${st.openOpportunities} open now` : 'Jobs & internships'} className="left-[38%] top-[46%]" />
          <Chip p={p} at={0.5} icon={<Award size={22} />} title="Certificates" sub="Verifiable online" className="right-[2%] top-[16%]" />
        </div>

        <motion.div style={{ opacity: hint }} className="absolute bottom-24 left-1/2 -translate-x-1/2 text-sm text-[var(--muted)]">Scroll to explore</motion.div>
        <div className="absolute bottom-0 left-0 h-0.5 w-full bg-white/5"><motion.div className="h-full bg-gradient-to-r from-brand to-brand-purple" style={{ width: bar }} /></div>

        <a href="#after-hero" onClick={skip} className="absolute bottom-6 right-6 z-10 rounded-full border border-white/15 bg-navy-950/60 px-4 py-2 text-xs text-[var(--muted)] backdrop-blur hover:text-white focus:text-white">Skip intro</a>
      </div>
    </div>
  );
}
