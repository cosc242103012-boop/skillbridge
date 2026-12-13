#!/usr/bin/env node
// Real-browser end-to-end check (Chromium via Playwright) of the running application: public pages, student, employer and admin
// workflows, search and filters, notifications, mobile and reduced-motion layouts.
//   Needs: backend running, frontend running (npm run dev:frontend), a seeded database, and Playwright's Chromium (npx playwright install chromium).
//   Run:   npm run e2e:browser          (run-all-checks-windows.bat starts everything and runs this for you)
// Every page is checked for: JavaScript errors, failed same-origin API calls, horizontal overflow, broken images, missing content,
// unlabelled inputs. Passwords are read from backend/.env and never printed. A screenshot is saved to e2e-screenshots/ for each failure.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { inspectPage, visibleText } from './browser-checks.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fileEnv = {}; const envFile = path.join(root, 'backend', '.env');
if (fs.existsSync(envFile)) for (const l of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\r\n]*)"?\s*$/); if (m) fileEnv[m[1]] = m[2]; }
const E = (k, d = '') => process.env[k] ?? fileEnv[k] ?? d;
const WEB = (process.env.E2E_WEB ?? E('CLIENT_ORIGIN', 'http://localhost:5173')).replace(/\/$/, '');
const creds = { student: { email: 'student@skillbridge.local', password: E('SEED_DEMO_PASSWORD'), login: '/login' }, employer: { email: 'employer@skillbridge.local', password: E('SEED_DEMO_PASSWORD'), login: '/login' }, admin: { email: E('SEED_ADMIN_EMAIL'), password: E('SEED_ADMIN_PASSWORD'), login: '/admin/login' } };
const shotDir = path.join(root, 'e2e-screenshots');

let chromium;
try { ({ chromium } = await import('playwright')); }
catch { console.log('SKIP  Playwright is not installed. Run: npm install   (at the project root), then: npx playwright install chromium'); process.exit(3); }

const results = []; let section = ''; let shotN = 0;
const sec = (s) => { section = s; console.log(`\n== ${s}`); };
const rec = (name, ok, detail = '') => { results.push({ section, name, ok }); console.log(`  ${ok === null ? 'WARN' : ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '\n        -> ' + detail}`); return ok; };

