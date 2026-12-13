import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { World } from './phase6Memory';
import * as pf from '../services/portfolioService';
import { MAX_FEATURED, MAX_PROJECTS, portfolioSettingsSchema, projectCreateSchema, showcaseQuerySchema, skillsInputSchema } from '../lib/portfolioSchema';
import { opportunityCreateSchema } from '../lib/opportunitySchema';
import { applyOrder, cleanTech, defaultSlug, safeLink } from '../lib/portfolioRules';
import { SLUG_RE } from '../lib/portfolioSchema';
import { applyTo, createListing } from '../services/opportunityService';
import { AppError } from '../lib/errors';

const rejects = (p: Promise<unknown>, status: number, re?: RegExp) => assert.rejects(p, (e: unknown) => e instanceof AppError && e.status === status && (!re || re.test(e.message)));
const proj = (over: Record<string, unknown> = {}) => projectCreateSchema.parse({ title: 'Weather App', description: 'A small app that shows the weather for any city.', techStack: ['React'], ...over });
const as = (id: string, role: 'STUDENT' | 'EMPLOYER' | 'ADMIN' = 'STUDENT') => ({ id, role });
function setup() { const w = new World(); return { w, repo: w.portfolioRepo(), ana: w.addUser('s', 'Ana Student'), bo: w.addUser('s', 'Bo Student') }; }

test('first visit creates a private starter portfolio, once, with a valid unique address', async () => {
  const s = setup();
  const a = await pf.getMyPortfolio(s.repo, s.ana); const again = await pf.getMyPortfolio(s.repo, s.ana);
  assert.equal(a.portfolio.id, again.portfolio.id); assert.equal(s.w.portfolios.length, 1);
  assert.equal(a.portfolio.isPublic, false, 'nothing is public until the student publishes'); assert.equal(a.portfolio.slug, 'ana-student');
  const twin = s.w.addUser('s', 'Ana Student'); assert.equal((await pf.getMyPortfolio(s.repo, twin)).portfolio.slug, 'ana-student-2');
});
test('default addresses are always valid, even for very long, non-Latin, empty and reserved-looking names', () => {
  for (const name of ['A'.repeat(200), 'José Ñandú Müller-Schmidt the Third of Many Names Indeed', 'علی احمد', '  ', 'Al', 'me', 'admin', '日本語', '---', 'x']) {
    const s = defaultSlug(name, new Set()); assert.match(s, SLUG_RE, `${name} -> ${s}`); assert.ok(!['me', 'admin', 'api'].includes(s));
  }
  const taken = new Set<string>(); const slugs = Array.from({ length: 5 }, () => defaultSlug('علی', taken)); assert.equal(new Set(slugs).size, 5);
});

test('settings: validation of title and address; address must be unique; own address is not a conflict', async () => {
  assert.equal(portfolioSettingsSchema.safeParse({ slug: 'Ab' }).success, false); assert.equal(portfolioSettingsSchema.safeParse({ slug: '-ab-' }).success, false);
  assert.equal(portfolioSettingsSchema.safeParse({ slug: 'admin' }).success, false); assert.equal(portfolioSettingsSchema.safeParse({ slug: 'a--b' }).success, false);
  assert.equal(portfolioSettingsSchema.safeParse({ slug: 'a b' }).success, false); assert.equal(portfolioSettingsSchema.safeParse({ slug: '../etc' }).success, false);
  assert.equal(portfolioSettingsSchema.parse({ slug: 'MyName' }).slug, 'myname'); assert.equal(portfolioSettingsSchema.safeParse({ title: 'ab' }).success, false);
  const s = setup(); await pf.getMyPortfolio(s.repo, s.ana); await pf.getMyPortfolio(s.repo, s.bo);
  await rejects(pf.updatePortfolio(s.repo, s.bo, { slug: 'ana-student' }), 409, /taken/);
  assert.equal((await pf.updatePortfolio(s.repo, s.ana, { slug: 'ana-student', title: 'Ana the builder' })).portfolio.title, 'Ana the builder');
  assert.equal((await pf.updatePortfolio(s.repo, s.bo, { slug: 'bo-builds', isPublic: true })).portfolio.slug, 'bo-builds');
});

