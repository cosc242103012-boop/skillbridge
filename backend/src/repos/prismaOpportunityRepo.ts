import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import type { OpportunityQuery } from '../lib/opportunitySchema';
import type { AppRow, Applicant, NewOpp, OppRow, OpportunityRepo } from '../services/opportunityService';

const include = {
  skills: { include: { skill: { select: { name: true } } } },
  employer: { select: { id: true, userId: true, companyName: true, verified: true, logoUrl: true, website: true, location: true, industry: true } },
} satisfies Prisma.OpportunityInclude;
type Raw = Prisma.OpportunityGetPayload<{ include: typeof include }>;
const toOpp = (r: Raw): OppRow => ({ ...r, skills: r.skills.map((s) => s.skill.name).sort((a, b) => a.localeCompare(b)) } as unknown as OppRow);

// Skill names are matched ignoring case so "react" and "React" never become two skills.
async function skillIds(tx: Prisma.TransactionClient, names: string[]): Promise<string[]> {
  const ids: string[] = [];
  for (const name of names) {
    const found = await tx.skill.findFirst({ where: { name: { equals: name, mode: 'insensitive' } }, select: { id: true } });
    if (found) { ids.push(found.id); continue; }
    try { ids.push((await tx.skill.create({ data: { name }, select: { id: true } })).id); }
    catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') { const again = await tx.skill.findFirst({ where: { name: { equals: name, mode: 'insensitive' } }, select: { id: true } }); if (again) { ids.push(again.id); continue; } }
      throw e;
    }
  }
  return [...new Set(ids)];
}

function whereFor(q: OpportunityQuery, now: Date): Prisma.OpportunityWhereInput {
  const and: Prisma.OpportunityWhereInput[] = [{ OR: [{ deadline: null }, { deadline: { gte: now } }] }];
  if (q.q) and.push({ OR: [
    { title: { contains: q.q, mode: 'insensitive' } }, { description: { contains: q.q, mode: 'insensitive' } }, { category: { contains: q.q, mode: 'insensitive' } },
    { employer: { companyName: { contains: q.q, mode: 'insensitive' } } }, { skills: { some: { skill: { name: { contains: q.q, mode: 'insensitive' } } } } },
  ] });
  if (q.skill) and.push({ skills: { some: { skill: { name: { equals: q.skill, mode: 'insensitive' } } } } });
  return {
    status: 'OPEN', moderation: 'CLEAR', AND: and, ...(q.type && { type: q.type }), ...(q.workMode && { workMode: q.workMode }),
    ...(q.category && { category: { equals: q.category, mode: 'insensitive' } }), ...(q.location && { location: { contains: q.location, mode: 'insensitive' } }),
  };
}

const appRow = (a: { id: string; opportunityId: string; userId: string; coverLetter: string | null; status: string; employerNote: string | null; sharePortfolio: boolean; statusUpdatedAt: Date; appliedAt: Date }): AppRow => ({ id: a.id, opportunityId: a.opportunityId, userId: a.userId, coverLetter: a.coverLetter, status: a.status as AppRow['status'], employerNote: a.employerNote, sharePortfolio: a.sharePortfolio, statusUpdatedAt: a.statusUpdatedAt, appliedAt: a.appliedAt });

