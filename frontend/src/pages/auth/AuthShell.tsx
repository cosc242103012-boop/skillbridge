import { ReactNode } from 'react';
import { motion } from 'motion/react';
import Logo from '../../components/Logo';
import { ease } from '../../lib/motion';

// Split auth layout: form on the left, the learning image with floating glass panel on the right (as in the design reference).
export default function AuthShell({ title, subtitle, children, aside = 'Learn · Build · Grow' }: { title: string; subtitle: string; children: ReactNode; aside?: string }) {
  return (
    <main className="relative grid min-h-screen overflow-hidden lg:grid-cols-2">
      <div className="aurora" />
      <div className="relative flex items-center justify-center px-6 py-24">
        <motion.div className="w-full max-w-md" initial={{ opacity: 0, y: 32 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease }}>
          <Logo />
          <h1 className="mt-10 text-4xl font-bold">{title}</h1>
          <p className="mt-2 text-[var(--muted)]">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </motion.div>
      </div>
      <div className="relative hidden lg:block">
        <img src="/images/hero-learning.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-950/30 to-transparent" />
        <motion.div className="glass absolute bottom-12 left-12 right-12 p-6" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, ease, delay: 0.3 }}>
          <p className="font-display text-xl font-semibold">{aside}</p>
          <p className="mt-1 text-sm text-[var(--muted)]">Structured roadmaps, certificates you can verify, and real career opportunities.</p>
        </motion.div>
      </div>
    </main>
  );
}
