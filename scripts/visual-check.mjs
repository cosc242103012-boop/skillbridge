#!/usr/bin/env node
// Visual verification against the REAL build and the REAL CSS (Chromium via Playwright). Run: npm run visual   (the collector runs it after the browser check)
//   1. Screenshots of every public, student, employer and admin page at desktop (1440), tablet (820) and phone (390) widths,
//      saved to e2e-screenshots/visual/ with an index.html contact sheet you can open in a browser to LOOK at every page.
//   2. Objective checks of the design against the reference images: page background, gradient headline and primary button, glass blur,
//      fonts actually loaded, page-transition curtain gone, pinned hero shows the right headline at the start and end of its scroll,
//      reduced-motion fallback, horizontal overflow at every width.
// A script cannot judge taste: PASS here means "measurably consistent with the reference", and the screenshots are for your eyes.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fileEnv = {}; const envFile = path.join(root, 'backend', '.env');
if (fs.existsSync(envFile)) for (const l of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\r\n]*)"?\s*$/); if (m) fileEnv[m[1]] = m[2]; }
const E = (k, d = '') => process.env[k] ?? fileEnv[k] ?? d;
const WEB = (process.env.E2E_WEB ?? E('CLIENT_ORIGIN', 'http://localhost:5173')).replace(/\/$/, '');
const creds = { student: { email: 'student@skillbridge.local', password: E('SEED_DEMO_PASSWORD'), login: '/login' }, employer: { email: 'employer@skillbridge.local', password: E('SEED_DEMO_PASSWORD'), login: '/login' }, admin: { email: E('SEED_ADMIN_EMAIL'), password: E('SEED_ADMIN_PASSWORD'), login: '/admin/login' } };
const OUT = path.join(root, 'e2e-screenshots', 'visual');
const WIDTHS = { desktop: { width: 1440, height: 900 }, tablet: { width: 820, height: 1100 }, mobile: { width: 390, height: 844 } };
const PAGES = {
  public: ['/', '/courses', '/courses/data-analytics', '/jobs', '/internships', '/projects', '/about', '/contact', '/login', '/register', '/admin/login', '/verify', '/forgot-password'],
  student: ['/student', '/student/portfolio', '/student/applications', '/student/assistant', '/student/recommendations', '/assessments', '/certificates', '/learn/data-analytics'],
  employer: ['/employer', '/employer/candidates', '/employer/listings', '/employer/listings/new'],
  admin: ['/admin'],
};

let chromium; try { ({ chromium } = await import('playwright')); } catch { console.log('SKIP  Playwright is not installed (npm install, then npx playwright install chromium).'); process.exit(3); }
const results = []; let section = '';
const sec = (s) => { section = s; console.log(`\n== ${s}`); };
const rec = (name, ok, detail = '') => { results.push({ section, name, ok }); console.log(`  ${ok === null ? 'NOTE' : ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '\n        -> ' + detail}`); return ok; };
const settle = async (page) => { await page.waitForLoadState('domcontentloaded').catch(() => {}); await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(900); };
const slug = (r) => (r === '/' ? 'home' : r.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-'));

// ── in-page measurements (self-contained; they run inside the browser)
const parseRgb = (s) => (/rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(s) ?? []).slice(1, 4).map(Number);
const measureHome = () => {
  const px = (s) => (/rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(s) ?? []).slice(1, 4).map(Number);
  const cs = (e, p) => getComputedStyle(e)[p];
  const cta = [...document.querySelectorAll('a')].find((a) => /Start Learning Now/.test(a.innerText));
  const gt = document.querySelector('.gradient-text'); const glass = document.querySelector('.glass');
  const covering = [...document.querySelectorAll('body *')].filter((e) => {
    const r = e.getBoundingClientRect(), c = getComputedStyle(e);
    if (c.position !== 'fixed' || r.width < innerWidth * 0.95 || r.height < innerHeight * 0.95) return false;
    if (parseFloat(c.opacity) < 0.05 || c.visibility === 'hidden' || c.display === 'none') return false;
    const m = /matrix\(([^)]+)\)/.exec(c.transform); if (m) { const v = m[1].split(',').map(Number); if (Math.abs(v[0]) < 0.01 || Math.abs(v[3]) < 0.01) return false; } // scaled away to nothing
    return true;
  }).length;
  return {
    bg: px(cs(document.body, 'backgroundColor')), ctaImage: cta ? cs(cta, 'backgroundImage') : null, ctaNoWrap: cta ? cs(cta, 'whiteSpace') : null, ctaHeight: cta ? Math.round(cta.getBoundingClientRect().height) : null,
    gradClip: gt ? cs(gt, 'webkitBackgroundClip') || cs(gt, 'backgroundClip') : null, gradImage: gt ? cs(gt, 'backgroundImage') : null,
    glassBlur: glass ? cs(glass, 'backdropFilter') : null,
    sora: [...document.fonts].some((f) => /sora/i.test(f.family) && f.status === 'loaded'), inter: [...document.fonts].some((f) => /inter/i.test(f.family) && f.status === 'loaded'), bodyFont: cs(document.body, 'fontFamily').split(',')[0], h1Font: (document.querySelector('h1, p.font-display') ? cs(document.querySelector('h1, p.font-display'), 'fontFamily') : '').split(',')[0],
    covering, overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth,
  };
};
const heroText = () => { const t = document.body.innerText; return { skills: /Your Skills\./.test(t), future: /Your Future\./.test(t), our: /Our SkillBridge\./.test(t), pill: /Learn · Build · Grow/.test(t) }; };

