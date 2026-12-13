import { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ease } from '../lib/motion';

// Route transition: content fades/lifts while a gradient curtain wipes across (down on exit, up on enter).
export default function PageTransition({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  if (reduce) return <>{children}</>;
  return (
    <>
      <motion.div initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.6, ease }}>{children}</motion.div>
      <motion.div aria-hidden className="pointer-events-none fixed inset-0 z-[90] bg-gradient-to-b from-brand to-brand-purple"
        initial={{ scaleY: 1, originY: 0 }} animate={{ scaleY: 0, originY: 0, transition: { duration: 0.8, ease, delay: 0.05 } }} exit={{ scaleY: 1, originY: 1, transition: { duration: 0.55, ease } }} />
    </>
  );
}
