import { useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ease } from '../lib/motion';

interface Props { src: string; alt: string; from?: string; to?: string; className?: string; reveal?: boolean; parallax?: boolean; }

// Image with a clip-path reveal, optional scroll parallax, and a gradient fallback if the image fails to load.
export default function Media({ src, alt, from = '#3478F6', to = '#7C5CFF', className = '', reveal = true, parallax = false }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['-9%', '9%']);
  const animated = !reduce && reveal;
  return (
    <motion.div ref={ref} className={`relative overflow-hidden ${className}`}
      style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
      initial={animated ? { clipPath: 'inset(0 0 100% 0)' } : false}
      whileInView={animated ? { clipPath: 'inset(0 0 0% 0)' } : undefined}
      viewport={{ once: true, margin: '-60px' }} transition={{ duration: 1.1, ease }}>
      {!failed && (
        <motion.img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)}
          className="media-img h-full w-full object-cover" style={parallax && !reduce ? { y, scale: 1.2 } : undefined}
          initial={animated ? { scale: 1.3 } : false} whileInView={animated ? { scale: parallax ? 1.2 : 1 } : undefined}
          viewport={{ once: true, margin: '-60px' }} transition={{ duration: 1.6, ease }} />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy-950/70 via-transparent to-transparent" />
    </motion.div>
  );
}
