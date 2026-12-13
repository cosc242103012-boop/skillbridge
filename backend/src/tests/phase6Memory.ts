// In-memory implementation of the Phase 6 repositories, sharing one "world" so portfolios, skills, listings and applications relate like the real tables.
import type { AppRow, Applicant, NewOpp, OppRow, OpportunityRepo, EmployerRec } from '../services/opportunityService';
import type { PortfolioRepo, PortfolioRow, ProjectRow, ProfileRow, SkillRow, SubmissionRow, ShowcaseRow } from '../services/portfolioService';
import type { OpportunityQuery } from '../lib/opportunitySchema';
import type { ShowcaseQuery } from '../lib/portfolioSchema';

interface User { id: string; fullName: string; email: string; avatarUrl: string | null; active: boolean }
export class World {
  users = new Map<string, User>(); employers = new Map<string, EmployerRec & { logoUrl: string | null }>();
  opps: OppRow[] = []; apps: AppRow[] = []; saved = new Set<string>(); notes: { userId: string; type: string; title: string; body: string; link: string }[] = [];
  portfolios: PortfolioRow[] = []; projects: ProjectRow[] = []; skills = new Map<string, SkillRow[]>(); profiles = new Map<string, ProfileRow>();
  certs: { userId: string; certificateNo: string; courseTitle: string; issuedAt: Date }[] = []; subs: (SubmissionRow & { userId: string })[] = [];
  // Phase 7 additions: profile extras, verification, reports, admins
  profileExtra = new Map<string, { website: string | null; description: string | null }>(); // keyed by employer profile id
  verifs: import('../services/employerVerificationService').VerificationRow[] = [];
  reports: { id: string; opportunityId: string; reporterId: string; reason: string; details: string | null; status: 'OPEN' | 'ACTIONED' | 'DISMISSED'; createdAt: Date }[] = [];
  discoverable = new Set<string>(); invites: import('../services/candidateService').InviteRow[] = []; savedCands = new Map<string, { note: string | null; createdAt: Date }>(); // Phase 7 candidate search
  admins: string[] = []; suspended = new Set<string>(); clock: Date | null = null; studentUpdated = new Map<string, number>(); // when set, repositories stamp new rows with this time
  private n = 0; id(p: string) { return `${p}${++this.n}`; }
  addAdmin(name = 'Admin') { const id = this.addUser('a', name); this.admins.push(id); return id; }
  addUser(p: string, name: string, active = true) { const id = this.id(p); this.users.set(id, { id, fullName: name, email: `${id}@example.test`, avatarUrl: null, active }); return id; }
  addEmployer(name: string, verified = true) { const userId = this.addUser('e', name); const id = this.id('emp'); this.employers.set(userId, { id, userId, companyName: name, verified, logoUrl: null }); return { userId, employerId: id }; }
  setSkills(userId: string, rows: Partial<SkillRow>[]) { this.skills.set(userId, rows.map((r) => ({ name: r.name!, level: r.level ?? 3, source: r.source ?? 'self', scorePercent: r.scorePercent ?? null }))); }
  opportunityRepo(): OpportunityRepo { return new MemOppRepo(this); }
  portfolioRepo(): PortfolioRepo { return new MemPortfolioRepo(this); }
}

