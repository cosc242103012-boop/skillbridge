import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import type { AdminListingQuery } from '../lib/moderationSchema';
import type { ModListing, ModerationRepo } from '../services/moderationService';

const include = { employer: { select: { userId: true, companyName: true, verified: true, user: { select: { email: true } } } } } satisfies Prisma.OpportunityInclude;
type Raw = Prisma.OpportunityGetPayload<{ include: typeof include }>;
const toListing = (o: Raw): ModListing => ({
  id: o.id, employerId: o.employerId, employerUserId: o.employer.userId, title: o.title, type: o.type, category: o.category, location: o.location, description: o.description, status: o.status,
  moderation: o.moderation, moderationNote: o.moderationNote, moderatedAt: o.moderatedAt, createdAt: o.createdAt, company: { name: o.employer.companyName, verified: o.employer.verified, email: o.employer.user.email },
});

export const prismaModerationRepo: ModerationRepo = {
  async findListing(id) { const o = await prisma.opportunity.findUnique({ where: { id }, include }); return o && toListing(o); },
  async listListings(q: AdminListingQuery) {
    const where: Prisma.OpportunityWhereInput = {
      ...(q.type && { type: q.type }), ...(q.status && { status: q.status }), ...(q.moderation && { moderation: q.moderation }),
      ...(q.reported === true && { reports: { some: { status: 'OPEN' } } }), ...(q.reported === false && { reports: { none: { status: 'OPEN' } } }),
      ...(q.q && { OR: [{ title: { contains: q.q, mode: 'insensitive' } }, { employer: { companyName: { contains: q.q, mode: 'insensitive' } } }] }),
    };
    // Reported listings are ordered by their total report count; the "open" count shown per row is exact. (An ordering by open reports only is not expressible in Prisma.)
    const orderBy: Prisma.OpportunityOrderByWithRelationInput[] = q.reported ? [{ reports: { _count: 'desc' } }, { createdAt: 'desc' }] : [{ createdAt: 'desc' }];
    const [rows, total] = await Promise.all([
      prisma.opportunity.findMany({ where, orderBy, skip: (q.page - 1) * q.pageSize, take: q.pageSize, include: { ...include, _count: { select: { applications: true, reports: { where: { status: 'OPEN' } } } } } }),
      prisma.opportunity.count({ where }),
    ]);
    return { rows: rows.map((o) => ({ ...toListing(o), openReports: o._count.reports, applicationCount: o._count.applications })), total };
  },
  async createReport(d) {
    try { await prisma.listingReport.create({ data: d as Prisma.ListingReportUncheckedCreateInput }); return { created: true }; }
    catch (e) { if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return { created: false }; throw e; } // the unique (listing, reporter) index
  },
  countReportsBy: (reporterId, since) => prisma.listingReport.count({ where: { reporterId, createdAt: { gte: since } } }),
  openReportCount: (opportunityId) => prisma.listingReport.count({ where: { opportunityId, status: 'OPEN' } }),
  async listReports(opportunityId) {
    const rows = await prisma.listingReport.findMany({ where: { opportunityId }, orderBy: { createdAt: 'desc' }, include: { reporter: { select: { fullName: true } } } });
    return rows.map((r) => ({ id: r.id, opportunityId, reporterName: r.reporter.fullName, reason: r.reason, details: r.details, status: r.status, createdAt: r.createdAt }));
  },
  async resolveOpenReports(opportunityId, status, adminId, now) { return (await prisma.listingReport.updateMany({ where: { opportunityId, status: 'OPEN' }, data: { status, resolvedAt: now, resolvedById: adminId } })).count; },
  async moderate(id, patch) { await prisma.opportunity.update({ where: { id }, data: patch }); },
  async adminIds() { return (await prisma.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE' }, select: { id: true } })).map((u) => u.id); },
  async notify(userId, n) { await prisma.notification.create({ data: { userId, type: n.type, title: n.title, body: n.body, link: n.link } }); },
};
