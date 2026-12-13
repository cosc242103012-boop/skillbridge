// Shared motion tokens. Values are estimates from the reference video (see docs/ANIMATION_SPEC.md)
// and must be tuned by eye against the video in a browser.
export const ease: [number, number, number, number] = [0.22, 1, 0.36, 1]; // long, soft deceleration
export const duration = { fast: 0.25, base: 0.6, slow: 1.0, hero: 1.2 } as const;

export const fadeUp = {
  hidden: { opacity: 0, y: 32 },
  show: { opacity: 1, y: 0, transition: { duration: duration.base, ease } },
};
export const stagger = (gap = 0.08) => ({ show: { transition: { staggerChildren: gap } } });
