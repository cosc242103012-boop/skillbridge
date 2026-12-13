// Student portfolio builder, project showcase and skills list.
// Privacy rules: a portfolio is private until the student publishes it; the student's email is never part of any public view;
// a private portfolio can only be opened by its owner, an admin, or an employer the student applied to and chose to share it with.
import { AppError } from '../lib/errors';
import { dedupeSkills } from '../lib/opportunityRules';
import { MAX_FEATURED, MAX_PROJECTS, MAX_SKILLS, type ShowcaseQuery } from '../lib/portfolioSchema';
import { applyOrder, canAddProject, canFeature, cleanTech, defaultSlug, publicProject, safeLink } from '../lib/portfolioRules';

export interface PortfolioRow { id: string; userId: string; slug: string; title: string; about: string | null; isPublic: boolean; showSkills: boolean; showCertificates: boolean; createdAt: Date; updatedAt: Date }
export interface ProjectRow { id: string; portfolioId: string; title: string; description: string; techStack: string[]; imageUrl: string | null; liveUrl: string | null; repoUrl: string | null; featured: boolean; role: string | null; sortOrder: number; hiddenByAdmin: boolean; sourceSubmissionId: string | null; createdAt: Date; updatedAt: Date }
export type ProjectData = Pick<ProjectRow, 'title' | 'description' | 'techStack' | 'imageUrl' | 'liveUrl' | 'repoUrl' | 'role' | 'featured'>;
export interface ProfileRow { headline: string | null; bio: string | null; location: string | null; education: string | null; githubUrl: string | null; linkedinUrl: string | null; openToWork: boolean }
export interface SkillRow { name: string; level: number; source: string; scorePercent: number | null }
export interface SubmissionRow { id: string; url: string | null; notes: string | null; submittedAt: Date; projectTitle: string; projectBrief: string; courseTitle: string }
export interface ShowcaseRow extends ProjectRow { ownerName: string; ownerSlug: string }

export interface PortfolioRepo {
  userInfo(userId: string): Promise<{ fullName: string; avatarUrl: string | null; active: boolean } | null>;
  findByUser(userId: string): Promise<PortfolioRow | null>;
  findBySlug(slug: string): Promise<PortfolioRow | null>;
  takenSlugs(prefix: string): Promise<string[]>;
  /** Returns null when the address is already used (also when two requests race). */
  create(userId: string, d: { slug: string; title: string; about: string | null }): Promise<PortfolioRow | null>;
  update(id: string, patch: Partial<Pick<PortfolioRow, 'slug' | 'title' | 'about' | 'isPublic' | 'showSkills' | 'showCertificates'>>): Promise<PortfolioRow | null>;
  listProjects(portfolioId: string): Promise<ProjectRow[]>;
  getProject(id: string): Promise<ProjectRow | null>;
  createProject(portfolioId: string, d: ProjectData & { sortOrder: number; sourceSubmissionId?: string | null }): Promise<ProjectRow>;
  updateProject(id: string, patch: Partial<ProjectData & { sortOrder: number }>): Promise<ProjectRow>;
  deleteProject(id: string): Promise<void>;
  profile(userId: string): Promise<ProfileRow | null>;
  skills(userId: string): Promise<SkillRow[]>;
  applySkills(userId: string, upserts: { name: string; level: number }[], removeNames: string[]): Promise<void>;
  certificates(userId: string): Promise<{ certificateNo: string; courseTitle: string; issuedAt: Date }[]>;
  submissions(userId: string): Promise<SubmissionRow[]>;
  employerHasSharedApplication(employerUserId: string, ownerUserId: string): Promise<boolean>;
  showcase(q: ShowcaseQuery, page: { skip: number; take: number }): Promise<{ rows: ShowcaseRow[]; total: number }>;
  techFacets(): Promise<string[]>;
}
export interface Viewer { id: string; role: 'STUDENT' | 'EMPLOYER' | 'ADMIN' }

