import { ReactNode, useEffect, useRef, useState } from 'react';
import { animate, motion, useInView, useReducedMotion } from 'motion/react';
import { ease } from '../lib/motion';

export function Reveal({ children, delay = 0, y = 40, className }: { children: ReactNode; delay?: number; y?: number; className?: string }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }} transition={{ duration: 0.9, ease, delay }}>
      {children}
    </motion.div>
  );
}

// Word-by-word masked text reveal (text rises out of an overflow-hidden line).
export function SplitText({ text, className = '', delay = 0 }: { text: string; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <span className={className} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <span key={i} aria-hidden className="mr-[0.25em] inline-block overflow-hidden pb-[0.15em] align-bottom -mb-[0.15em]">
          <motion.span className="inline-block" initial={reduce ? false : { y: '115%' }} whileInView={{ y: 0 }}
            viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.95, ease, delay: delay + i * 0.06 }}>
            {w}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

export function CountUp({ to, decimals = 0, suffix = '' }: { to: number; decimals?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-10%' });
  const reduce = useReducedMotion();
  const [v, setV] = useState(reduce ? to : 0);
  useEffect(() => {
    if (reduce) { setV(to); return; }
    if (!inView) return;
    const controls = animate(0, to, { duration: 1.8, ease, onUpdate: setV });
    return () => controls.stop();
  }, [inView, reduce, to]);
  return <span ref={ref}>{v.toFixed(decimals)}{suffix}</span>;
}
