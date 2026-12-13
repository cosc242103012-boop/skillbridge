# Visual design audit (final package)

Scope: compare the real SkillBridge frontend with the reference assets you supplied, find mismatches, fix them, and say honestly what was and was not verified.

## 1. Reference assets
| Asset | Available? | How it was used |
|---|---|---|
| UI reference image 1 (`..._preview__1_.webp`, 1456×819, the SkillBridge home-page mock) | **yes** | Colours **measured from its pixels**; layout, navigation, hero, stats bar, course cards and feature strip compared side by side |
| UI reference image 2 (`..._preview.webp`, 1290×860, the learning-workspace scene) | **yes** | It is the hero scene already used by the project; compared |
| Reference video (`Savetik_1793894493.mp4`, 19.8 s) | **yes, inspected frame by frame** | It is a low-quality phone recording of a browser showing a different site ("VALEN"). **Exact colours, fonts and spacing cannot be taken from it**, so it was used only for technique: scroll-scrubbed pinned hero with changing headline phases, translucent blurred glass cards with numbered steps, a parallax "Selected Work" heading, a large glass call-to-action panel, an oversized wordmark footer. Frames: `docs/evidence/visual/reference-video-frames.jpg` |

## 2. How the pages were rendered (read before trusting any result)
**These renders are APPROXIMATE, not the real build.** What was real: the project's own React components, pages, forms, routes and guards; the project's own `tailwind.config.js` and `index.css`; a genuine Tailwind **v3** engine (the browser build) compiling the project's classes; real Chromium; real fonts where installed (Inter). What was a **stand-in**: the Motion library (a small functional replacement that computes real scroll progress and interpolates the project's real ranges, so the scroll-driven hero ran, but **real timing, easing and smoothness are unverified**), React Router, Lucide icons (**icons render blank**), Recharts (**charts blank**), Lenis smooth scroll; **Sora (the heading font) is not installed here, so headings rendered in the fallback**; external photos (Unsplash) could not load; there was no Vite/PostCSS/autoprefixer build; data came from a mock backend (real course, lesson and assessment content; empty data elsewhere). A status marked **(AR)** below means "rendered and inspected in this approximate render"; it is **not** a real-build result. The real-build confirmation is `npm run visual` in your one run (section 7).

## 3. Colour measurements (reference image 1) and what changed
| Element | Reference (measured) | Project before | Project now |
|---|---|---|---|
| Page background | `#020a21` corners, `#000a20` nav, `#051437` hero area | `#080d19` (greyer, much less blue) | `#040e2b` |
| Panels / glass | ≈ `#051235` | `rgba(17,26,51,.55)` | `rgba(14,32,78,.55)` |
| Headline gradient | `#3c8dfb` → `#7a35fa` | `#3478f6` → `#7c5cff` | `#3c8dfb` → `#7a3cfa` |
| Primary button | `#12a1fb` → `#6945fa` | `#3478f6` → `#6b5cff` | `#1a96fb` → `#6a47fa` |
Navy shades `navy-950/900/800` and the card gradient were moved to the same blue family (`#040E2B`, `#09183E`, `#0E204E`). Brand blue and brand violet tokens elsewhere were left unchanged on purpose.

## 4. What was fixed because the renders showed it
1. **Palette** (table above): the project's background was visibly greyer and darker than the reference.
2. **Hero buttons wrapped their label onto two lines at phone width** ("Start Learning / Now"). `.btn` is now `white-space: nowrap`, the static hero's button row wraps as a row instead. Measured at 390, 360 and 320 px: single line, about 50 px high, no overflow.
3. **Reduced-motion hero parity**: the static fallback lacked the "Learn · Build · Grow" pill and the live-data chips that the animated hero has; both are now there.
4. Guard tests (`designTokens.test.ts`, 4 tests) fail if the CSS variable and the Tailwind colour drift apart, leave the reference blue, or if buttons can wrap again.
**Retracted:** I first reported the pill and the floating chips as missing. They exist in the animated hero; the first render showed the reduced-motion fallback because of my stand-in. Verified later by rendering the hero at five scroll positions.