// ───────── checklist ─────────
export function portfolioChecklist(p: { title: string; about: string | null; isPublic: boolean }, projects: { imageUrl: string | null; liveUrl: string | null; repoUrl: string | null }[], skillCount: number) {
  const checks: [string, boolean][] = [
    ['Write an about section', !!p.about && p.about.length >= 40], ['Add at least one project', projects.length >= 1],
    ['Add a screenshot or link to a project', projects.some((x) => x.imageUrl || x.liveUrl || x.repoUrl)], ['List at least 3 skills', skillCount >= 3], ['Publish your portfolio', p.isPublic],
  ];
  const done = checks.filter(([, ok]) => ok).length;
  return { percent: Math.round((done / checks.length) * 100), missing: checks.filter(([, ok]) => !ok).map(([n]) => n) };
}

// ───────── owner: portfolio ─────────
const ownerShape = (p: PortfolioRow) => ({ id: p.id, slug: p.slug, title: p.title, about: p.about, isPublic: p.isPublic, showSkills: p.showSkills, showCertificates: p.showCertificates, updatedAt: p.updatedAt });
const projectShape = (p: ProjectRow) => ({ ...publicProject(p), sortOrder: p.sortOrder, hiddenByAdmin: p.hiddenByAdmin, importedFromCourse: !!p.sourceSubmissionId });

/** Returns the student's portfolio, creating a private starter one the first time (safe to call repeatedly). */
export async function getOrCreatePortfolio(repo: PortfolioRepo, userId: string): Promise<PortfolioRow> {
  const existing = await repo.findByUser(userId); if (existing) return existing;
  const u = await repo.userInfo(userId); if (!u) throw new AppError(404, 'Account not found.');
  for (let i = 0; i < 5; i++) {
    const base = defaultSlug(u.fullName, new Set());
    const taken = new Set(await repo.takenSlugs(base.slice(0, 20)));
    const slug = defaultSlug(u.fullName, taken);
    const made = await repo.create(userId, { slug, title: `${u.fullName}'s portfolio`, about: null });
    if (made) return made;
    const raced = await repo.findByUser(userId); if (raced) return raced; // another request created it first
  }
  throw new AppError(503, 'Could not create your portfolio address. Please try again.');
}

export async function getMyPortfolio(repo: PortfolioRepo, userId: string) {
  const p = await getOrCreatePortfolio(repo, userId);
  const [projects, skills, profile, certs] = await Promise.all([repo.listProjects(p.id), repo.skills(userId), repo.profile(userId), repo.certificates(userId)]);
  return { portfolio: ownerShape(p), projects: projects.map(projectShape), skills, profile, certificateCount: certs.length, limits: { maxProjects: MAX_PROJECTS, maxFeatured: MAX_FEATURED, maxSkills: MAX_SKILLS }, checklist: portfolioChecklist(p, projects, skills.length) };
}

export async function updatePortfolio(repo: PortfolioRepo, userId: string, patch: Partial<{ title: string; about: string | null; slug: string; isPublic: boolean; showSkills: boolean; showCertificates: boolean }>) {
  const p = await getOrCreatePortfolio(repo, userId);
  if (patch.slug && patch.slug !== p.slug) {
    const other = await repo.findBySlug(patch.slug);
    if (other && other.userId !== userId) throw new AppError(409, 'That address is taken. Please pick another.', { slug: ['That address is taken. Please pick another.'] });
  }
  const updated = await repo.update(p.id, patch);
  if (!updated) throw new AppError(409, 'That address is taken. Please pick another.', { slug: ['That address is taken. Please pick another.'] });
  return { portfolio: ownerShape(updated) };
}

// ───────── owner: projects ─────────
async function ownProject(repo: PortfolioRepo, userId: string, projectId: string) {
  const p = await repo.findByUser(userId); const proj = await repo.getProject(projectId);
  if (!p || !proj || proj.portfolioId !== p.id) throw new AppError(404, 'Project not found.'); // someone else's project looks like a missing one
  return { p, proj };
}
const featureFail = () => new AppError(409, `You can feature at most ${MAX_FEATURED} projects. Unfeature one first.`);