class MemOppRepo implements OpportunityRepo {
  constructor(private w: World) {}
  private employerOf(id: string) { const e = [...this.w.employers.values()].find((x) => x.id === id)!; return { id: e.id, userId: e.userId, companyName: e.companyName, verified: e.verified, logoUrl: e.logoUrl, website: null, location: null, industry: null }; }
  async employerForUser(userId: string) { const e = this.w.employers.get(userId); return e ? { id: e.id, userId: e.userId, companyName: e.companyName, verified: e.verified } : null; }
  async search(q: OpportunityQuery, now: Date, page: { skip: number; take: number }) {
    const needle = q.q?.toLowerCase();
    let rows = this.w.opps.filter((o) => o.status === 'OPEN' && o.moderation === 'CLEAR' && (!o.deadline || o.deadline >= now) && (!q.type || o.type === q.type) && (!q.workMode || o.workMode === q.workMode)
      && (!q.category || o.category.toLowerCase() === q.category.toLowerCase()) && (!q.location || o.location.toLowerCase().includes(q.location.toLowerCase()))
      && (!q.skill || o.skills.some((s) => s.toLowerCase() === q.skill!.toLowerCase()))
      && (!needle || `${o.title} ${o.description} ${o.category} ${o.employer.companyName} ${o.skills.join(' ')}`.toLowerCase().includes(needle)));
    rows = rows.sort((a, b) => (q.sort === 'deadline' ? (a.deadline?.getTime() ?? Infinity) - (b.deadline?.getTime() ?? Infinity) : 0) || b.createdAt.getTime() - a.createdAt.getTime());
    return { rows: rows.slice(page.skip, page.skip + page.take).map((o) => this.fresh(o)), total: rows.length };
  }
  private fresh(o: OppRow): OppRow { return { ...o, employer: this.employerOf(o.employerId) }; }
  async categories(now: Date) { return [...new Set(this.w.opps.filter((o) => o.status === 'OPEN' && o.moderation === 'CLEAR' && (!o.deadline || o.deadline >= now)).map((o) => o.category))].sort(); }
  async findById(id: string) { const o = this.w.opps.find((x) => x.id === id); return o ? this.fresh(o) : null; }
  async listByEmployer(employerId: string) { return this.w.opps.filter((o) => o.employerId === employerId).map((o) => ({ ...this.fresh(o), applicationCount: this.w.apps.filter((a) => a.opportunityId === o.id).length })); }
  async countOpenByEmployer(employerId: string) { return this.w.opps.filter((o) => o.employerId === employerId && o.status === 'OPEN').length; }
  private tick = 0;
  async create(employerId: string, d: NewOpp) { const now = new Date(Date.UTC(2026, 0, 1, 0, 0, ++this.tick)); const o: OppRow = { ...d, id: this.w.id('o'), employerId, createdAt: now, updatedAt: now, moderation: 'CLEAR', moderationNote: null, employer: this.employerOf(employerId) }; this.w.opps.push(o); return o; }
  async update(id: string, d: Partial<NewOpp>) { const i = this.w.opps.findIndex((o) => o.id === id); this.w.opps[i] = { ...this.w.opps[i], ...d }; return this.fresh(this.w.opps[i]); }
  async remove(id: string) { this.w.opps = this.w.opps.filter((o) => o.id !== id); this.w.apps = this.w.apps.filter((a) => a.opportunityId !== id); }
  async applicationCountFor(id: string) { return this.w.apps.filter((a) => a.opportunityId === id).length; }
  async studentSkills(userId: string) { return (this.w.skills.get(userId) ?? []).map((s) => s.name); }
  async userName(userId: string) { return this.w.users.get(userId)?.fullName ?? 'A student'; }
  async portfolioInfo(userId: string) { const p = this.w.portfolios.find((x) => x.userId === userId); return p ? { slug: p.slug, isPublic: p.isPublic } : null; }
  async findApplication(opportunityId: string, userId: string) { return this.w.apps.find((a) => a.opportunityId === opportunityId && a.userId === userId) ?? null; }
  async getApplication(id: string) { const a = this.w.apps.find((x) => x.id === id); const o = a && this.w.opps.find((x) => x.id === a.opportunityId); return a && o ? { ...a, opportunity: this.fresh(o) } : null; }
  async createApplication(d: { opportunityId: string; userId: string; coverLetter: string | null; sharePortfolio: boolean }) {
    const dupe = await this.findApplication(d.opportunityId, d.userId); if (dupe) return { rec: dupe, created: false };
    const now = new Date(); const rec: AppRow = { id: this.w.id('a'), ...d, status: 'SUBMITTED', employerNote: null, statusUpdatedAt: now, appliedAt: new Date(now.getTime() + ++this.tick) }; this.w.apps.push(rec); return { rec, created: true };
  }
  async updateApplication(id: string, patch: Partial<AppRow>) { const i = this.w.apps.findIndex((a) => a.id === id); this.w.apps[i] = { ...this.w.apps[i], ...patch }; return this.w.apps[i]; }
  async listApplicationsByUser(userId: string) { return this.w.apps.filter((a) => a.userId === userId).map((a) => ({ ...a, opportunity: this.fresh(this.w.opps.find((o) => o.id === a.opportunityId)!) })); }
  async listApplicants(opportunityId: string) {
    return this.w.apps.filter((a) => a.opportunityId === opportunityId).map((a): AppRow & { applicant: Applicant } => {
      const u = this.w.users.get(a.userId)!; const p = this.w.profiles.get(a.userId); const pf = this.w.portfolios.find((x) => x.userId === a.userId);
      return { ...a, applicant: { userId: u.id, fullName: u.fullName, email: u.email, headline: p?.headline ?? null, location: p?.location ?? null, education: p?.education ?? null, githubUrl: p?.githubUrl ?? null, linkedinUrl: p?.linkedinUrl ?? null, openToWork: true, skills: (this.w.skills.get(a.userId) ?? []).map((s) => ({ name: s.name, level: s.level })), portfolio: pf ? { slug: pf.slug, isPublic: pf.isPublic } : null } };
    });
  }
  async setSaved(userId: string, oppId: string, saved: boolean) { const k = `${userId}|${oppId}`; if (saved) this.w.saved.add(k); else this.w.saved.delete(k); }
  async savedIds(userId: string, ids: string[]) { return new Set(ids.filter((i) => this.w.saved.has(`${userId}|${i}`))); }
  async listSaved(userId: string) { return this.w.opps.filter((o) => this.w.saved.has(`${userId}|${o.id}`)).map((o) => this.fresh(o)); }
  async notify(userId: string, n: { type: 'APPLICATION' | 'OPPORTUNITY'; title: string; body: string; link: string }) { this.w.notes.push({ userId, ...n }); }
}

