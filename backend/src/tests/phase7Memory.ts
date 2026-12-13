// In-memory repositories for the Phase 7 modules, sharing the same World as the Phase 6 repositories.
import { World } from './phase6Memory';
import type { EmployerFacts, EmployerSummary, VerificationRepo, VerificationRow, ProfilePatch } from '../services/employerVerificationService';
import type { ModerationRepo, ModListing } from '../services/moderationService';
import type { AdminListingQuery } from '../lib/moderationSchema';

type Note = { userId: string; type: string; title: string; body: string; link: string };

export class MemVerificationRepo implements VerificationRepo {
  constructor(private w: World) {}
  private facts(userId: string): EmployerFacts | null {
    const e = this.w.employers.get(userId); if (!e) return null; const u = this.w.users.get(userId)!; const x = this.w.profileExtra.get(e.id);
    return { id: e.id, userId, companyName: e.companyName, website: x?.website ?? null, description: x?.description ?? null, verified: e.verified, email: u.email, fullName: u.fullName };
  }
  async employerByUser(userId: string) { return this.facts(userId); }
  async employerById(id: string) { const e = [...this.w.employers.values()].find((x) => x.id === id); return e ? this.facts(e.userId) : null; }
  async latestRequest(employerId: string) { return [...this.w.verifs].filter((v) => v.employerId === employerId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0] ?? null; }
  async countSubmissionsSince(employerId: string, since: Date) { return this.w.verifs.filter((v) => v.employerId === employerId && v.createdAt >= since && (v.status !== 'REVOKED') && !v.message.startsWith('[admin]')).length; }
  private tick = 0;
  async createPending(employerId: string, d: { companyName: string; website: string | null; message: string }) {
    if (this.w.verifs.some((v) => v.employerId === employerId && v.status === 'PENDING')) return null; // the unique pendingKey in the real database
    const row: VerificationRow = { id: this.w.id('v'), employerId, status: 'PENDING', ...d, reviewNote: null, reviewedAt: null, createdAt: new Date((this.w.clock ?? new Date()).getTime() + ++this.tick) }; this.w.verifs.push(row); return row;
  }
  private withEmployer(v: VerificationRow) { return { ...v, employer: this.facts([...this.w.employers.values()].find((x) => x.id === v.employerId)!.userId)! }; }
  async listRequests(q: { status?: string; q?: string; page: number; pageSize: number }) {
    let rows = this.w.verifs.filter((v) => !v.message.startsWith('[admin]') && (!q.status || v.status === q.status)).map((v) => this.withEmployer(v));
    if (q.q) rows = rows.filter((r) => r.employer.companyName.toLowerCase().includes(q.q!.toLowerCase()));
    rows.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()); // oldest first: the queue is worked in order
    return { rows: rows.slice((q.page - 1) * q.pageSize, q.page * q.pageSize), total: rows.length };
  }
  async getRequest(id: string) { const v = this.w.verifs.find((x) => x.id === id); return v ? this.withEmployer(v) : null; }
  async decide(id: string, d: { status: 'APPROVED' | 'REJECTED'; note: string | null; adminId: string; now: Date }) {
    const i = this.w.verifs.findIndex((v) => v.id === id && v.status === 'PENDING'); if (i < 0) return null;
    this.w.verifs[i] = { ...this.w.verifs[i], status: d.status, reviewNote: d.note, reviewedAt: d.now };
    if (d.status === 'APPROVED') [...this.w.employers.values()].find((e) => e.id === this.w.verifs[i].employerId)!.verified = true;
    return this.w.verifs[i];
  }
  async setBadge(employerId: string, d: { verified: boolean; note: string; adminId: string; now: Date }) {
    const e = [...this.w.employers.values()].find((x) => x.id === employerId)!; e.verified = d.verified;
    this.w.verifs.push({ id: this.w.id('v'), employerId, status: d.verified ? 'APPROVED' : 'REVOKED', companyName: e.companyName, website: null, message: `[admin] ${d.note}`, reviewNote: d.note, reviewedAt: d.now, createdAt: d.now });
  }
  async updateProfile(employerId: string, data: ProfilePatch, resetVerified: boolean) {
    const e = [...this.w.employers.values()].find((x) => x.id === employerId)!;
    if (data.companyName !== undefined) e.companyName = data.companyName;
    const x = this.w.profileExtra.get(employerId) ?? { website: null, description: null };
    if (data.website !== undefined) x.website = data.website; if (data.description !== undefined) x.description = data.description; this.w.profileExtra.set(employerId, x);
    if (resetVerified) e.verified = false;
    return this.facts(e.userId)!;
  }
  async listEmployers(q: { verified?: boolean; q?: string; page: number; pageSize: number }) {
    let rows: EmployerSummary[] = [...this.w.employers.values()].map((e) => { const f = this.facts(e.userId)!; return { id: e.id, companyName: e.companyName, website: f.website, verified: e.verified, email: f.email, fullName: f.fullName, userStatus: this.w.suspended.has(e.userId) ? 'SUSPENDED' : 'ACTIVE', listingCount: this.w.opps.filter((o) => o.employerId === e.id).length, hasPending: this.w.verifs.some((v) => v.employerId === e.id && v.status === 'PENDING'), createdAt: new Date(0) }; });
    if (q.verified !== undefined) rows = rows.filter((r) => r.verified === q.verified);
    if (q.q) rows = rows.filter((r) => r.companyName.toLowerCase().includes(q.q!.toLowerCase()));
    return { rows: rows.slice((q.page - 1) * q.pageSize, q.page * q.pageSize), total: rows.length };
  }
  async adminIds() { return [...this.w.admins]; }
  async notify(userId: string, n: { type: 'SYSTEM'; title: string; body: string; link: string }) { this.w.notes.push({ userId, ...n }); }
}