export async function addProject(repo: PortfolioRepo, userId: string, d: Partial<ProjectData> & Pick<ProjectData, 'title' | 'description'>) {
  const p = await getOrCreatePortfolio(repo, userId);
  const existing = await repo.listProjects(p.id);
  if (!canAddProject(existing.length)) throw new AppError(409, `A portfolio can hold at most ${MAX_PROJECTS} projects. Remove one to add another.`);
  if (d.featured && !canFeature(existing.filter((x) => x.featured).length, false)) throw featureFail();
  const row = await repo.createProject(p.id, {
    title: d.title, description: d.description, techStack: cleanTech(d.techStack ?? []), imageUrl: d.imageUrl ?? null, liveUrl: d.liveUrl ?? null, repoUrl: d.repoUrl ?? null,
    role: d.role ?? null, featured: !!d.featured, sortOrder: existing.reduce((m, x) => Math.max(m, x.sortOrder), -1) + 1,
  });
  return { project: projectShape(row) };
}

export async function editProject(repo: PortfolioRepo, userId: string, projectId: string, patch: Partial<ProjectData>) {
  const { p, proj } = await ownProject(repo, userId, projectId);
  if (patch.featured && !proj.featured) { const all = await repo.listProjects(p.id); if (!canFeature(all.filter((x) => x.featured).length, false)) throw featureFail(); }
  const clean: Partial<ProjectData> = { ...patch }; if (patch.techStack) clean.techStack = cleanTech(patch.techStack);
  return { project: projectShape(await repo.updateProject(proj.id, clean)) };
}
export async function removeProject(repo: PortfolioRepo, userId: string, projectId: string) {
  const { proj } = await ownProject(repo, userId, projectId); await repo.deleteProject(proj.id); return { ok: true };
}
export async function reorderProjects(repo: PortfolioRepo, userId: string, ids: string[]) {
  const p = await getOrCreatePortfolio(repo, userId);
  const all = await repo.listProjects(p.id);
  const r = applyOrder(all.map((x) => x.id), ids);
  if (!r.ok) throw new AppError(400, r.reason);
  await Promise.all(r.order.map((id, i) => repo.updateProject(id, { sortOrder: i })));
  return { ok: true };
}

/** Course projects the student submitted that are not in the portfolio yet. */
export async function importableSubmissions(repo: PortfolioRepo, userId: string) {
  const p = await repo.findByUser(userId);
  const used = new Set((p ? await repo.listProjects(p.id) : []).map((x) => x.sourceSubmissionId).filter(Boolean));
  return (await repo.submissions(userId)).filter((s) => !used.has(s.id)).map((s) => ({ id: s.id, projectTitle: s.projectTitle, courseTitle: s.courseTitle, submittedAt: s.submittedAt, hasLink: !!safeLink(s.url) }));
}
export async function importSubmission(repo: PortfolioRepo, userId: string, submissionId: string) {
  const sub = (await repo.submissions(userId)).find((s) => s.id === submissionId);
  if (!sub) throw new AppError(404, 'Course project not found.'); // only the student's own submissions are listed
  const p = await getOrCreatePortfolio(repo, userId);
  const existing = await repo.listProjects(p.id);
  if (existing.some((x) => x.sourceSubmissionId === submissionId)) throw new AppError(409, 'This course project is already in your portfolio.');
  if (!canAddProject(existing.length)) throw new AppError(409, `A portfolio can hold at most ${MAX_PROJECTS} projects. Remove one to add another.`);
  const description = [sub.projectBrief, sub.notes ? `My notes: ${sub.notes}` : ''].filter(Boolean).join('\n\n').slice(0, 2000);
  const row = await repo.createProject(p.id, { title: sub.projectTitle.slice(0, 100), description: description.length >= 20 ? description : `${sub.projectTitle} — built during the ${sub.courseTitle} course.`, techStack: [], imageUrl: null, liveUrl: null, repoUrl: safeLink(sub.url), role: null, featured: false, sortOrder: existing.reduce((m, x) => Math.max(m, x.sortOrder), -1) + 1, sourceSubmissionId: submissionId });
  return { project: projectShape(row) };
}