async function login(browser, role) {
  const c = creds[role]; const ctx = await browser.newContext({ viewport: WIDTHS.desktop }); ctx.setDefaultTimeout(15000); const page = await ctx.newPage();
  try {
    if (!c.email || !c.password) throw new Error('no credentials');
    await page.goto(WEB + c.login, { waitUntil: 'domcontentloaded' }); await settle(page);
    await page.getByLabel('Email').fill(c.email); await page.getByLabel('Password').fill(c.password); await page.getByRole('button', { name: 'Log in' }).click();
    await page.waitForURL((u) => !u.pathname.includes('login'), { timeout: 20000 }); await settle(page); return { ctx, page };
  } catch (e) { rec(`${role}: sign in for the visual check`, false, String(e.message).split('\n')[0]); await ctx.close(); return null; }
}

async function main() {
  console.log(`SkillBridge visual check (real CSS)\nSite: ${WEB}\nDate: ${new Date().toISOString()}`);
  try { const r = await fetch(WEB); if (!r.ok) throw new Error(`HTTP ${r.status}`); } catch (e) { console.log(`\nFAIL  the website is not reachable at ${WEB} (${e.message}).`); process.exitCode = 1; return; }
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true }); const shots = [];

  // 1. objective design checks on the home page, per width
  sec('Design conformance on the real CSS (home page)');
  for (const [wn, vp] of Object.entries(WIDTHS)) {
    const ctx = await browser.newContext({ viewport: vp, isMobile: wn === 'mobile', hasTouch: wn === 'mobile' }); ctx.setDefaultTimeout(15000); const page = await ctx.newPage();
    await page.goto(WEB + '/', { waitUntil: 'domcontentloaded' }); await settle(page); await page.waitForTimeout(2500); // let the intro and the page-transition curtain finish
    const heroH = await page.evaluate(() => document.querySelector('div.sticky.top-0.h-screen')?.parentElement?.offsetHeight ?? 0);
    const m0 = await page.evaluate(measureHome);
    if (wn === 'desktop') {
      const [r, g, b] = m0.bg; rec(`page background is a deep royal navy (measured rgb(${r}, ${g}, ${b}); reference image ≈ rgb(2..5, 10..20, 33..55))`, b >= 30 && b <= 70 && b > r + 25 && b > g + 15 && g < 40, 'the background is not the deep blue of the reference');
      rec('the primary button is an azure-to-violet gradient (reference #12a1fb → #6945fa)', /linear-gradient/.test(m0.ctaImage ?? '') && (() => { const c = (m0.ctaImage.match(/rgb\([^)]*\)/g) ?? []).map(parseRgb); return c.length >= 2 && c[0][2] > 200 && c[0][1] > 120 && c[c.length - 1][0] > 80 && c[c.length - 1][2] > 200; })(), `got: ${m0.ctaImage}`);
      rec('the headline accent is a gradient clipped to the text', /linear-gradient/.test(m0.gradImage ?? '') && /text/.test(m0.gradClip ?? ''), `${m0.gradImage} / ${m0.gradClip}`);
      rec('glass panels use a real backdrop blur', /blur\(/.test(m0.glassBlur ?? ''), `backdrop-filter is "${m0.glassBlur}"`);
      rec(m0.inter ? 'Inter (body font) is loaded from Google Fonts' : 'Inter was not loaded from Google Fonts (offline?); the system copy or a fallback is used', m0.inter ? true : null);
      if (m0.sora) rec('Sora (heading font) is loaded', true); else rec('Sora (heading font) did NOT load here (needs internet access to Google Fonts); headings fall back to Inter. Check your connection and reload', null);
    }
    rec(`${wn}: the intro curtain is gone (nothing covers the page after loading)`, m0.covering === 0, `${m0.covering} full-screen overlay(s) remain`);
    rec(`${wn}: the primary hero button keeps its label on one line`, m0.ctaNoWrap === 'nowrap' && (m0.ctaHeight ?? 0) < 64, `white-space ${m0.ctaNoWrap}, height ${m0.ctaHeight}px`);
    rec(`${wn}: no horizontal overflow on the home page`, m0.overflow <= 0, `${m0.overflow}px wider than the screen`);
    if (heroH > 0) {
      const at = async (f) => { await page.evaluate((y) => window.scrollTo(0, y), Math.round(f * (heroH - vp.height))); await page.waitForTimeout(900); return page.evaluate(heroText); };
      const s0 = await at(0); const s1 = await at(0.95);
      rec(`${wn}: the pinned hero starts on "Your Skills." with the "Learn · Build · Grow" pill`, s0.skills && s0.pill, JSON.stringify(s0));
      rec(`${wn}: the pinned hero ends on "Our SkillBridge."`, s1.our, JSON.stringify(s1));
      await page.screenshot({ path: path.join(OUT, `hero-end-${wn}.png`) }); shots.push({ role: 'hero', name: 'hero end of scroll', wn, file: `hero-end-${wn}.png` });
    } else rec(`${wn}: pinned scroll hero found`, false, 'the pinned hero container was not found');
    await ctx.close();
  }
  { const ctx = await browser.newContext({ viewport: WIDTHS.desktop, reducedMotion: 'reduce' }); const page = await ctx.newPage(); await page.goto(WEB + '/', { waitUntil: 'domcontentloaded' }); await settle(page);
    const t = await page.evaluate(heroText); rec('reduced-motion visitors get the static hero with the headline, the pill and the live chips', t.skills && t.future && t.our && t.pill && /Online Courses/.test(await page.locator('body').innerText()), JSON.stringify(t)); await ctx.close(); }

  // 2. screenshots of every page at three widths
  const sessions = {}; for (const role of ['student', 'employer', 'admin']) sessions[role] = await login(browser, role);
  sec('Screenshots at desktop, tablet and phone widths (open e2e-screenshots/visual/index.html to look at them)');
  let overflowFails = 0;
  for (const role of Object.keys(PAGES)) {
    const sess = role === 'public' ? { ctx: await browser.newContext({ viewport: WIDTHS.desktop }) } : sessions[role]; if (!sess) continue;
    sess.ctx.setDefaultTimeout(15000); const page = sess.page ?? (await sess.ctx.newPage());
    for (const route of PAGES[role]) for (const [wn, vp] of Object.entries(WIDTHS)) {
      try {
        await page.setViewportSize(vp); await page.goto(WEB + route, { waitUntil: 'domcontentloaded' }); await settle(page); await page.waitForTimeout(1200);
        const o = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth); const crashed = await page.evaluate(() => !!document.querySelector('[data-error-boundary]'));
        const file = `${role}-${slug(route)}-${wn}.png`; await page.screenshot({ path: path.join(OUT, file), fullPage: true }); shots.push({ role, name: route, wn, file });
        if (o > 0) { overflowFails++; rec(`${role} ${route} at ${vp.width}px has horizontal overflow of ${o}px`, false, `see ${file}`); }
        if (crashed) rec(`${role} ${route} at ${vp.width}px shows the error screen`, false, `see ${file}`);
      } catch (e) { rec(`${role} ${route} at ${vp.width}px could not be captured`, false, String(e.message).split('\n')[0]); }
    }
    await sess.ctx.close();
  }
  if (!overflowFails) rec(`no page overflows horizontally at 1440, 820 or 390 px (${shots.filter((s) => s.role !== 'hero').length} page renders checked)`, true);
  // contact sheet
  const rows = ['hero', 'public', 'student', 'employer', 'admin'].map((r) => { const items = shots.filter((s) => s.role === r); if (!items.length) return ''; return `<h2>${r}</h2><div class="g">${items.map((s) => `<figure><a href="${s.file}"><img loading="lazy" src="${s.file}" alt="${s.name} ${s.wn}"></a><figcaption>${s.name} · ${s.wn}</figcaption></figure>`).join('')}</div>`; }).join('');
  fs.writeFileSync(path.join(OUT, 'index.html'), `<!doctype html><meta charset="utf-8"><title>SkillBridge visual check</title><style>body{font:14px system-ui;background:#111;color:#eee;margin:16px}.g{display:flex;flex-wrap:wrap;gap:12px}figure{margin:0;width:260px}img{width:100%;height:auto;max-height:420px;object-fit:cover;object-position:top;border:1px solid #333}figcaption{font-size:12px;opacity:.8}</style><h1>SkillBridge visual check</h1><p>Click an image for the full-page screenshot. Compare with your reference images and video.</p>${rows}`);
  await browser.close();
  const fail = results.filter((r) => r.ok === false), pass = results.filter((r) => r.ok === true), note = results.filter((r) => r.ok === null);
  console.log(`\n==== SUMMARY: ${pass.length} passed, ${fail.length} failed, ${note.length} notes ====\nScreenshots: ${path.relative(root, OUT)}\\index.html`);
  for (const f of fail) console.log(`  FAILED [${f.section}] ${f.name}`);
  console.log(fail.length ? '\nVISUAL CHECK FAILED. Send final-results.txt and the e2e-screenshots\\visual folder.' : '\nVISUAL CHECKS PASSED. Now open index.html and look: a script cannot judge taste.');
  process.exitCode = fail.length ? 1 : 0;
}
main().catch((e) => { console.log('Visual script crashed:', e); process.exitCode = 2; });
