import { motion } from 'motion/react';
import { ease } from '../lib/motion';
import { LEVEL_TONES } from '../lib/certificate';

// Five-step meter for a skill level (1 Novice ... 5 Expert). Segments fill in one after another.
export function SkillMeter({ level, name, compact }: { level: number; name?: string; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2" role="img" aria-label={`Skill level ${level} of 5${name ? `, ${name}` : ''}`}>
      <span className="flex gap-1">{[1, 2, 3, 4, 5].map((i) => <motion.span key={i} className={`block rounded-full ${compact ? 'h-1.5 w-4' : 'h-2 w-6'} ${i <= level ? 'bg-gradient-to-r from-brand to-brand-purple' : 'bg-white/10'}`}
        initial={{ opacity: 0, scaleX: 0.4 }} animate={{ opacity: 1, scaleX: 1 }} transition={{ duration: 0.5, ease, delay: i * 0.07 }} />)}</span>
      {name && <b className={`text-sm ${LEVEL_TONES[Math.max(0, Math.min(4, level - 1))]}`}>{name}</b>}
    </span>
  );
}

export function ScoreRing({ percent, passed, size = 132 }: { percent: number; passed: boolean; size?: number }) {
  const r = size / 2 - 9, c = 2 * Math.PI * r;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }} role="img" aria-label={`Score ${percent} percent`}>
      <svg width={size} height={size} className="-rotate-90"><circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.1)" strokeWidth="9" fill="none" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="9" strokeLinecap="round" stroke={passed ? '#34d399' : '#fbbf24'} strokeDasharray={c}
          initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - percent / 100) }} transition={{ duration: 1.3, ease }} /></svg>
      <span className="absolute font-display text-3xl font-extrabold">{percent}%</span>
    </div>
  );
}
