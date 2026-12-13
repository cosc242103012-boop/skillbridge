import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import type { EmployerFacts, EmployerSummary, VerificationRepo, VerificationRow } from '../services/employerVerificationService';

const AUDIT = '[admin] '; // rows written by an admin action (direct grant or revocation) carry this prefix; they are history, not requests
const sel = { id: true, userId: true, companyName: true, website: true, description: true, verified: true, user: { select: { email: true, fullName: true } } } satisfies Prisma.EmployerProfileSelect;
type Raw = Prisma.EmployerProfileGetPayload<{ select: typeof sel }>;
const facts = (e: Raw): EmployerFacts => ({ id: e.id, userId: e.userId, companyName: e.companyName, website: e.website, description: e.description, verified: e.verified, email: e.user.email, fullName: e.user.fullName });
const row = (v: { id: string; employerId: string; status: string; companyName: string; website: string | null; message: string; reviewNote: string | null; reviewedAt: Date | null; createdAt: Date }): VerificationRow => ({ id: v.id, employerId: v.employerId, status: v.status as VerificationRow['status'], companyName: v.companyName, website: v.website, message: v.message, reviewNote: v.reviewNote, reviewedAt: v.reviewedAt, createdAt: v.createdAt });
const notAudit: Prisma.EmployerVerificationWhereInput = { NOT: { message: { startsWith: AUDIT } } };
const isUnique = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

export const prismaVerificationRepo: VerificationRepo = {
  async employerByUser(userId) { const e = await prisma.employerProfile.findUnique({ where: { userId }, select: sel }); return e && facts(e); },
  async employerById(id) { const e = await prisma.employerProfile.findUnique({ where: { id }, select: sel }); return e && facts(e); },
  async latestRequest(employerId) { const v = await prisma.employerVerification.findFirst({ where: { employerId }, orderBy: { createdAt: 'desc' } }); return v && row(v); },
  countSubmissionsSince: (employerId, since) => prisma.employerVerification.count({ where: { employerId, createdAt: { gte: since }, status: { not: 'REVOKED' }, ...notAudit } }),
  async createPending(employerId, d) {
    try { return row(await prisma.employerVerification.create({ data: { employerId, pendingKey: employerId, ...d } })); } // pendingKey is unique: a second open request fails here even under a race
    catch (e) { if (isUnique(e)) return null; throw e; }
  },
  async listRequests(q) {
    const where: Prisma.EmployerVerificationWhereInput = { ...notAudit, ...(q.status && { status: q.status }), ...(q.q && { employer: { companyName: { contains: q.q, mode: 'insensitive' } } }) };
    const [rows, total] = await Promise.all([prisma.employerVerification.findMany({ where, orderBy: { createdAt: 'asc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, include: { employer: { select: sel } } }), prisma.employerVerification.count({ where })]);
    return { rows: rows.map((r) => ({ ...row(r), employer: facts(r.employer) })), total }; // oldest first: the queue is worked in order
  },
  async getRequest(id) { const r = await prisma.employerVerification.findUnique({ where: { id }, include: { employer: { select: sel } } }); return r && { ...row(r), employer: facts(r.employer) }; },
  decide: (id, d) => prisma.$transaction(async (tx) => {
    const res = await tx.employerVerification.updateMany({ where: { id, status: 'PENDING' }, data: { status: d.status, pendingKey: null, reviewNote: d.note, reviewedById: d.adminId, reviewedAt: d.now } });
    if (res.count === 0) return null; // someone else decided first
    const v = await tx.employerVerification.findUniqueOrThrow({ where: { id } });
    if (d.status === 'APPROVED') await tx.employerProfile.update({ where: { id: v.employerId }, data: { verified: true } });
    return row(v);
  }),
  async setBadge(employerId, d) {
    await prisma.$transaction(async (tx) => {
      const e = await tx.employerProfile.update({ where: { id: employerId }, data: { verified: d.verified }, select: { companyName: true, website: true } });
      await tx.employerVerification.create({ data: { employerId, status: d.verified ? 'APPROVED' : 'REVOKED', companyName: e.companyName, website: e.website, message: `${AUDIT}${d.note}`, reviewNote: d.note, reviewedById: d.adminId, reviewedAt: d.now } });
    });
  },
  async updateProfile(employerId, data, resetVerified) { return facts(await prisma.employerProfile.update({ where: { id: employerId }, data: { ...data, ...(resetVerified && { verified: false }) }, select: sel })); },
  async listEmployers(q) {
    const where: Prisma.EmployerProfileWhereInput = { ...(q.verified !== undefined && { verified: q.verified }), ...(q.q && { OR: [{ companyName: { contains: q.q, mode: 'insensitive' } }, { user: { email: { contains: q.q, mode: 'insensitive' } } }] }) };
    const [rows, total] = await Promise.all([
      prisma.employerProfile.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, select: { ...sel, createdAt: true, user: { select: { email: true, fullName: true, status: true } }, _count: { select: { opportunities: true } }, verifications: { where: { status: 'PENDING' }, select: { id: true }, take: 1 } } }),
      prisma.employerProfile.count({ where }),
    ]);
    return { rows: rows.map((e): EmployerSummary => ({ id: e.id, companyName: e.companyName, website: e.website, verified: e.verified, email: e.user.email, fullName: e.user.fullName, userStatus: e.user.status, listingCount: e._count.opportunities, hasPending: e.verifications.length > 0, createdAt: e.createdAt })), total };
  },
  async adminIds() { return (await prisma.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE' }, select: { id: true } })).map((u) => u.id); },
  async notify(userId, n) { await prisma.notification.create({ data: { userId, type: n.type, title: n.title, body: n.body, link: n.link } }); },
};