test('visibility: private portfolios look missing to everyone except owner, admin and an employer the student shared it with', async () => {
  const s = setup(); const { portfolio } = await pf.getMyPortfolio(s.repo, s.ana);
  const emp = s.w.addEmployer('Acme'); const other = s.w.addEmployer('Other');
  await rejects(pf.getPublicPortfolio(s.repo, portfolio.slug, null), 404); await rejects(pf.getPublicPortfolio(s.repo, portfolio.slug, as(s.bo)), 404);
  await rejects(pf.getPublicPortfolio(s.repo, 'does-not-exist', null), 404);
  assert.equal((await pf.getPublicPortfolio(s.repo, portfolio.slug, as(s.ana))).isOwner, true);
  assert.ok(await pf.getPublicPortfolio(s.repo, portfolio.slug, as('admin1', 'ADMIN')));
  await rejects(pf.getPublicPortfolio(s.repo, portfolio.slug, as(emp.userId, 'EMPLOYER')), 404, /not found/i);
  // Applying with "share my portfolio" opens it for that employer only.
  const opps = s.w.opportunityRepo(); const l = await createListing(opps, emp.userId, opportunityCreateSchema.parse({ type: 'JOB', title: 'Frontend role', category: 'Development', location: 'Lahore', description: 'd'.repeat(60) }));
  await applyTo(opps, s.ana, l.listing.id, { coverLetter: null, sharePortfolio: true });
  assert.ok(await pf.getPublicPortfolio(s.repo, portfolio.slug, as(emp.userId, 'EMPLOYER')));
  await rejects(pf.getPublicPortfolio(s.repo, portfolio.slug, as(other.userId, 'EMPLOYER')), 404);
  s.w.apps[0].status = 'WITHDRAWN'; await rejects(pf.getPublicPortfolio(s.repo, portfolio.slug, as(emp.userId, 'EMPLOYER')), 404); // withdrawing revokes access
  await pf.updatePortfolio(s.repo, s.ana, { isPublic: true }); assert.ok(await pf.getPublicPortfolio(s.repo, portfolio.slug, null));
  assert.ok(await pf.getPublicPortfolio(s.repo, portfolio.slug.toUpperCase(), null), 'address lookups ignore case');
});

test('public view never contains the email; suspended owners disappear; moderation-hidden projects are removed', async () => {
  const s = setup(); const { portfolio } = await pf.getMyPortfolio(s.repo, s.ana); await pf.updatePortfolio(s.repo, s.ana, { isPublic: true });
  s.w.profiles.set(s.ana, { headline: 'Builder', bio: 'private bio', location: 'Lahore', education: 'BSc', githubUrl: 'https://github.com/ana', linkedinUrl: null, openToWork: true });
  const keep = (await pf.addProject(s.repo, s.ana, proj({ title: 'Visible project' }))).project; const hide = (await pf.addProject(s.repo, s.ana, proj({ title: 'Flagged project' }))).project;
  s.w.projects.find((p) => p.id === hide.id)!.hiddenByAdmin = true;
  const view = await pf.getPublicPortfolio(s.repo, portfolio.slug, null);
  const json = JSON.stringify(view); assert.ok(!json.includes('example.test'), 'no email'); assert.ok(!json.includes(s.ana), 'no internal user id');
  assert.deepEqual(view.projects.map((p) => p.id), [keep.id]); assert.equal(view.owner.headline, 'Builder'); assert.equal(view.owner.githubUrl, 'https://github.com/ana');
  assert.ok(!('hiddenByAdmin' in view.projects[0]) && !('sortOrder' in view.projects[0]) && !('sourceSubmissionId' in view.projects[0]));
  const owner = await pf.getMyPortfolio(s.repo, s.ana); assert.equal(owner.projects.find((p) => p.id === hide.id)!.hiddenByAdmin, true, 'the owner is told which project was hidden');
  s.w.users.get(s.ana)!.active = false; await rejects(pf.getPublicPortfolio(s.repo, portfolio.slug, null), 404); assert.ok(await pf.getPublicPortfolio(s.repo, portfolio.slug, as('adm', 'ADMIN')));
});

