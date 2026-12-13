# SkillBridge Animation Spec (derived from the reference video)

**How this was produced:** the video (19.8 s, 576x1024, a phone-style screen recording of a "VALEN" kitchen-design site) was sampled at ~0.8 frames/second into a contact sheet. Timing and easing values below are therefore **estimates**, not measurements. They must be tuned by eye in a browser against the video.

## Observed patterns
| # | Observation | SkillBridge adaptation (planned phase) |
|---|---|---|
| 1 | Full-bleed hero where the scene **progresses as you scroll** (empty room, then cabinets, then island and stools), with a large centered headline that swaps ("Scroll to fit the kitchen", "Scribed to the wall", "One slab, folded"). | Scroll-scrubbed hero: a student workspace builds up stage by stage while headlines swap ("Learn", "Build", "Get certified"). Phase 2. |
| 2 | Pinned sections: content stays in view while imagery and text change with scroll progress. | Pinned roadmap section: stages light up as you scroll. Phases 2 and 4. |
| 3 | Frosted **glass cards** over photography ("Chosen with Intention") with small stat chips. | `.glass` cards over course imagery; stat chips. Phase 2. |
| 4 | "Selected Work" grid with large image cards that slide up and fade in as they enter. | Course and project cards with staggered reveal and image zoom on hover. Phases 2, 4, 6. |
| 5 | Timeline-style section ("Five Days on Site") with an image strip. | Roadmap timeline for learning paths. Phase 4. |
| 6 | Glass CTA panel ("Let's make something exceptional") with two buttons. | CTA panel with primary and secondary buttons. Phase 2. |
| 7 | Footer with a very large glowing wordmark rising into view. | Giant "SkillBridge" gradient wordmark footer. Phase 2. |
| 8 | Dark, moody overall palette with warm highlight glow. | Navy `#080D19` with blue/purple glow. Phase 2. |

## Motion tokens (starting values, in `frontend/src/lib/motion.ts`)
- Easing: `cubic-bezier(0.22, 1, 0.36, 1)` (long soft deceleration).
- Reveal: 32 px upward fade, ~0.6 s, stagger 0.08 s.
- Hero entrance: ~1.0-1.2 s.
- Smooth scroll: Lenis (free), disabled when reduced motion is requested.

## Rules
- Animate `transform` and `opacity` only; no layout-thrashing animations.
- Respect `prefers-reduced-motion` (CSS fallback exists; components also use `useReducedMotion`).
- The same tokens are reused across the public site, course pages, roadmaps and all three dashboards (Phases 2-9).

## Not yet verified
Nothing here has been run in a browser. Fidelity to the video is unconfirmed.

## Phase 2 implementation map (written, not yet viewed in a browser)
| Video pattern | Where |
|---|---|
| Scroll-scrubbed pinned hero, headline swapping, chips arriving, progress ring | `components/ScrollHero.tsx` (440vh pinned section, spring-smoothed scroll progress) |
| Cinematic smooth scrolling | `components/SmoothScroll.tsx` (Lenis) |
| Brand intro / loading transition | `components/Preloader.tsx` (once per session) |
| Page transitions | `components/PageTransition.tsx` (gradient curtain wipe + content lift) |
| Masked word-by-word text reveal | `SplitText` in `components/Reveal.tsx` |
| Image reveal + parallax | `components/Media.tsx` (clip-path reveal, scale settle, scroll parallax) |
| Pinned heading + progress-line timeline | `RoadmapTimeline` in `pages/Home.tsx` |
| Animated stats | `CountUp` in `components/Reveal.tsx` |
| Hide-on-scroll navbar, sliding nav underline, staggered mobile menu | `components/Navbar.tsx` |
| Giant wordmark rising in the footer | `components/Footer.tsx` |
| Card lift, glow, image zoom; button sweep and press | `components/CourseCard.tsx`, `Button.tsx`, `styles/index.css` |
| Loading skeletons | `components/Skeleton.tsx`, used in `pages/Courses.tsx` |
| Reduced motion | CSS media query, `useReducedMotion` in each component, static hero fallback |