export class MemModerationRepo implements ModerationRepo {
  constructor(private w: World) {}
  private shape(o: (typeof this.w.opps)[number]): ModListing {
    const e = [...this.w.employers.values()].find((x) => x.id === o.employerId)!; const u = this.w.users.get(e.userId)!;
    return { id: o.id, employerId: o.employerId, employerUserId: e.userId, title: o.title, type: o.type, category: o.category, location: o.location, description: o.description, status: o.status, moderation: o.moderation, moderationNote: o.moderationNote, moderatedAt: (o as { moderatedAt?: Date }).moderatedAt ?? null, createdAt: o.createdAt, company: { name: e.companyName, verified: e.verified, email: u.email } };
  }
  async findListing(id: string) { const o = this.w.opps.find((x) => x.id === id); return o ? this.shape(o) : null; }
  async listListings(q: AdminListingQuery) {
    const needle = q.q?.toLowerCase();
    let rows = this.w.opps.map((o) => ({ ...this.shape(o), openReports: this.w.reports.filter((r) => r.opportunityId === o.id && r.status === 'OPEN').length, applicationCount: this.w.apps.filter((a) => a.opportunityId === o.id).length }))
      .filter((r) => (!q.type || r.type === q.type) && (!q.status || r.status === q.status) && (!q.moderation || r.moderation === q.moderation) && (q.reported === undefined || (r.openReports > 0) === q.reported) && (!needle || `${r.title} ${r.company.name}`.toLowerCase().includes(needle)));
    rows.sort((a, b) => b.openReports - a.openReports || b.createdAt.getTime() - a.createdAt.getTime()); // most-reported first
    return { rows: rows.slice((q.page - 1) * q.pageSize, q.page * q.pageSize), total: rows.length };
  }
  async createReport(d: { opportunityId: string; reporterId: string; reason: string; details: string | null }) {
    if (this.w.reports.some((r) => r.opportunityId === d.opportunityId && r.reporterId === d.reporterId)) return { created: false };
    this.w.reports.push({ id: this.w.id('r'), ...d, status: 'OPEN', createdAt: new Date() }); return { created: true };
  }
  async countReportsBy(reporterId: string, since: Date) { return this.w.reports.filter((r) => r.reporterId === reporterId && r.createdAt >= since).length; }
  async openReportCount(opportunityId: string) { return this.w.reports.filter((r) => r.opportunityId === opportunityId && r.status === 'OPEN').length; }
  async listReports(opportunityId: string) { return this.w.reports.filter((r) => r.opportunityId === opportunityId).map((r) => ({ id: r.id, opportunityId, reporterName: this.w.users.get(r.reporterId)?.fullName ?? '?', reason: r.reason, details: r.details, status: r.status, createdAt: r.createdAt })); }
  async resolveOpenReports(opportunityId: string, status: 'ACTIONED' | 'DISMISSED') { let n = 0; for (const r of this.w.reports) if (r.opportunityId === opportunityId && r.status === 'OPEN') { r.status = status; n++; } return n; }
  async moderate(id: string, patch: { moderation?: 'CLEAR' | 'REMOVED'; moderationNote?: string | null; status?: 'CLOSED'; moderatedAt: Date; moderatedById: string }) { const i = this.w.opps.findIndex((o) => o.id === id); this.w.opps[i] = { ...this.w.opps[i], ...patch } as typeof this.w.opps[number]; }
  async adminIds() { return [...this.w.admins]; }
  async notify(userId: string, n: Note extends infer T ? Omit<Note, 'userId'> : never) { this.w.notes.push({ userId, ...n }); }
}