## 5. Reference design requirements
| Requirement | Status | Evidence and reason |
|---|---|---|
| Dark navy and blue-to-violet identity | **PASS (AR)** | Background, gradients and panels measured against the reference; guard tests |
| Navigation structure (logo, seven links, active underline, search, bell/avatar or Log in / Sign up) | **PARTIAL** | Present and matching. The reference's small dropdown chevrons under Courses, Jobs and Internships are **not** implemented (direct links instead) |
| Hero: three-line headline with gradient last line, two CTAs, floating glass chips, ring | **PASS (AR)** | Rendered at five scroll positions; chips carry **live numbers** (16 learning paths, 8 open now), not the reference's invented ones |
| Hero composition | **PARTIAL** | By design the hero is the video's pinned scroll hero, so the stats bar and path cards come after the scroll instead of inside one first screen as in the static image |
| Stats bar | **PASS (AR)** | Live platform numbers with an honest caption; the reference's "500K+ / 4.9/5" are deliberately not reproduced |
| Popular learning-path cards (badges, level, hours, arrow) | **PARTIAL** | Rendered and sound; **star ratings omitted on purpose** (no fake statistics); card photos could not load offline |
| Six-item feature strip | **PASS (AR)** | Rendered |
| Glass cards (blur, thin light border) | **PASS (AR)** | Real `backdrop-filter: blur` measured; cards inspected on every page type |
| Buttons (gradient primary, outline secondary) | **PASS (AR)** | Rendered at three widths; label-wrap defect fixed |
| Typography | **BLOCKED** | Headings use Sora, which is not installed here (rendered in the fallback); body Inter rendered. `npm run visual` reports whether both fonts loaded on your PC |
| Icons | **BLOCKED** | The icon library was a stand-in; icons are blank in every render |
| Scroll-driven pinned hero and staged reveals (video technique) | **PARTIAL** | Executed with the project's real ranges (headline phases, chips arriving, ring drawing, progress bar, skip control); real Motion timing, easing and smoothness unverified |
| Page transitions (gradient curtain) | **PARTIAL** | Curtain observed leaving; its timing unverified |
| Reduced-motion support | **PASS (AR)** | Static hero rendered and compared |
| Glass CTA panel, oversized wordmark footer | **PASS (AR)** | Rendered on the home page |
| Dashboards share the visual language | **PASS (AR)** | Student, employer and admin inspected at three widths |
| Responsive desktop, tablet, phone | **PASS (AR)** | 84 renders (28 pages × 3 widths): **0 pages wider than their screen**; layouts inspected as listed below |

## 6. Page by page ((AR) = approximate render; "viewed" = I looked at the image, otherwise only the overflow measurement exists)
| Page | Desktop 1440 | Tablet 820 | Phone 390 | Status | Notes |
|---|---|---|---|---|---|
| Home (pinned hero + sections) | viewed | viewed | viewed | **PARTIAL** | Hero and sections sound; hero composition differs from the static mock by design; icons, photos, Sora unverified |
| Courses | viewed | viewed | viewed | **PASS (AR)** | Includes the new courses with "New" badges; photos offline |
| Course detail | viewed | – | viewed | **PASS (AR)** | Cover image offline |
| Jobs / internships list | – | – | viewed | **PASS (AR)** | Filters and cards; desktop and tablet overflow-checked only |
| Job detail | viewed | – | – | **PASS (AR)** | |
| Project showcase | viewed | – | – | **PARTIAL** | Only the empty state was rendered |
| About, Contact | viewed | – | – | **PASS (AR)** | |
| Login, Register | – | – | viewed | **PASS (AR)** | |
| Admin login, Verify certificate, Forgot password | – | – | – | **PARTIAL** | Overflow-checked only; not visually inspected |
| Student dashboard | viewed | viewed | viewed | **PASS (AR)** | Empty-data state (stat values blank because the mock had none) |
| Portfolio builder | – | – | viewed | **PASS (AR)** | |
| My applications, AI assistant, Recommendations | – | – | – | **PARTIAL** | Overflow-checked only |
| Learning outline and lesson | – | viewed | – | **PASS (AR)** | Real content: "In depth / Common mistakes / Check yourself / Practice exercises" render well |
| Assessments list and taking | viewed | viewed | viewed | **PASS (AR)** | New assessments listed; questions as cards |
| Certificates | – | viewed | – | **PARTIAL** | Only the empty state; the certificate card itself was not rendered |
| Employer dashboard | viewed | viewed | viewed | **PASS (AR)** | Empty-data state |
| Employer candidates, listings, new listing | – | – | – | **PARTIAL** | Overflow-checked only |
| Admin dashboard (ten panels) | viewed | viewed | viewed | **PARTIAL** | Layout sound; **charts blank (stand-in)**, tables empty |

## 7. What remains PARTIAL or BLOCKED, and the one run that settles it
- **BLOCKED here, measured on your PC by `npm run visual`** (the collector runs it after the browser check): the real Vite/PostCSS build of the CSS; whether Sora and Inter loaded; icons and charts; real photos; the real Motion timing and smoothness. It prints PASS/FAIL for 21+ objective checks (background colour, gradient button and headline, glass blur, curtain gone, pinned hero start and end text at three widths, reduced-motion fallback, no overflow) and writes `e2e-screenshots\visual\index.html` with 84+ full-page screenshots for you to look at. **A script cannot judge taste**, so that contact sheet is your acceptance step.
- **PARTIAL by design or scope**: hero composition vs the static mock, nav dropdown chevrons, star ratings (omitted to avoid fake data), pages not visually inspected (listed above).
- Evidence images are in `docs/evidence/visual/`.
