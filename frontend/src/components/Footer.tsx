import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import Logo from './Logo';
import { ease } from '../lib/motion';

const cols = [
  ['Learn', [['/courses', 'All courses'], ['/courses/web-development', 'Web Development'], ['/courses/python-programming', 'Python'], ['/assessments', 'Skill assessments']]],
  ['Careers', [['/jobs', 'Jobs'], ['/internships', 'Internships'], ['/projects', 'Project showcase']]],
  ['Company', [['/about', 'About'], ['/contact', 'Contact'], ['/login', 'Log in'], ['/verify', 'Verify a certificate']]],
] as const;

export default function Footer() {
  const reduce = useReducedMotion();
  return (
    <footer className="relative mt-32 overflow-hidden border-t border-white/10">
      <div className="container-x grid gap-10 py-16 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div><Logo /><p className="mt-4 max-w-xs text-sm text-[var(--muted)]">Learn skills, build projects and connect with career opportunities, all in one place.</p></div>
        {cols.map(([h, items]) => (
          <div key={h}><h3 className="text-sm font-semibold">{h}</h3>
            <ul className="mt-4 space-y-2 text-sm text-[var(--muted)]">{items.map(([to, l]) => <li key={to}><Link className="transition-colors hover:text-white" to={to}>{l}</Link></li>)}</ul></div>
        ))}
      </div>
      <motion.div aria-hidden className="select-none text-center font-display font-extrabold leading-[0.8] gradient-text"
        style={{ fontSize: 'clamp(4rem, 17vw, 16rem)', opacity: 0.9 }}
        initial={reduce ? false : { y: '55%', opacity: 0 }} whileInView={{ y: '8%', opacity: 0.9 }} viewport={{ once: true, margin: '-10%' }} transition={{ duration: 1.6, ease }}>
        SkillBridge
      </motion.div>
      <p className="container-x relative z-10 pb-6 pt-2 text-xs text-[var(--muted)]">© {new Date().getFullYear()} SkillBridge. Demo platform.</p>
    </footer>
  );
}