import type { CandidateRepo, CandidateRow, CandidateDetail, InviteRow } from '../services/candidateService';
import type { CandidateQuery } from '../lib/candidateSchema';
export class MemCandidateRepo implements CandidateRepo {
  constructor(private w: World) {}
  private tick = 0;
  async employerForUser(userId: string) { const e = this.w.employers.get(userId); return e ? { id: e.id, userId, companyName: e.companyName, verified: e.verified } : null; }
  private row(userId: string): CandidateRow {
    const p = this.w.profiles.get(userId); const pf = this.w.portfolios.find((x) => x.userId === userId);
    return { userId, fullName: this.w.users.get(userId)!.fullName, headline: p?.headline ?? null, location: p?.location ?? null, education: p?.education ?? null, openToWork: p?.openToWork ?? true, skills: (this.w.skills.get(userId) ?? []).map((s) => ({ name: s.name, level: s.level, source: s.source })), portfolioSlug: pf?.isPublic ? pf.slug : null, certificateCount: this.w.certs.filter((c) => c.userId === userId).length, updatedAt: new Date(Date.UTC(2026, 0, 1) + (this.w.studentUpdated.get(userId) ?? 0)) };
  }
  private visible(userId: string) { return this.w.discoverable.has(userId) && !this.w.suspended.has(userId) && this.w.users.get(userId)?.active !== false; }
  async search(q: CandidateQuery, page: { skip: number; take: number }) {
    const needle = q.q?.toLowerCase();
    let rows = [...this.w.users.keys()].filter((id) => this.w.skills.has(id) || this.w.profiles.has(id) || this.w.discoverable.has(id)).filter((id) => this.visible(id)).map((id) => this.row(id)).filter((r) =>
      (!q.openToWork || r.openToWork) && (!q.location || (r.location ?? '').toLowerCase().includes(q.location.toLowerCase())) && (!q.education || (r.education ?? '').toLowerCase().includes(q.education.toLowerCase()))
      && (!needle || `${r.fullName} ${r.headline ?? ''} ${r.skills.map((s) => s.name).join(' ')}`.toLowerCase().includes(needle))
      && q.skills.every((name) => r.skills.some((s) => s.name.toLowerCase() === name.toLowerCase() && s.level >= (q.minLevel ?? 1) && (!q.assessedOnly || s.source === 'assessment'))));
    rows.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
    return { rows: rows.slice(page.skip, page.skip + page.take), total: rows.length };
  }
  async getCandidate(userId: string): Promise<CandidateDetail | null> {
    if (!this.visible(userId)) return null; const p = this.w.profiles.get(userId);
    return { ...this.row(userId), bio: p?.bio ?? null, githubUrl: p?.githubUrl ?? null, linkedinUrl: p?.linkedinUrl ?? null, certificates: this.w.certs.filter((c) => c.userId === userId) };
  }
  async ownListing(employerId: string, listingId: string) { const o = this.w.opps.find((x) => x.id === listingId && x.employerId === employerId); return o ? { id: o.id, title: o.title, skills: o.skills, status: o.status } : null; }
  async savedIds(employerId: string, ids: string[]) { return new Set(ids.filter((i) => this.w.savedCands.has(`${employerId}|${i}`))); }
  async setSaved(employerId: string, userId: string, saved: boolean, note: string | null) { const k = `${employerId}|${userId}`; if (saved) this.w.savedCands.set(k, { note, createdAt: new Date() }); else this.w.savedCands.delete(k); }
  async listSaved(employerId: string) { return [...this.w.savedCands.entries()].filter(([k]) => k.startsWith(`${employerId}|`)).map(([k, v]) => ({ k: k.split('|')[1], v })).filter((x) => this.visible(x.k)).map((x) => ({ ...this.row(x.k), note: x.v.note, savedAt: x.v.createdAt })); }
  async hasInviteSince(employerId: string, studentUserId: string, since: Date) { return this.w.invites.some((i) => i.employerId === employerId && i.studentUserId === studentUserId && i.createdAt >= since); }
  async countInvitesSince(employerId: string, since: Date) { return this.w.invites.filter((i) => i.employerId === employerId && i.createdAt >= since).length; }
  async createInvite(d: { employerId: string; studentUserId: string; opportunityId: string | null; listingTitle: string | null; message: string }) { const i: InviteRow = { id: this.w.id('i'), ...d, status: 'SENT', createdAt: new Date((this.w.clock ?? new Date()).getTime() + ++this.tick) }; this.w.invites.push(i); return i; }
  async listInvitesFor(studentUserId: string) { return this.w.invites.filter((i) => i.studentUserId === studentUserId).map((i) => { const e = [...this.w.employers.values()].find((x) => x.id === i.employerId)!; return { ...i, companyName: e.companyName, companyVerified: e.verified }; }); }
  async getInvite(id: string) { return this.w.invites.find((i) => i.id === id) ?? null; }
  async setInviteStatus(id: string, status: 'SEEN' | 'DISMISSED') { const i = this.w.invites.find((x) => x.id === id)!; i.status = status; }
  async notify(userId: string, n: { type: 'OPPORTUNITY'; title: string; body: string; link: string }) { this.w.notes.push({ userId, ...n }); }
}