test('section toggles hide skills and certificates from the public view', async () => {
  const s = setup(); const { portfolio } = await pf.getMyPortfolio(s.repo, s.ana); await pf.updatePortfolio(s.repo, s.ana, { isPublic: true });
  s.w.setSkills(s.ana, [{ name: 'React', source: 'assessment', scorePercent: 80 }, { name: 'Git' }]); s.w.certs.push({ userId: s.ana, certificateNo: 'SB-2026-AAAA-BBBB-X', courseTitle: 'Web Development', issuedAt: new Date() });
  let v = await pf.getPublicPortfolio(s.repo, portfolio.slug, null);
  assert.deepEqual(v.skills, [{ name: 'React', level: 3, verified: true }, { name: 'Git', level: 3, verified: false }]); assert.equal(v.certificates.length, 1);
  await pf.updatePortfolio(s.repo, s.ana, { showSkills: false, showCertificates: false }); v = await pf.getPublicPortfolio(s.repo, portfolio.slug, null);
  assert.deepEqual(v.skills, []); assert.deepEqual(v.certificates, []);
});

test('projects: add, edit, delete; links must be http(s); tech list cleaned; ownership enforced', async () => {
  assert.equal(projectCreateSchema.safeParse({ title: 'Ok title', description: 'long enough description here', liveUrl: 'javascript:alert(1)' }).success, false);
  assert.equal(projectCreateSchema.safeParse({ title: 'Ok title', description: 'long enough description here', imageUrl: 'data:image/png;base64,AAA' }).success, false);
  assert.equal(projectCreateSchema.safeParse({ title: 'Ok title', description: 'short' }).success, false);
  assert.equal(projectCreateSchema.parse({ title: 'Ok title', description: 'long enough description here', repoUrl: '' }).repoUrl, null);
  const s = setup(); const { project } = await pf.addProject(s.repo, s.ana, proj({ techStack: ['React', 'react', ' Node.js ', 'node.js'], repoUrl: 'https://github.com/ana/weather' }));
  assert.deepEqual(project.techStack, ['React', 'Node.js']); assert.equal(project.sortOrder, 0);
  assert.equal((await pf.addProject(s.repo, s.ana, proj({ title: 'Second one' }))).project.sortOrder, 1);
  await pf.getMyPortfolio(s.repo, s.bo); // Bo has a portfolio of his own, so only the ownership check can stop him
  await rejects(pf.editProject(s.repo, s.bo, project.id, { title: 'Stolen title' }), 404); await rejects(pf.removeProject(s.repo, s.bo, project.id), 404);
  assert.equal(s.w.projects.length, 2, 'other student changed nothing');
  assert.equal((await pf.editProject(s.repo, s.ana, project.id, { title: 'Weather Pro', techStack: ['Vue', 'vue'] })).project.title, 'Weather Pro'); assert.deepEqual(s.w.projects[0].techStack, ['Vue']);
  await pf.removeProject(s.repo, s.ana, project.id); assert.equal(s.w.projects.length, 1);
  assert.deepEqual(cleanTech(Array.from({ length: 20 }, (_, i) => `T${i}`)).length, 12);
});

test(`limits: at most ${MAX_PROJECTS} projects and ${MAX_FEATURED} featured`, async () => {
  const s = setup(); const ids: string[] = [];
  for (let i = 0; i < MAX_PROJECTS; i++) ids.push((await pf.addProject(s.repo, s.ana, proj({ title: `Project ${i}` }))).project.id);
  await rejects(pf.addProject(s.repo, s.ana, proj()), 409, /at most 12/);
  for (let i = 0; i < MAX_FEATURED; i++) await pf.editProject(s.repo, s.ana, ids[i], { featured: true });
  await rejects(pf.editProject(s.repo, s.ana, ids[5], { featured: true }), 409, /feature at most 3/);
  await pf.editProject(s.repo, s.ana, ids[0], { featured: true, title: 'Still featured' }); // editing an already-featured project is fine
  await pf.editProject(s.repo, s.ana, ids[0], { featured: false }); await pf.editProject(s.repo, s.ana, ids[5], { featured: true });
  const s2 = setup(); await rejects(pf.addProject(s2.repo, s2.ana, proj({ featured: true })).then(() => pf.addProject(s2.repo, s2.ana, proj({ featured: true }))).then(() => pf.addProject(s2.repo, s2.ana, proj({ featured: true }))).then(() => pf.addProject(s2.repo, s2.ana, proj({ featured: true }))), 409);
});

