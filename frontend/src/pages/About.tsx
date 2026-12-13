import Media from '../components/Media';
import Button from '../components/Button';
import { Reveal, SplitText } from '../components/Reveal';

const values = [
  ['Learn by doing', 'Every lesson ends with an exercise, and every path ends with a project you can show.'],
  ['Clear next steps', 'Roadmaps tell you what to study next, so you never wonder where to start.'],
  ['Proof that counts', 'Certificates have unique IDs that employers can verify online.'],
];
export default function About() {
  return (
    <main className="container-x pt-36">
      <div className="grid items-center gap-12 md:grid-cols-2">
        <div><h1 className="text-5xl font-bold"><SplitText text="We connect learning to careers." /></h1>
          <p className="mt-6 text-lg text-[var(--muted)]">SkillBridge brings structured courses, skill assessments, portfolios and job listings into one platform, so students can go from learning to hired without switching tools.</p>
          <div className="mt-8"><Button to="/courses" arrow>Explore courses</Button></div></div>
        <Media src="/images/hero-learning.jpg" alt="Student learning with holographic course panels" className="aspect-[3/2] rounded-3xl" parallax />
      </div>
      <div className="mt-24 grid gap-5 md:grid-cols-3">{values.map(([t, d], i) => <Reveal key={t} delay={i * 0.1}><div className="card h-full p-7"><h3 className="text-xl font-semibold">{t}</h3><p className="mt-3 text-[var(--muted)]">{d}</p></div></Reveal>)}</div>
    </main>
  );
}
