import { useEffect, useState } from 'react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react';
import Logo from './Logo';
import { ease } from '../lib/motion';

const KEY = 'sb-preloaded';
const seen = () => { try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; } };

// Brand intro shown once per session: counter + progress line, then a curtain that lifts away.
export default function Preloader() {
  const reduce = useReducedMotion();
  const [show, setShow] = useState(() => !seen());
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!show) return;
    if (reduce) { setShow(false); return; }
    const c = animate(0, 100, { duration: 1.5, ease: 'easeInOut', onUpdate: (v) => setN(Math.round(v)),
      onComplete: () => { try { sessionStorage.setItem(KEY, '1'); } catch { /* ignore */ } setTimeout(() => setShow(false), 150); } });
    return () => c.stop();
  }, [show, reduce]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="fixed inset-0 z-[100] grid place-items-center bg-navy-950" exit={{ y: '-100%' }} transition={{ duration: 0.9, ease }} role="status" aria-label="Loading">
          <div className="w-64 text-center"><div className="flex justify-center"><Logo /></div>
            <div className="mt-8 h-0.5 overflow-hidden rounded bg-white/10"><div className="h-full bg-gradient-to-r from-brand to-brand-purple" style={{ width: `${n}%` }} /></div>
            <p className="mt-3 font-display text-sm tabular-nums text-[var(--muted)]">{n}%</p></div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