test('reordering: valid order applies, unknown or duplicate ids are refused, unmentioned projects keep their place at the end', async () => {
  const s = setup(); const [a, b, c] = await Promise.all(['A project', 'B project', 'C project'].map(async (t, i) => { await new Promise((r) => setTimeout(r, i)); return (await pf.addProject(s.repo, s.ana, proj({ title: t }))).project.id; }));
  const order = async () => (await pf.getMyPortfolio(s.repo, s.ana)).projects.map((p) => p.id);
  await pf.reorderProjects(s.repo, s.ana, [c, a, b]); assert.deepEqual(await order(), [c, a, b]);
  await pf.reorderProjects(s.repo, s.ana, [b]); assert.deepEqual(await order(), [b, c, a]);
  await rejects(pf.reorderProjects(s.repo, s.ana, [a, a]), 400); await rejects(pf.reorderProjects(s.repo, s.ana, ['nope']), 400);
  const bo = (await pf.addProject(s.repo, s.bo, proj())).project.id; await rejects(pf.reorderProjects(s.repo, s.ana, [bo]), 400, /Unknown project/);
  assert.deepEqual(applyOrder(['1', '2', '3'], ['3']), { ok: true, order: ['3', '1', '2'] });
});

test('importing a course project: own submissions only, once, unsafe links dropped', async () => {
  const s = setup();
  s.w.subs.push({ userId: s.ana, id: 'sub1', url: 'https://github.com/ana/todo', notes: 'Added dark mode', submittedAt: new Date(), projectTitle: 'Todo App', projectBrief: 'Build a todo app with add, complete and delete.', courseTitle: 'Web Development' },
    { userId: s.ana, id: 'sub2', url: 'javascript:alert(1)', notes: null, submittedAt: new Date(), projectTitle: 'Bad Link', projectBrief: '', courseTitle: 'Web Development' },
    { userId: s.bo, id: 'sub3', url: null, notes: null, submittedAt: new Date(), projectTitle: "Bo's project", projectBrief: 'Something that Bo built.', courseTitle: 'Python' });
  assert.deepEqual((await pf.importableSubmissions(s.repo, s.ana)).map((x) => x.id).sort(), ['sub1', 'sub2']);
  const { project } = await pf.importSubmission(s.repo, s.ana, 'sub1');
  assert.equal(project.title, 'Todo App'); assert.equal(project.repoUrl, 'https://github.com/ana/todo'); assert.match(project.description, /Added dark mode/); assert.equal(project.importedFromCourse, true);
  await rejects(pf.importSubmission(s.repo, s.ana, 'sub1'), 409, /already/); await rejects(pf.importSubmission(s.repo, s.ana, 'sub3'), 404); // cannot import someone else's work
  assert.deepEqual((await pf.importableSubmissions(s.repo, s.ana)).map((x) => x.id), ['sub2']);
  const bad = (await pf.importSubmission(s.repo, s.ana, 'sub2')).project; assert.equal(bad.repoUrl, null); assert.ok(bad.description.length >= 20);
  assert.equal(safeLink('javascript:x'), null); assert.equal(safeLink('https://a.io'), 'https://a.io'); assert.equal(safeLink(null), null);
});

test('skills: self-rated skills are replaced, assessment-earned skills are locked, duplicates merge, limit enforced', async () => {
  assert.equal(skillsInputSchema.safeParse({ skills: [{ name: 'JS', level: 6 }] }).success, false); assert.equal(skillsInputSchema.safeParse({ skills: [{ name: 'JS', level: 0 }] }).success, false);
  assert.equal(skillsInputSchema.safeParse({ skills: [{ name: ' ', level: 3 }] }).success, false);
  const s = setup(); s.w.setSkills(s.ana, [{ name: 'JavaScript', level: 4, source: 'assessment', scorePercent: 72 }, { name: 'Git', level: 2 }, { name: 'Old skill', level: 1 }]);
  const r = await pf.saveSkills(s.repo, s.ana, [{ name: 'javascript', level: 1 }, { name: 'Git', level: 5 }, { name: 'git', level: 1 }, { name: 'Docker', level: 2 }]);
  const by = Object.fromEntries(r.skills.map((x) => [x.name, x]));
  assert.equal(by['JavaScript'].level, 4, 'measured level is kept'); assert.equal(by['JavaScript'].source, 'assessment');
  assert.equal(by['Git'].level, 5, 'first spelling wins on duplicates'); assert.equal(by['Docker'].level, 2); assert.ok(!by['Old skill'], 'a self skill left out is removed');
  const r2 = await pf.saveSkills(s.repo, s.ana, []); assert.deepEqual(r2.skills.map((x) => x.name), ['JavaScript'], 'assessment skills cannot be removed');
  await rejects(pf.saveSkills(s.repo, s.ana, Array.from({ length: 40 }, (_, i) => ({ name: `Skill ${i}`, level: 2 }))), 422, /at most 40/);
});