// ───────── skills ─────────
export async function getSkills(repo: PortfolioRepo, userId: string) { return { skills: await repo.skills(userId) }; }
/** Replaces the student's self-rated skills. Skills earned by an assessment keep their measured level and cannot be edited or removed here. */
export async function saveSkills(repo: PortfolioRepo, userId: string, input: { name: string; level: number }[]) {
  const current = await repo.skills(userId);
  const locked = new Set(current.filter((s) => s.source === 'assessment').map((s) => s.name.toLowerCase()));
  const seen = dedupeSkills(input.map((s) => s.name)); const level = new Map<string, number>(); for (const s of input) { const k = s.name.trim().replace(/\s+/g, ' ').toLowerCase(); if (!level.has(k)) level.set(k, s.level); } // first entry wins, for name and level alike
  const upserts = seen.filter((n) => !locked.has(n.toLowerCase())).map((n) => ({ name: n, level: level.get(n.toLowerCase()) ?? 1 }));
  const keep = new Set(seen.map((n) => n.toLowerCase()));
  const remove = current.filter((s) => s.source !== 'assessment' && !keep.has(s.name.toLowerCase())).map((s) => s.name);
  if (current.filter((s) => s.source === 'assessment').length + upserts.length > MAX_SKILLS) throw new AppError(422, `You can list at most ${MAX_SKILLS} skills.`);
  await repo.applySkills(userId, upserts, remove);
  return getSkills(repo, userId);
}

// ───────── public views ─────────
async function canView(repo: PortfolioRepo, p: PortfolioRow, viewer: Viewer | null): Promise<boolean> {
  if (p.isPublic) return true;
  if (!viewer) return false;
  if (viewer.id === p.userId || viewer.role === 'ADMIN') return true;
  return viewer.role === 'EMPLOYER' && repo.employerHasSharedApplication(viewer.id, p.userId);
}
export async function getPublicPortfolio(repo: PortfolioRepo, slug: string, viewer: Viewer | null) {
  const p = await repo.findBySlug(slug.toLowerCase());
  const owner = p ? await repo.userInfo(p.userId) : null;
  // Private, suspended and missing portfolios all look the same to everyone except the owner and admins.
  if (!p || !owner || !(await canView(repo, p, viewer)) || (!owner.active && viewer?.role !== 'ADMIN' && viewer?.id !== p.userId)) throw new AppError(404, 'Portfolio not found.');
  const [profile, projects, skills, certs] = await Promise.all([repo.profile(p.userId), repo.listProjects(p.id), p.showSkills ? repo.skills(p.userId) : Promise.resolve([]), p.showCertificates ? repo.certificates(p.userId) : Promise.resolve([])]);
  return {
    slug: p.slug, title: p.title, about: p.about, isPublic: p.isPublic, isOwner: viewer?.id === p.userId,
    owner: { fullName: owner.fullName, avatarUrl: owner.avatarUrl, headline: profile?.headline ?? null, location: profile?.location ?? null, education: profile?.education ?? null, githubUrl: profile?.githubUrl ?? null, linkedinUrl: profile?.linkedinUrl ?? null, openToWork: profile?.openToWork ?? false },
    skills: skills.map((s) => ({ name: s.name, level: s.level, verified: s.source === 'assessment' })),
    certificates: certs.map((c) => ({ certificateNo: c.certificateNo, courseTitle: c.courseTitle, issuedAt: c.issuedAt })),
    projects: projects.filter((x) => !x.hiddenByAdmin).map(publicProject),
  };
}

const excerpt = (s: string, n = 220) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);
export async function listShowcase(repo: PortfolioRepo, q: ShowcaseQuery) {
  const [{ rows, total }, tech] = await Promise.all([repo.showcase(q, { skip: (q.page - 1) * q.pageSize, take: q.pageSize }), repo.techFacets()]);
  return {
    items: rows.map((r) => ({ ...publicProject(r), description: excerpt(r.description), owner: { name: r.ownerName, portfolioSlug: r.ownerSlug } })),
    total, page: q.page, pageSize: q.pageSize, totalPages: Math.max(1, Math.ceil(total / q.pageSize)), tech,
  };
}
