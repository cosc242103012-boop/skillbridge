import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { indexKnowledge, loadKnowledge } from '../lib/careerKnowledge';
import type { CandidateQuery } from '../lib/candidateSchema';
import type { CandidateDetail, CandidateRepo, CandidateRow, InviteRow } from '../services/candidateService';

const ix = indexKnowledge(loadKnowledge());
const include = {
  skills: { include: { skill: { select: { name: true } } } },
  user: { select: { id: true, fullName: true, portfolio: { select: { slug: true, isPublic: true } }, _count: { select: { certificates: { where: { revokedAt: null } } } } } },
} satisfies Prisma.StudentProfileInclude;
type Raw = Prisma.StudentProfileGetPayload<{ include: typeof include }>;
const toRow = (p: Raw): CandidateRow => ({
  userId: p.userId, fullName: p.user.fullName, headline: p.headline, location: p.location, education: p.education, openToWork: p.openToWork,
  skills: p.skills.map((s) => ({ name: s.skill.name, level: s.level, source: s.source })).sort((a, b) => b.level - a.level || a.name.localeCompare(b.name)),
  portfolioSlug: p.user.portfolio?.isPublic ? p.user.portfolio.slug : null, certificateCount: p.user._count.certificates, updatedAt: p.updatedAt,
});
// Consent and account state are part of EVERY query that reads a student, so no code path can return a student who has not opted in.
const visible: Prisma.StudentProfileWhereInput = { discoverable: true, user: { status: 'ACTIVE' } };
const inviteRow = (i: { id: string; employerId: string; studentUserId: string; opportunityId: string | null; listingTitle: string | null; message: string; status: string; createdAt: Date }): InviteRow => ({ ...i, status: i.status as InviteRow['status'] });

export const prismaCandidateRepo: CandidateRepo = {
  employerForUser: (userId) => prisma.employerProfile.findUnique({ where: { userId }, select: { id: true, userId: true, companyName: true, verified: true } }),

  async search(q: CandidateQuery, page) {
    const and: Prisma.StudentProfileWhereInput[] = [visible];
    if (q.openToWork) and.push({ openToWork: true });
    if (q.location) and.push({ location: { contains: q.location, mode: 'insensitive' } });
    if (q.education) and.push({ education: { contains: q.education, mode: 'insensitive' } });
    if (q.q) and.push({ OR: [{ headline: { contains: q.q, mode: 'insensitive' } }, { user: { fullName: { contains: q.q, mode: 'insensitive' } } }, { skills: { some: { skill: { name: { contains: q.q, mode: 'insensitive' } } } } }] });
    for (const name of q.skills) { // every requested skill is required, in any known spelling ("HTML" also finds "HTML & CSS")
      and.push({ skills: { some: { skill: { name: { in: ix.variants(name), mode: 'insensitive' } }, ...(q.minLevel && { level: { gte: q.minLevel } }), ...(q.assessedOnly && { source: 'assessment' }) } } });
    }
    const where: Prisma.StudentProfileWhereInput = { AND: and };
    const [rows, total] = await Promise.all([prisma.studentProfile.findMany({ where, orderBy: { updatedAt: 'desc' }, skip: page.skip, take: page.take, include }), prisma.studentProfile.count({ where })]);
    return { rows: rows.map(toRow), total };
  },
  async getCandidate(userId): Promise<CandidateDetail | null> {
    const p = await prisma.studentProfile.findFirst({ where: { userId, ...visible }, include });
    if (!p) return null;
    const certificates = await prisma.certificate.findMany({ where: { userId, revokedAt: null }, orderBy: { issuedAt: 'desc' }, select: { certificateNo: true, courseTitle: true, issuedAt: true } });
    return { ...toRow(p), bio: p.bio, githubUrl: p.githubUrl, linkedinUrl: p.linkedinUrl, certificates };
  },
  async ownListing(employerId, listingId) {
    const o = await prisma.opportunity.findFirst({ where: { id: listingId, employerId }, include: { skills: { include: { skill: { select: { name: true } } } } } });
    return o && { id: o.id, title: o.title, skills: o.skills.map((s) => s.skill.name), status: o.status };
  },

  async savedIds(employerId, userIds) { if (!userIds.length) return new Set<string>(); return new Set((await prisma.savedCandidate.findMany({ where: { employerId, studentUserId: { in: userIds } }, select: { studentUserId: true } })).map((r) => r.studentUserId)); },
  async setSaved(employerId, userId, saved, note) {
    if (saved) await prisma.savedCandidate.upsert({ where: { employerId_studentUserId: { employerId, studentUserId: userId } }, create: { employerId, studentUserId: userId, note }, update: { note } });
    else await prisma.savedCandidate.deleteMany({ where: { employerId, studentUserId: userId } });
  },
  async listSaved(employerId) {
    const saved = await prisma.savedCandidate.findMany({ where: { employerId }, orderBy: { createdAt: 'desc' } });
    if (!saved.length) return [];
    const profiles = await prisma.studentProfile.findMany({ where: { AND: [visible, { userId: { in: saved.map((s) => s.studentUserId) } }] }, include }); // students who withdrew consent drop out here
    const byUser = new Map(profiles.map((p) => [p.userId, p]));
    return saved.flatMap((s) => { const p = byUser.get(s.studentUserId); return p ? [{ ...toRow(p), note: s.note, savedAt: s.createdAt }] : []; });
  },

  async hasInviteSince(employerId, studentUserId, since) { return (await prisma.candidateInvite.count({ where: { employerId, studentUserId, createdAt: { gte: since } } })) > 0; },
  countInvitesSince: (employerId, since) => prisma.candidateInvite.count({ where: { employerId, createdAt: { gte: since } } }),
  async createInvite(d) { return inviteRow(await prisma.candidateInvite.create({ data: d })); },
  async listInvitesFor(studentUserId) {
    const rows = await prisma.candidateInvite.findMany({ where: { studentUserId }, orderBy: { createdAt: 'desc' }, take: 100, include: { employer: { select: { companyName: true, verified: true } } } });
    return rows.map((r) => ({ ...inviteRow(r), companyName: r.employer.companyName, companyVerified: r.employer.verified }));
  },
  async getInvite(id) { const i = await prisma.candidateInvite.findUnique({ where: { id } }); return i && inviteRow(i); },
  async setInviteStatus(id, status) { await prisma.candidateInvite.update({ where: { id }, data: { status } }); },
  async notify(userId, n) { await prisma.notification.create({ data: { userId, type: n.type, title: n.title, body: n.body, link: n.link } }); },
};