export const prismaOpportunityRepo: OpportunityRepo = {
  employerForUser: (userId) => prisma.employerProfile.findUnique({ where: { userId }, select: { id: true, userId: true, companyName: true, verified: true } }),

  async search(q, now, page) {
    const where = whereFor(q, now);
    const orderBy: Prisma.OpportunityOrderByWithRelationInput[] = q.sort === 'deadline' ? [{ deadline: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }] : [{ createdAt: 'desc' }];
    const [rows, total] = await Promise.all([prisma.opportunity.findMany({ where, orderBy, skip: page.skip, take: page.take, include }), prisma.opportunity.count({ where })]);
    return { rows: rows.map(toOpp), total };
  },
  async categories(now) {
    const rows = await prisma.opportunity.findMany({ where: { status: 'OPEN', moderation: 'CLEAR', OR: [{ deadline: null }, { deadline: { gte: now } }] }, select: { category: true }, distinct: ['category'], orderBy: { category: 'asc' } });
    return rows.map((r) => r.category);
  },
  async findById(id) { const r = await prisma.opportunity.findUnique({ where: { id }, include }); return r ? toOpp(r) : null; },
  async listByEmployer(employerId) {
    const rows = await prisma.opportunity.findMany({ where: { employerId }, include: { ...include, _count: { select: { applications: true } } } });
    return rows.map((r) => ({ ...toOpp(r), applicationCount: r._count.applications }));
  },
  countOpenByEmployer: (employerId) => prisma.opportunity.count({ where: { employerId, status: 'OPEN' } }),

  create: (employerId, d: NewOpp) => prisma.$transaction(async (tx) => {
    const { skills, ...rest } = d; const ids = await skillIds(tx, skills);
    const r = await tx.opportunity.create({ data: { ...rest, employerId, skills: { create: ids.map((skillId) => ({ skillId })) } }, include });
    return toOpp(r);
  }),
  update: (id, d) => prisma.$transaction(async (tx) => {
    const { skills, ...rest } = d;
    if (skills !== undefined) { const ids = await skillIds(tx, skills); await tx.opportunitySkill.deleteMany({ where: { opportunityId: id } }); await tx.opportunitySkill.createMany({ data: ids.map((skillId) => ({ opportunityId: id, skillId })) }); }
    return toOpp(await tx.opportunity.update({ where: { id }, data: rest, include }));
  }),
  async remove(id) { await prisma.opportunity.delete({ where: { id } }); },
  applicationCountFor: (opportunityId) => prisma.application.count({ where: { opportunityId } }),

  async studentSkills(userId) {
    const rows = await prisma.studentSkill.findMany({ where: { studentProfile: { userId } }, select: { skill: { select: { name: true } } } });
    return rows.map((r) => r.skill.name);
  },
  async userName(userId) { return (await prisma.user.findUnique({ where: { id: userId }, select: { fullName: true } }))?.fullName ?? 'A student'; },
  portfolioInfo: (userId) => prisma.portfolio.findUnique({ where: { userId }, select: { slug: true, isPublic: true } }),

  async findApplication(opportunityId, userId) { const a = await prisma.application.findUnique({ where: { opportunityId_userId: { opportunityId, userId } } }); return a && appRow(a); },
  async getApplication(id) { const a = await prisma.application.findUnique({ where: { id }, include: { opportunity: { include } } }); return a && { ...appRow(a), opportunity: toOpp(a.opportunity) }; },
  // The unique (opportunityId, userId) index is what actually prevents a double application.
  async createApplication(d) {
    try { return { rec: appRow(await prisma.application.create({ data: d })), created: true }; }
    catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const a = await prisma.application.findUnique({ where: { opportunityId_userId: { opportunityId: d.opportunityId, userId: d.userId } } });
        if (a) return { rec: appRow(a), created: false };
      }
      throw e;
    }
  },
  async updateApplication(id, patch) { return appRow(await prisma.application.update({ where: { id }, data: patch })); },
  async listApplicationsByUser(userId) {
    const rows = await prisma.application.findMany({ where: { userId }, include: { opportunity: { include } }, orderBy: { appliedAt: 'desc' } });
    return rows.map((a) => ({ ...appRow(a), opportunity: toOpp(a.opportunity) }));
  },
  async listApplicants(opportunityId) {
    const rows = await prisma.application.findMany({
      where: { opportunityId }, orderBy: { appliedAt: 'desc' },
      include: { user: { select: { id: true, fullName: true, email: true, portfolio: { select: { slug: true, isPublic: true } }, studentProfile: { include: { skills: { include: { skill: { select: { name: true } } } } } } } } },
    });
    return rows.map((a): AppRow & { applicant: Applicant } => {
      const sp = a.user.studentProfile;
      return { ...appRow(a), applicant: {
        userId: a.user.id, fullName: a.user.fullName, email: a.user.email, headline: sp?.headline ?? null, location: sp?.location ?? null, education: sp?.education ?? null,
        githubUrl: sp?.githubUrl ?? null, linkedinUrl: sp?.linkedinUrl ?? null, openToWork: sp?.openToWork ?? false,
        skills: (sp?.skills ?? []).map((s) => ({ name: s.skill.name, level: s.level })).sort((x, y) => y.level - x.level), portfolio: a.user.portfolio,
      } };
    });
  },

  async setSaved(userId, opportunityId, saved) {
    if (saved) await prisma.savedOpportunity.upsert({ where: { userId_opportunityId: { userId, opportunityId } }, create: { userId, opportunityId }, update: {} });
    else await prisma.savedOpportunity.deleteMany({ where: { userId, opportunityId } });
  },
  async savedIds(userId, ids) { if (!ids.length) return new Set<string>(); const rows = await prisma.savedOpportunity.findMany({ where: { userId, opportunityId: { in: ids } }, select: { opportunityId: true } }); return new Set(rows.map((r) => r.opportunityId)); },
  async listSaved(userId) { const rows = await prisma.savedOpportunity.findMany({ where: { userId }, orderBy: { savedAt: 'desc' }, include: { opportunity: { include } } }); return rows.map((r) => toOpp(r.opportunity)); },
  async notify(userId, n) { await prisma.notification.create({ data: { userId, type: n.type, title: n.title, body: n.body, link: n.link } }); },
};