import type { AssistantRepo, AssistantFacts, ListingFact, ConvRow, MsgRow } from '../services/aiAssistantService';
export class MemAssistantRepo implements AssistantRepo {
  facts_: Record<string, AssistantFacts | null> = {}; listings: ListingFact[] = []; courses: { slug: string; title: string }[] = []; assessments: string[] = [];
  convs: (ConvRow & { userId: string; messages: MsgRow[] })[] = []; private n = 0; now: Date | null = null;
  async facts(userId: string) { return this.facts_[userId] ?? null; }
  async openListings(limit: number) { return this.listings.slice(0, limit); }
  async catalog() { return { courses: this.courses, assessments: this.assessments }; }
  async listConversations(userId: string) { return this.convs.filter((c) => c.userId === userId).sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()).map(({ userId: _u, messages: _m, ...c }) => c); }
  async getConversation(userId: string, id: string) { const c = this.convs.find((x) => x.id === id && x.userId === userId); return c ? { ...c, messages: [...c.messages] } : null; }
  async createConversation(userId: string, title: string) { const c = { id: `c${++this.n}`, userId, title, createdAt: this.now ?? new Date(), updatedAt: this.now ?? new Date(), messages: [] as MsgRow[] }; this.convs.push(c); return { id: c.id, title, createdAt: c.createdAt, updatedAt: c.updatedAt }; }
  async addMessages(conversationId: string, msgs: { role: 'USER' | 'ASSISTANT'; content: string; source: 'LOCAL_FALLBACK' | 'PROVIDER' | null; providerError?: string | null }[]) { const c = this.convs.find((x) => x.id === conversationId)!; for (const m of msgs) c.messages.push({ id: `m${++this.n}`, ...m, providerError: m.providerError ?? null, createdAt: this.now ?? new Date() } as MsgRow & { providerError: string | null }); c.updatedAt = this.now ?? new Date(); }
  async deleteConversation(userId: string, id: string) { const i = this.convs.findIndex((c) => c.id === id && c.userId === userId); if (i < 0) return false; this.convs.splice(i, 1); return true; }
  async usage(since: Date) {
    const all = this.convs.flatMap((c) => c.messages.map((m) => ({ m, userId: c.userId }))).filter((x) => x.m.createdAt >= since);
    return { answers: all.filter((x) => x.m.role === 'ASSISTANT').map((x) => ({ source: x.m.source, providerError: (x.m as { providerError?: string | null }).providerError ?? null, createdAt: x.m.createdAt, userId: x.userId })), questions: all.filter((x) => x.m.role === 'USER').length };
  }
  async countUserMessagesSince(userId: string, since: Date) { return this.convs.filter((c) => c.userId === userId).flatMap((c) => c.messages).filter((m) => m.role === 'USER' && m.createdAt >= since).length; }
}