class MemPortfolioRepo implements PortfolioRepo {
  constructor(private w: World) {}
  private t = 0; private now() { return new Date(Date.UTC(2026, 0, 1, 0, 0, ++this.t)); }
  async userInfo(userId: string) { const u = this.w.users.get(userId); return u ? { fullName: u.fullName, avatarUrl: u.avatarUrl, active: u.active } : null; }
  async findByUser(userId: string) { return this.w.portfolios.find((p) => p.userId === userId) ?? null; }
  async findBySlug(slug: string) { return this.w.portfolios.find((p) => p.slug === slug) ?? null; }
  async takenSlugs(prefix: string) { return this.w.portfolios.filter((p) => p.slug.startsWith(prefix)).map((p) => p.slug); }
  async create(userId: string, d: { slug: string; title: string; about: string | null }) {
    if (this.w.portfolios.some((p) => p.slug === d.slug || p.userId === userId)) return null;
    const p: PortfolioRow = { id: this.w.id('p'), userId, ...d, isPublic: false, showSkills: true, showCertificates: true, createdAt: this.now(), updatedAt: this.now() }; this.w.portfolios.push(p); return p;
  }
  async update(id: string, patch: Partial<PortfolioRow>) { if (patch.slug && this.w.portfolios.some((p) => p.slug === patch.slug && p.id !== id)) return null; const i = this.w.portfolios.findIndex((p) => p.id === id); this.w.portfolios[i] = { ...this.w.portfolios[i], ...patch }; return this.w.portfolios[i]; }
  async listProjects(portfolioId: string) { return this.w.projects.filter((p) => p.portfolioId === portfolioId).sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.getTime() - b.createdAt.getTime()); }
  async getProject(id: string) { return this.w.projects.find((p) => p.id === id) ?? null; }
  async createProject(portfolioId: string, d: Parameters<PortfolioRepo['createProject']>[1]) { const p: ProjectRow = { ...d, id: this.w.id('pr'), portfolioId, hiddenByAdmin: false, sourceSubmissionId: d.sourceSubmissionId ?? null, createdAt: this.now(), updatedAt: this.now() }; this.w.projects.push(p); return p; }
  async updateProject(id: string, patch: Partial<ProjectRow>) { const i = this.w.projects.findIndex((p) => p.id === id); this.w.projects[i] = { ...this.w.projects[i], ...patch }; return this.w.projects[i]; }
  async deleteProject(id: string) { this.w.projects = this.w.projects.filter((p) => p.id !== id); }
  async profile(userId: string) { return this.w.profiles.get(userId) ?? null; }
  async skills(userId: string) { return [...(this.w.skills.get(userId) ?? [])]; }
  async applySkills(userId: string, ups: { name: string; level: number }[], remove: string[]) {
    const cur = (this.w.skills.get(userId) ?? []).filter((s) => !(s.source === 'self' && remove.includes(s.name)));
    for (const u of ups) { const e = cur.find((s) => s.name.toLowerCase() === u.name.toLowerCase()); if (e) e.level = u.level; else cur.push({ name: u.name, level: u.level, source: 'self', scorePercent: null }); }
    this.w.skills.set(userId, cur);
  }
  async certificates(userId: string) { return this.w.certs.filter((c) => c.userId === userId); }
  async submissions(userId: string) { return this.w.subs.filter((s) => s.userId === userId); }
  async employerHasSharedApplication(employerUserId: string, ownerUserId: string) {
    const e = this.w.employers.get(employerUserId); if (!e) return false;
    return this.w.apps.some((a) => a.userId === ownerUserId && a.sharePortfolio && a.status !== 'WITHDRAWN' && this.w.opps.find((o) => o.id === a.opportunityId)?.employerId === e.id);
  }
  private visible() { return this.w.projects.filter((p) => { const pf = this.w.portfolios.find((x) => x.id === p.portfolioId)!; return !p.hiddenByAdmin && pf.isPublic && this.w.users.get(pf.userId)!.active; }); }
  async showcase(q: ShowcaseQuery, page: { skip: number; take: number }) {
    const needle = q.q?.toLowerCase();
    const rows = this.visible().filter((p) => (!q.tech || p.techStack.includes(q.tech)) && (!needle || `${p.title} ${p.description}`.toLowerCase().includes(needle)))
      .sort((a, b) => Number(b.featured) - Number(a.featured) || b.createdAt.getTime() - a.createdAt.getTime());
    const shape = (p: ProjectRow): ShowcaseRow => { const pf = this.w.portfolios.find((x) => x.id === p.portfolioId)!; return { ...p, ownerName: this.w.users.get(pf.userId)!.fullName, ownerSlug: pf.slug }; };
    return { rows: rows.slice(page.skip, page.skip + page.take).map(shape), total: rows.length };
  }
  async techFacets() { const c = new Map<string, number>(); for (const p of this.visible()) for (const t of p.techStack) c.set(t, (c.get(t) ?? 0) + 1); return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t); }
}
