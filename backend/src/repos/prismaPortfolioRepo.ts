import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import type { PortfolioRepo, PortfolioRow, ProjectRow, ShowcaseRow } from '../services/portfolioService';

const isUnique = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
const visibleProject: Prisma.PortfolioProjectWhereInput = { hiddenByAdmin: false, portfolio: { isPublic: true, user: { status: 'ACTIVE' } } };

export const prismaPortfolioRepo: PortfolioRepo = {
  userInfo: async (userId) => { const u = await prisma.user.findUnique({ where: { id: userId }, select: { fullName: true, avatarUrl: true, status: true } }); return u && { fullName: u.fullName, avatarUrl: u.avatarUrl, active: u.status === 'ACTIVE' }; },
  findByUser: (userId) => prisma.portfolio.findUnique({ where: { userId } }) as Promise<PortfolioRow | null>,
  findBySlug: (slug) => prisma.portfolio.findUnique({ where: { slug } }) as Promise<PortfolioRow | null>,
  async takenSlugs(prefix) { return (await prisma.portfolio.findMany({ where: { slug: { startsWith: prefix } }, select: { slug: true }, take: 500 })).map((r) => r.slug); },
  async create(userId, d) { try { return (await prisma.portfolio.create({ data: { userId, ...d } })) as PortfolioRow; } catch (e) { if (isUnique(e)) return null; throw e; } },
  async update(id, patch) { try { return (await prisma.portfolio.update({ where: { id }, data: patch })) as PortfolioRow; } catch (e) { if (isUnique(e)) return null; throw e; } },

  listProjects: (portfolioId) => prisma.portfolioProject.findMany({ where: { portfolioId }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }) as Promise<ProjectRow[]>,
  getProject: (id) => prisma.portfolioProject.findUnique({ where: { id } }) as Promise<ProjectRow | null>,
  createProject: (portfolioId, d) => prisma.portfolioProject.create({ data: { portfolioId, ...d } }) as Promise<ProjectRow>,
  updateProject: (id, patch) => prisma.portfolioProject.update({ where: { id }, data: patch }) as Promise<ProjectRow>,
  async deleteProject(id) { await prisma.portfolioProject.delete({ where: { id } }); },

  profile: (userId) => prisma.studentProfile.findUnique({ where: { userId }, select: { headline: true, bio: true, location: true, education: true, githubUrl: true, linkedinUrl: true, openToWork: true } }),
  async skills(userId) {
    const rows = await prisma.studentSkill.findMany({ where: { studentProfile: { userId } }, include: { skill: { select: { name: true } } } });
    return rows.map((r) => ({ name: r.skill.name, level: r.level, source: r.source, scorePercent: r.scorePercent })).sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
  },
  async applySkills(userId, upserts, removeNames) {
    await prisma.$transaction(async (tx) => {
      const profile = await tx.studentProfile.upsert({ where: { userId }, create: { userId }, update: {}, select: { id: true } });
      if (removeNames.length) await tx.studentSkill.deleteMany({ where: { studentProfileId: profile.id, source: 'self', skill: { name: { in: removeNames } } } }); // assessment-earned skills are never removed here
      for (const u of upserts) {
        let skill = await tx.skill.findFirst({ where: { name: { equals: u.name, mode: 'insensitive' } }, select: { id: true } });
        if (!skill) skill = await tx.skill.create({ data: { name: u.name }, select: { id: true } });
        await tx.studentSkill.upsert({
          where: { studentProfileId_skillId: { studentProfileId: profile.id, skillId: skill.id } },
          create: { studentProfileId: profile.id, skillId: skill.id, level: u.level, source: 'self' }, update: { level: u.level },
        });
      }
    });
  },
  certificates: (userId) => prisma.certificate.findMany({ where: { userId, revokedAt: null }, orderBy: { issuedAt: 'desc' }, select: { certificateNo: true, courseTitle: true, issuedAt: true } }),
  async submissions(userId) {
    const rows = await prisma.projectSubmission.findMany({ where: { userId }, orderBy: { submittedAt: 'desc' }, include: { project: { select: { title: true, brief: true, course: { select: { title: true } } } } } });
    return rows.map((r) => ({ id: r.id, url: r.url, notes: r.notes, submittedAt: r.submittedAt, projectTitle: r.project.title, projectBrief: r.project.brief, courseTitle: r.project.course.title }));
  },
  async employerHasSharedApplication(employerUserId, ownerUserId) {
    return (await prisma.application.count({ where: { userId: ownerUserId, sharePortfolio: true, status: { not: 'WITHDRAWN' }, opportunity: { employer: { userId: employerUserId } } } })) > 0;
  },

  async showcase(q, page) {
    const where: Prisma.PortfolioProjectWhereInput = { ...visibleProject, ...(q.tech && { techStack: { has: q.tech } }),
      ...(q.q && { OR: [{ title: { contains: q.q, mode: 'insensitive' } }, { description: { contains: q.q, mode: 'insensitive' } }, { portfolio: { user: { fullName: { contains: q.q, mode: 'insensitive' } } } }] }) };
    const [rows, total] = await Promise.all([
      prisma.portfolioProject.findMany({ where, orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }], skip: page.skip, take: page.take, include: { portfolio: { select: { slug: true, user: { select: { fullName: true } } } } } }),
      prisma.portfolioProject.count({ where }),
    ]);
    return { rows: rows.map(({ portfolio, ...p }): ShowcaseRow => ({ ...(p as unknown as ProjectRow), ownerName: portfolio.user.fullName, ownerSlug: portfolio.slug })), total };
  },
  async techFacets() {
    const rows = await prisma.portfolioProject.findMany({ where: visibleProject, select: { techStack: true }, take: 500 });
    const count = new Map<string, { name: string; n: number }>();
    for (const r of rows) for (const t of r.techStack) { const k = t.toLowerCase(); const c = count.get(k) ?? { name: t, n: 0 }; c.n++; count.set(k, c); }
    return [...count.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, 14).map((c) => c.name);
  },
};