test('showcase lists only public, active, unhidden projects; featured first; filters, excerpt, pagination, facets', async () => {
  const s = setup(); const emp = s.w.addUser('s', 'Cy Private');
  for (const u of [s.ana, s.bo]) { await pf.getMyPortfolio(s.repo, u); await pf.updatePortfolio(s.repo, u, { isPublic: true }); }
  await pf.getMyPortfolio(s.repo, emp); // stays private
  await pf.addProject(s.repo, s.ana, proj({ title: 'Plain React app', techStack: ['React'] })); const feat = (await pf.addProject(s.repo, s.ana, proj({ title: 'Featured Python tool', techStack: ['Python'], description: 'p'.repeat(400), featured: true }))).project;
  await pf.addProject(s.repo, s.bo, proj({ title: 'Bo React site', techStack: ['React', 'CSS'] })); await pf.addProject(s.repo, emp, proj({ title: 'Private work' }));
  const hidden = (await pf.addProject(s.repo, s.bo, proj({ title: 'Moderated work' }))).project; s.w.projects.find((p) => p.id === hidden.id)!.hiddenByAdmin = true;
  const all = await pf.listShowcase(s.repo, showcaseQuerySchema.parse({}));
  assert.equal(all.total, 3); assert.equal(all.items[0].id, feat.id, 'featured first'); assert.ok(!all.items.some((i) => /Private|Moderated/.test(i.title)));
  assert.equal(all.items[0].description.length, 220); assert.ok(all.items[0].description.endsWith('…'));
  assert.deepEqual(all.tech.slice(0, 1), ['React']); assert.equal(all.items.find((i) => i.title === 'Bo React site')!.owner.name, 'Bo Student');
  assert.equal((await pf.listShowcase(s.repo, showcaseQuerySchema.parse({ tech: 'React' }))).total, 2); assert.equal((await pf.listShowcase(s.repo, showcaseQuerySchema.parse({ q: 'python' }))).total, 1);
  const p2 = await pf.listShowcase(s.repo, showcaseQuerySchema.parse({ pageSize: 2, page: 2 })); assert.equal(p2.items.length, 1); assert.equal(p2.totalPages, 2);
  s.w.users.get(s.bo)!.active = false; assert.equal((await pf.listShowcase(s.repo, showcaseQuerySchema.parse({}))).total, 2, 'suspended students vanish from the showcase');
});

test('portfolio checklist reflects what is missing', () => {
  const c0 = pf.portfolioChecklist({ title: 't', about: null, isPublic: false }, [], 0); assert.equal(c0.percent, 0); assert.equal(c0.missing.length, 5);
  const c = pf.portfolioChecklist({ title: 't', about: 'x'.repeat(50), isPublic: true }, [{ imageUrl: null, liveUrl: null, repoUrl: 'https://a.io' }], 3); assert.equal(c.percent, 100); assert.deepEqual(c.missing, []);
  assert.deepEqual(pf.portfolioChecklist({ title: 't', about: 'short', isPublic: true }, [{ imageUrl: null, liveUrl: null, repoUrl: null }], 3).missing, ['Write an about section', 'Add a screenshot or link to a project']);
});

test('the shipped demo content passes the same validation the API applies', () => {
  const d = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../content/opportunities/demo.json'), 'utf8'));
  assert.ok(d.listings.length >= 8); const types = new Set<string>();
  for (const { deadlineInDays, ...l } of d.listings) { const r = opportunityCreateSchema.safeParse({ ...l, deadline: '2030-01-01' }); assert.ok(r.success, `${l.title}: ${r.success ? '' : JSON.stringify(r.error.flatten().fieldErrors)}`); assert.ok(deadlineInDays > 0); types.add(l.type); }
  assert.deepEqual([...types].sort(), ['INTERNSHIP', 'JOB']);
  for (const p of d.demoPortfolio.projects) assert.ok(projectCreateSchema.safeParse(p).success, p.title);
  assert.ok(skillsInputSchema.safeParse({ skills: d.demoPortfolio.skills }).success);
});