import type { AdminAssessment, AdminAssessmentSummary, AssessmentAdminRepo, AssessmentMeta, AStatus, QuestionWithId } from '../services/assessmentAdminService';
import type { AssessmentContent } from '../lib/assessmentSchema';
export class MemAssessmentAdminRepo implements AssessmentAdminRepo {
  rows: AdminAssessment[] = []; courses = new Set<string>(['web-development', 'python-programming']); private n = 0; deletedQuestionIds: string[] = [];
  async list(): Promise<AdminAssessmentSummary[]> { return this.rows.map((r) => ({ id: r.id, slug: r.slug, title: r.title, skill: r.skill, status: r.status, estimatedMinutes: r.estimatedMinutes, passMarkPercent: r.passMarkPercent, questionCount: r.questions.length, attemptCount: r.attemptCount, relatedCourseSlug: r.relatedCourseSlug })); }
  async get(id: string) { const r = this.rows.find((x) => x.id === id); return r ? structuredClone(r) : null; }
  async slugExists(slug: string) { return this.rows.some((r) => r.slug === slug); }
  async courseSlugs() { return this.courses; }
  async create(c: AssessmentContent) { const id = `a${++this.n}`; this.rows.push({ id, slug: c.slug, title: c.title, skill: c.skill, description: c.description, estimatedMinutes: c.estimatedMinutes, passMarkPercent: c.passMarkPercent, relatedCourseSlug: c.relatedCourseSlug, status: c.status, attemptCount: 0, questions: c.questions.map((q) => ({ ...q, id: `q${++this.n}` })) }); return id; }
  async update(id: string, meta: AssessmentMeta, questions: QuestionWithId[]) {
    const r = this.rows.find((x) => x.id === id)!; const mine = new Set(r.questions.map((q) => q.id)); const keep = new Set<string>();
    const next = questions.map((q) => { const known = q.id && mine.has(q.id) ? q.id : `q${++this.n}`; keep.add(known); const { id: _i, ...rest } = q; return { ...rest, id: known }; });
    this.deletedQuestionIds.push(...[...mine].filter((x) => !keep.has(x))); Object.assign(r, meta, { questions: next });
  }
  async setStatus(id: string, status: AStatus) { this.rows.find((x) => x.id === id)!.status = status; }
  async remove(id: string) { this.rows = this.rows.filter((x) => x.id !== id); }
}