// Watches one page for problems that a human would see as "something is broken".
function watch(page) {
  const w = { errors: [], apiFailures: [], warnings: [] };
  page.on('pageerror', (e) => w.errors.push(`JavaScript error: ${String(e.message).slice(0, 160)}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/i.test(m.text())) w.errors.push(`console.error: ${m.text().slice(0, 160)}`); });
  page.on('response', (r) => {
    const u = r.url(); const s = r.status();
    if (u.startsWith(WEB) || /\/api\//.test(u)) { if (s >= 400 && /\/api\//.test(u) && !(s === 401 && /\/api\/auth\/me/.test(u))) w.apiFailures.push(`${r.request().method()} ${new URL(u).pathname} -> ${s}`); }
  });
  page.on('requestfailed', (r) => { const u = r.url(); if (u.startsWith(WEB) && !/ERR_ABORTED/.test(r.failure()?.errorText ?? '')) w.errors.push(`request failed: ${new URL(u).pathname}`); });
  w.reset = () => { w.errors.length = 0; w.apiFailures.length = 0; };
  return w;
}
async function settle(page) { await page.waitForLoadState('domcontentloaded').catch(() => {}); await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(700); }
async function shot(page, label) { try { fs.mkdirSync(shotDir, { recursive: true }); const f = path.join(shotDir, `${String(++shotN).padStart(2, '0')}-${label.replace(/[^a-z0-9]+/gi, '-').slice(0, 50)}.png`); await page.screenshot({ path: f, fullPage: false }); return path.relative(root, f); } catch { return ''; } }

/** Open a route and verify it is healthy. */
async function checkRoute(page, w, route, { expect404 = false, minText = 40, label = '' } = {}) {
  const name = `${label || route}`;
  try {
    w.reset(); await page.goto(WEB + route, { waitUntil: 'domcontentloaded', timeout: 30000 }); await settle(page);
    const r = await page.evaluate(inspectPage); const problems = [];
    if (w.errors.length) problems.push(...w.errors.slice(0, 3)); if (w.apiFailures.length) problems.push(...w.apiFailures.slice(0, 3));
    if (r.overflow > 0) problems.push(`page is ${r.overflow}px wider than the screen (first offender: ${r.offender ?? 'unknown'})`);
    if (r.broken.length) problems.push(`broken image(s): ${r.broken.slice(0, 2).join(', ')}`);
    if (r.unlabelledInputs > 0) problems.push(`${r.unlabelledInputs} input(s) without a label`);
    if (r.crashed) problems.push('the page crashed and the "This page hit a problem" screen is showing');
    const is404 = /^404\b/.test(r.sample) || (await page.locator('h1', { hasText: /^404$/ }).count()) > 0;
    if (expect404 ? !is404 : is404) problems.push(expect404 ? 'expected the 404 page' : 'shows the 404 page');
    if (!expect404 && (r.textLength < minText || r.headings < 1)) problems.push(`page looks empty (${r.textLength} characters, ${r.headings} headings)`);
    if (page.url().includes('/login') && !route.includes('login') && !expect404) problems.push(`was redirected to the login page (${page.url().replace(WEB, '')})`);
    const ok = rec(name, problems.length === 0, problems.join('; ') + (problems.length ? ` [screenshot: ${await shot(page, name)}]` : ''));
    if (r.unnamedControls > 0 || r.unnamedImages > 0) rec(`${name}: accessibility notes`, null, `${r.unnamedControls} control(s) without a text or aria-label, ${r.unnamedImages} image(s) without alt`);
    return ok;
  } catch (e) { return rec(name, false, `${String(e.message).split('\n')[0]} [screenshot: ${await shot(page, name)}]`); }
}
async function step(page, name, fn) { try { await fn(); return rec(name, true); } catch (e) { return rec(name, false, `${String(e.message).split('\n')[0].slice(0, 220)} [screenshot: ${await shot(page, name)}]`); } }
const waitVisible = (page, text, timeout = 12000) => page.waitForFunction((a) => { const n = a.toLowerCase(); return [...document.querySelectorAll('body *')].some((el) => el.children.length === 0 && el.offsetParent !== null && (el.textContent || '').toLowerCase().includes(n)); }, text, { timeout });

async function login(browser, role, viewport) {
  const c = creds[role]; const ctx = await browser.newContext({ viewport }); const page = await ctx.newPage(); const w = watch(page);
  const ok = await step(page, `${role}: sign in through the login form`, async () => {
    if (!c.email || !c.password) throw new Error(`credentials for ${role} are not available (SEED_* in backend/.env)`);
    await page.goto(WEB + c.login, { waitUntil: 'domcontentloaded' }); await settle(page);
    await page.getByLabel('Email').fill(c.email); await page.getByLabel('Password').fill(c.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await page.waitForURL((u) => !u.pathname.includes('login'), { timeout: 20000 });
    await settle(page);
    const want = { student: '/student', employer: '/employer', admin: '/admin' }[role];
    if (!new URL(page.url()).pathname.startsWith(want)) throw new Error(`after login the address is ${new URL(page.url()).pathname}, expected ${want}`);
  });
  return { ctx, page, w, ok };
}

async function main() {
  console.log(`SkillBridge real-browser end-to-end check\nSite: ${WEB}\nDate: ${new Date().toISOString()}`);
  try { const r = await fetch(WEB); if (!r.ok) throw new Error(`HTTP ${r.status}`); } catch (e) { console.log(`\nFAIL  the website is not reachable at ${WEB} (${e.message}). Start it first: npm run dev:frontend (and npm run dev:backend).`); process.exitCode = 1; return; }
  const browser = await chromium.launch({ headless: true });
  { const make = browser.newContext.bind(browser); browser.newContext = async (o) => { const c = await make(o); c.setDefaultTimeout(15000); c.on('page', (pg) => pg.on('dialog', (d) => d.accept())); return c; }; } // a broken page fails in 15 s, not 30 s
  const DESKTOP = { width: 1366, height: 768 }, MOBILE = { width: 390, height: 844 };
  const publicRoutes = ['/', '/courses', '/courses/data-analytics', '/courses/machine-learning-ai', '/jobs', '/internships', '/projects', '/about', '/contact', '/login', '/admin/login', '/register', '/forgot-password', '/verify'];

  for (const [vpName, vp] of [['desktop', DESKTOP], ['mobile', MOBILE]]) {
    sec(`Public pages, ${vpName} (${vp.width}px)`);
    const ctx = await browser.newContext({ viewport: vp, isMobile: vpName === 'mobile', hasTouch: vpName === 'mobile' }); const page = await ctx.newPage(); const w = watch(page);
    for (const r of publicRoutes) await checkRoute(page, w, r, { label: `${r} (${vpName})` });
    await checkRoute(page, w, '/this-page-does-not-exist', { expect404: true, label: `unknown address shows the 404 page (${vpName})` });
    await step(page, `a job and an internship open from their lists (${vpName})`, async () => {
      for (const kind of ['jobs', 'internships']) { await page.goto(`${WEB}/${kind}`, { waitUntil: 'domcontentloaded' }); await settle(page); const link = page.locator(`a[href^="/${kind}/"]`).first(); if (!(await link.count())) throw new Error(`no ${kind} listing link found (is the demo data seeded?)`); await link.click(); await page.waitForURL(new RegExp(`/${kind}/[^/]+$`)); await settle(page); const r = await page.evaluate(inspectPage); if (r.textLength < 80) throw new Error(`${kind} detail looks empty`); }
    });
    await ctx.close();
  }

  sec('Contact form (public)');
  { const ctx = await browser.newContext({ viewport: DESKTOP }); const page = await ctx.newPage(); watch(page);
    await page.goto(WEB + '/contact', { waitUntil: 'domcontentloaded' }); await settle(page);
    await step(page, 'an empty contact form is refused with messages (nothing is sent)', async () => { await page.getByRole('button', { name: 'Send message' }).click(); await page.waitForTimeout(800); const t = await page.locator('main').innerText(); if (!/please|enter|required|at least/i.test(t)) throw new Error('no validation message appeared'); if (await page.locator('[role=status]').count()) throw new Error('the form claimed success with no content'); });
    await step(page, 'a valid contact message is sent and confirmed', async () => { await page.getByLabel('Name').fill('Test Visitor'); await page.getByLabel('Email').fill('visitor@example.com'); await page.getByLabel('Subject').fill('A question about courses'); await page.getByLabel('Message').fill('Hello, I would like to know whether the Data Analytics course has a certificate. Thank you.'); await page.getByRole('button', { name: 'Send message' }).click(); await page.locator('[role=status]').first().waitFor({ timeout: 8000 }); });
    await ctx.close(); }

  sec('Registration (public)');
  { const ctx = await browser.newContext({ viewport: DESKTOP }); const page = await ctx.newPage(); watch(page);
    await page.goto(WEB + '/register', { waitUntil: 'domcontentloaded' }); await settle(page);
    await step(page, 'registration refuses a weak password and an empty name, and does not leave the page', async () => { await page.getByLabel('Email').fill('new.student@example.com'); await page.getByLabel('Password').fill('short'); await page.getByRole('button', { name: 'Create account' }).click(); await page.waitForTimeout(800); if (!new URL(page.url()).pathname.startsWith('/register')) throw new Error('the form submitted with a weak password'); const t = await page.locator('main').innerText(); if (!/at least 10|letter|number|enter your name|full name/i.test(t)) throw new Error('no explanation was shown for the invalid fields'); });
    await step(page, 'the "I\'m hiring" option asks for a company name and the student option removes it', async () => { await page.getByRole('button', { name: "I'm hiring", exact: true }).click(); await page.getByLabel('Company name').waitFor({ timeout: 5000 }); await page.getByRole('button', { name: "I'm a student", exact: true }).click(); if (await page.getByLabel('Company name').count()) throw new Error('the company field stayed visible for a student'); });
    await step(page, 'a valid student registration creates the account and opens the student dashboard', async () => { await page.getByLabel('Full name').fill('New Test Student'); await page.getByLabel('Email').fill(`new.student.${Date.now()}@example.com`); await page.getByLabel('Password').fill('A-good-password-2026'); await page.getByRole('button', { name: 'Create account' }).click(); await page.waitForURL((u) => u.pathname.startsWith('/student'), { timeout: 15000 }); });
    await ctx.close(); }

  sec('Search, filters, navigation and motion');
  { const ctx = await browser.newContext({ viewport: DESKTOP }); const page = await ctx.newPage(); watch(page);
    await page.goto(WEB + '/courses', { waitUntil: 'domcontentloaded' }); await settle(page);
    await step(page, 'course search finds a course by its title', async () => { await page.getByPlaceholder('Search courses or lessons').fill('cyber'); await waitVisible(page, 'Cybersecurity Fundamentals'); });
    await step(page, 'course search with no match shows an empty state, not a blank page', async () => { await page.getByPlaceholder('Search courses or lessons').fill('zzzzqqqq'); await page.waitForTimeout(900); const r = await page.evaluate(inspectPage); if (r.textLength < 40) throw new Error('blank page'); const noCourse = await page.locator('main a[href^="/courses/"]').count(); if (noCourse > 0) throw new Error(`still shows ${noCourse} course link(s) in the results for a nonsense search`); await waitVisible(page, 'No courses match your search'); });
    await step(page, 'category filter shows the AI course', async () => { await page.getByPlaceholder('Search courses or lessons').fill(''); await page.getByRole('group', { name: 'Category' }).getByRole('button', { name: 'AI', exact: true }).click(); await waitVisible(page, 'Artificial Intelligence and Machine Learning'); });
    await step(page, 'navbar search sends you to the course list', async () => { await page.goto(WEB + '/about', { waitUntil: 'domcontentloaded' }); await settle(page); const box = page.getByLabel('Search courses').first(); await box.fill('python'); await box.press('Enter'); await page.waitForURL(/\/courses\?q=python/); });
    await ctx.close(); }
  { const ctx = await browser.newContext({ viewport: MOBILE, isMobile: true, hasTouch: true }); const page = await ctx.newPage(); watch(page);
    await page.goto(WEB + '/', { waitUntil: 'domcontentloaded' }); await settle(page);
    await step(page, 'mobile menu opens and shows the main links', async () => { await page.getByRole('button', { name: 'Open menu' }).click(); await waitVisible(page, 'Courses'); await page.getByRole('button', { name: 'Close menu' }).click(); });
    await ctx.close(); }
  { const ctx = await browser.newContext({ viewport: DESKTOP, reducedMotion: 'reduce' }); const page = await ctx.newPage(); const w = watch(page);
    await checkRoute(page, w, '/', { label: 'home page with "reduce motion" turned on' }); await ctx.close(); }

  // ───────── student
  sec('Student');
  { const s = await login(browser, 'student', DESKTOP);
    if (s.ok) {
      for (const r of ['/student', '/student/portfolio', '/student/applications', '/student/assistant', '/student/recommendations', '/assessments', '/certificates']) await checkRoute(s.page, s.w, r, { label: `student ${r}` });
      await step(s.page, 'student can enrol in a course and open its first lesson', async () => {
        await s.page.goto(WEB + '/courses/data-analytics', { waitUntil: 'domcontentloaded' }); await settle(s.page);
        await s.page.getByRole('button', { name: 'Enroll for free' }).or(s.page.getByRole('link', { name: /start learning|continue learning|review course/i })).first().click();
        await s.page.waitForURL(/\/learn\/data-analytics/, { timeout: 15000 }); await settle(s.page);
        const lesson = s.page.locator('a[href*="/lesson/"]').first(); await lesson.waitFor({ timeout: 10000 }); await lesson.click(); await s.page.waitForURL(/\/lesson\//); await settle(s.page);
        const r = await s.page.evaluate(inspectPage); if (r.textLength < 200) throw new Error('lesson text did not load');
      });
      await step(s.page, 'marking a lesson complete is saved (survives a reload) and can be undone', async () => {
        const btn = () => s.page.getByRole('button', { name: /mark complete|mark as not done/i }).first(); const label = async () => (await btn().innerText()).trim();
        const changed = (from) => s.page.waitForFunction((b) => { const el = [...document.querySelectorAll('button')].find((x) => /mark complete|mark as not done/i.test(x.innerText)); return !!el && el.innerText.trim() !== b; }, from, { timeout: 10000 });
        const original = await label(); await btn().click(); await changed(original);
        const toggled = await label(); await s.page.reload({ waitUntil: 'domcontentloaded' }); await settle(s.page);
        if ((await label()) !== toggled) throw new Error('the change was not saved: after a reload the lesson went back to its old state');
        await btn().click(); await changed(toggled); // put the lesson back exactly as it was
      });
      await step(s.page, 'a skill assessment can be taken, submitted and graded', async () => {
        await s.page.goto(WEB + '/assessments/data-analytics-fundamentals', { waitUntil: 'domcontentloaded' }); await settle(s.page);
        await s.page.getByRole('button', { name: 'Start the assessment' }).click();
        const items = s.page.locator('main ol > li'); const n = await items.count(); if (n < 5) throw new Error(`only ${n} questions were shown`);
        for (let i = 0; i < n; i++) { const li = items.nth(i); if (await li.locator('input[type=radio]').count()) await li.locator('input[type=radio]').first().check(); else if (await li.locator('input[type=checkbox]').count()) await li.locator('input[type=checkbox]').first().check(); else await li.locator('input').first().fill('5'); }
        await s.page.getByRole('button', { name: 'Submit answers' }).click();
        await s.page.getByRole('button', { name: 'Retake assessment' }).waitFor({ timeout: 10000 });
        const t = await s.page.locator('main').innerText(); if (!/\d+\s?%/.test(t)) throw new Error('no percentage score is shown after submitting');
      });
      for (const kind of ['jobs', 'internships']) {
        const name = `student can apply to ${kind === 'jobs' ? 'a job' : 'an internship'} and sees the confirmation`; let applied = false; let tried = 0;
        try {
          await s.page.goto(`${WEB}/${kind}`, { waitUntil: 'domcontentloaded' }); await settle(s.page);
          const count = Math.min(await s.page.locator(`a[href^="/${kind}/"]`).count(), 12); if (count === 0) throw new Error(`no ${kind} listings are shown (is the demo data seeded?)`);
          for (let i = 0; i < count && !applied; i++) {   // a student cannot apply twice, so earlier runs use up listings: take the first one that still has the form
            await s.page.goto(`${WEB}/${kind}`, { waitUntil: 'domcontentloaded' }); await settle(s.page);
            await s.page.locator(`a[href^="/${kind}/"]`).nth(i).click(); await s.page.waitForURL(new RegExp(`/${kind}/[^/]+$`)); await settle(s.page); tried++;
            const note = s.page.getByLabel('Note to the employer (optional)'); if (!(await note.count())) continue;
            await note.fill('I am interested in this role and have completed a related course.'); await s.page.getByRole('button', { name: 'Apply now' }).click();
            // On success the form is replaced by the application's status ("Track this application"); on failure a red message is shown.
            const sent = s.page.getByRole('link', { name: /track this application/i }); const refused = s.page.locator('[role=status].text-red-300');
            await Promise.race([sent.waitFor({ timeout: 8000 }), refused.waitFor({ timeout: 8000 }).then(async () => { throw new Error(`the application was refused: ${await refused.first().innerText()}`); })]);
            applied = true;
          }
          if (applied) { await s.page.goto(WEB + '/student/applications', { waitUntil: 'domcontentloaded' }); await settle(s.page); if (!/./.test(await s.page.locator('main').innerText())) throw new Error('the applications page is empty'); rec(name, true); }
          else rec(`${name} (every one of the ${tried} listings tried already has an application from this student, so nothing could be tested)`, null);
        } catch (e) { rec(name, false, `${String(e.message).split('\n')[0].slice(0, 220)} [screenshot: ${await shot(s.page, name)}]`); }
      }
      await step(s.page, 'saving a listing toggles and is remembered', async () => {
        await s.page.goto(`${WEB}/jobs`, { waitUntil: 'domcontentloaded' }); await settle(s.page); await s.page.locator('a[href^="/jobs/"]').nth(2).click(); await s.page.waitForURL(/\/jobs\/[^/]+$/); await settle(s.page);
        const btn = s.page.locator('button[aria-pressed]').first(); const before = await btn.getAttribute('aria-pressed'); await btn.click(); await s.page.waitForFunction((b) => document.querySelector('button[aria-pressed]')?.getAttribute('aria-pressed') !== b, before, { timeout: 6000 });
        await s.page.reload({ waitUntil: 'domcontentloaded' }); await settle(s.page); if ((await s.page.locator('button[aria-pressed]').first().getAttribute('aria-pressed')) === before) throw new Error('the saved state was lost after a reload');
        await s.page.locator('button[aria-pressed]').first().click(); await s.page.waitForFunction((b) => document.querySelector('button[aria-pressed]')?.getAttribute('aria-pressed') === b, before, { timeout: 6000 }); // put the listing back as it was
      });
      await step(s.page, 'portfolio: an empty project is refused, a valid one is added and listed', async () => {
        await s.page.goto(WEB + '/student/portfolio', { waitUntil: 'domcontentloaded' }); await settle(s.page);
        await s.page.getByRole('button', { name: /add (a )?project/i }).first().click();
        await s.page.getByRole('button', { name: 'Add project' }).last().click(); await s.page.waitForTimeout(800);
        if ((await s.page.getByLabel('Project title').count()) === 0) throw new Error('an empty project was accepted and the form closed');
        await s.page.getByLabel('Project title').fill('Sales dashboard analysis'); await s.page.getByLabel('What is it and what did you do?').fill('I cleaned a sales dataset, analysed it with SQL and built three charts that show monthly revenue by city.'); await s.page.getByLabel('Technologies (comma separated)').fill('SQL, Python');
        await s.page.getByRole('button', { name: 'Add project' }).last().click(); await waitVisible(s.page, 'Sales dashboard analysis');
        await s.page.getByRole('button', { name: 'Delete Sales dashboard analysis' }).first().click(); await s.page.waitForFunction(() => ![...document.querySelectorAll('body *')].some((el) => el.children.length === 0 && (el.textContent || '').includes('Sales dashboard analysis')), null, { timeout: 8000 }); // remove the test project again
      });
      await step(s.page, 'notifications bell opens', async () => { await s.page.goto(WEB + '/student', { waitUntil: 'domcontentloaded' }); await settle(s.page); const bell = s.page.getByRole('button', { name: /^Notifications, \d+ unread/ }); await bell.click(); await s.page.waitForFunction(() => document.querySelector('button[aria-label^="Notifications"]')?.getAttribute('aria-expanded') === 'true', null, { timeout: 5000 }); });
      await step(s.page, 'student cannot open the admin or employer area', async () => { for (const r of ['/admin', '/employer']) { await s.page.goto(WEB + r, { waitUntil: 'domcontentloaded' }); await settle(s.page); if (new URL(s.page.url()).pathname.startsWith(r)) throw new Error(`stayed on ${r}`); } });
      // the same student on a phone: reuse the signed-in session instead of logging in again
      const state = await s.ctx.storageState(); const mctx = await browser.newContext({ viewport: MOBILE, isMobile: true, hasTouch: true, storageState: state }); const mp = await mctx.newPage(); const mw = watch(mp);
      sec('Student on a phone (390px)');
      for (const r of ['/student', '/student/portfolio', '/student/assistant', '/assessments', '/certificates', '/learn/data-analytics']) await checkRoute(mp, mw, r, { label: `student ${r} (mobile)` });
      await mctx.close();
      sec('Student sign-out');
      await step(s.page, 'logging out ends the session', async () => { await s.page.goto(WEB + '/student', { waitUntil: 'domcontentloaded' }); await settle(s.page); await s.page.getByRole('button', { name: 'Log out' }).click(); await s.page.waitForTimeout(1200); await s.page.goto(WEB + '/student', { waitUntil: 'domcontentloaded' }); await settle(s.page); if (new URL(s.page.url()).pathname.startsWith('/student')) throw new Error('still signed in after logging out'); });
    }
    await s.ctx.close(); }

  // ───────── employer
  sec('Employer');
  { const e = await login(browser, 'employer', DESKTOP);
    if (e.ok) {
      for (const r of ['/employer', '/employer/candidates', '/employer/candidates/saved', '/employer/listings', '/employer/listings/new']) await checkRoute(e.page, e.w, r, { label: `employer ${r}` });
      await step(e.page, 'candidate search returns results or a clear empty state', async () => { await e.page.goto(WEB + '/employer/candidates', { waitUntil: 'domcontentloaded' }); await settle(e.page); await e.page.locator('#cq').fill('python'); await e.page.waitForTimeout(1200); const r = await e.page.evaluate(inspectPage); if (r.textLength < 80) throw new Error('page is blank after searching'); });
      await step(e.page, 'an invalid listing form shows messages instead of saving', async () => { await e.page.goto(WEB + '/employer/listings/new', { waitUntil: 'domcontentloaded' }); await settle(e.page); await e.page.getByRole('button', { name: /publish|save|create|post/i }).first().click(); await e.page.waitForTimeout(800); const r = await e.page.evaluate(inspectPage); if (!/required|at least|enter|choose|please/i.test(await e.page.locator('body').innerText())) throw new Error('no validation message appeared'); if (!new URL(e.page.url()).pathname.includes('/new')) throw new Error('an empty listing was accepted'); });
      await step(e.page, 'employer cannot open the student or admin area', async () => { for (const r of ['/student', '/admin']) { await e.page.goto(WEB + r, { waitUntil: 'domcontentloaded' }); await settle(e.page); if (new URL(e.page.url()).pathname.startsWith(r)) throw new Error(`stayed on ${r}`); } });
      const state = await e.ctx.storageState(); const mctx = await browser.newContext({ viewport: MOBILE, isMobile: true, hasTouch: true, storageState: state }); const mp = await mctx.newPage(); const mw = watch(mp);
      sec('Employer on a phone (390px)');
      for (const r of ['/employer', '/employer/candidates', '/employer/listings']) await checkRoute(mp, mw, r, { label: `employer ${r} (mobile)` });
      await mctx.close();
    }
    await e.ctx.close(); }

  // ───────── admin
  sec('Admin');
  { const a = await login(browser, 'admin', DESKTOP);
    if (a.ok) {
      await checkRoute(a.page, a.w, '/admin', { label: 'admin overview' });
      // The admin dashboard is ONE page with every panel mounted; the sidebar (desktop width only) scrolls to a panel by its id.
      const panels = [['User management', 'users'], ['Courses & lessons', 'content'], ['Employers', 'employers'], ['Jobs & internships', 'jobs'], ['Skill assessments', 'assessments'], ['AI assistant', 'ai'], ['Certificates', 'certs'], ['Reports & analytics', 'reports'], ['Contact messages', 'messages'], ['Settings & roles', 'settings']];
      await step(a.page, 'all ten admin panels are present and none crashed', async () => {
        await a.page.goto(WEB + '/admin', { waitUntil: 'domcontentloaded' }); await settle(a.page);
        const state = await a.page.evaluate((ids) => ({ missing: ids.filter((id) => !document.getElementById(id)), crashed: document.querySelectorAll('[data-error-boundary]').length, empty: ids.filter((id) => (document.getElementById(id)?.innerText ?? '').trim().length < 20) }), panels.map((p) => p[1]));
        if (state.missing.length) throw new Error(`panel(s) missing from the page: ${state.missing.join(', ')}`); if (state.crashed) throw new Error(`${state.crashed} panel(s) crashed and show the error message`); if (state.empty.length) throw new Error(`panel(s) with no content: ${state.empty.join(', ')}`);
      });
      for (const [label, id] of panels) {
        await step(a.page, `admin sidebar "${label}" jumps to its panel`, async () => {
          await a.page.goto(WEB + '/admin', { waitUntil: 'domcontentloaded' }); await settle(a.page);
          await a.page.getByRole('navigation', { name: 'Dashboard sections' }).getByRole('button', { name: label, exact: true }).click();
          await a.page.waitForFunction((pid) => { const el = document.getElementById(pid); if (!el) return false; const r = el.getBoundingClientRect(); return r.top < window.innerHeight && r.bottom > 0; }, id, { timeout: 8000 });
        });
      }
      await step(a.page, 'admin can search users, suspend one and reactivate them', async () => {
        await a.page.goto(WEB + '/admin', { waitUntil: 'domcontentloaded' }); await settle(a.page);
        const panel = a.page.locator('#users'); await panel.getByLabel('Search users').fill('second.student'); await a.page.waitForTimeout(1000);
        const row = panel.locator('tbody tr').filter({ hasText: 'second.student@example.com' }); await row.waitFor({ timeout: 8000 });
        if ((await panel.locator('tbody tr').count()) !== 1) throw new Error('the search did not narrow the list to one user');
        await row.getByRole('button', { name: 'Suspend' }).click(); await panel.locator('tbody tr').filter({ hasText: 'suspended' }).first().waitFor({ timeout: 8000 });
        await row.getByRole('button', { name: 'Reactivate' }).click(); await panel.locator('tbody tr').filter({ hasText: 'active' }).first().waitFor({ timeout: 8000 });
      });
      await checkRoute(a.page, a.w, '/admin/courses/new', { label: 'admin new course editor' });
      await step(a.page, 'admin cannot be treated as a student or employer', async () => { for (const r of ['/student', '/employer']) { await a.page.goto(WEB + r, { waitUntil: 'domcontentloaded' }); await settle(a.page); if (new URL(a.page.url()).pathname.startsWith(r)) throw new Error(`stayed on ${r}`); } });
      const state = await a.ctx.storageState(); const mctx = await browser.newContext({ viewport: MOBILE, isMobile: true, hasTouch: true, storageState: state }); const mp = await mctx.newPage(); const mw = watch(mp);
      sec('Admin on a phone (390px)');
      await checkRoute(mp, mw, '/admin', { label: 'admin overview (mobile)' }); await mctx.close();
    }
    await a.ctx.close(); }

  await browser.close();
  const fail = results.filter((r) => r.ok === false), pass = results.filter((r) => r.ok === true), warn = results.filter((r) => r.ok === null);
  console.log(`\n==== SUMMARY: ${pass.length} passed, ${fail.length} failed, ${warn.length} accessibility notes ====`);
  for (const f of fail) console.log(`  FAILED [${f.section}] ${f.name}`);
  console.log(fail.length ? `\nBROWSER CHECK FAILED. Screenshots of the failures are in e2e-screenshots/.` : `\nBROWSER CHECK PASSED (this checks that pages work and look sound; it cannot judge visual design).`);
  process.exitCode = fail.length ? 1 : 0;
}
main().catch((e) => { console.log('Browser script crashed:', e); process.exitCode = 2; });
