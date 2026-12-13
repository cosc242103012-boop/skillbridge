import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { progressPercent } from '../lib/dashboard';
import type { AssistantFacts, AssistantRepo, ConvRow, ListingFact, MsgRow } from '../services/aiAssistantService';

const conv = (c: { id: string; title: string | null; createdAt: Date; updatedAt: Date }): ConvRow => ({ id: c.id, title: c.title, createdAt: c.createdAt, updatedAt: c.updatedAt });
const published = (courseId: string): Prisma.LessonWhereInput => ({ module: { courseId, status: 'PUBLISHED' } });

export const prismaAssistantRepo: AssistantRepo = {
  async facts(userId): Promise<AssistantFacts | null> {
    const u = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        fullName: true, studentProfile: { select: { skills: { select: { level: true, source: true, skill: { select: { name: true } } } } } },
        enrollments: { select: { courseId: true, status: true, course: { select: { slug: true, title: true } } } },
        portfolio: { select: { slug: true, title: true, about: true, isPublic: true, projects: { where: { hiddenByAdmin: false }, select: { imageUrl: true, liveUrl: true, repoUrl: true } } } },
        _count: { select: { applications: true, certificates: { where: { revokedAt: null } } } },
      },
    });
    if (!u) return null;
    const enrollments = await Promise.all(u.enrollments.map(async (e) => {
      const [total, done] = await Promise.all([prisma.lesson.count({ where: published(e.courseId) }), prisma.lessonProgress.count({ where: { userId, lesson: published(e.courseId) } })]);
      return { slug: e.course.slug, title: e.course.title, status: e.status, progressPercent: progressPercent(done, total) }; // share of published lessons completed
    }));
    return { fullName: u.fullName, skills: (u.studentProfile?.skills ?? []).map((s) => ({ name: s.skill.name, level: s.level, source: s.source })), enrollments, certificates: u._count.certificates, applications: u._count.applications, portfolio: u.portfolio };
  },
  async openListings(limit): Promise<ListingFact[]> {
    const rows = await prisma.opportunity.findMany({ where: { status: 'OPEN', moderation: 'CLEAR', OR: [{ deadline: null }, { deadline: { gte: new Date() } }] }, orderBy: { createdAt: 'desc' }, take: limit, include: { skills: { include: { skill: { select: { name: true } } } }, employer: { select: { companyName: true } } } });
    return rows.map((o) => ({ id: o.id, title: o.title, company: o.employer.companyName, type: o.type, skills: o.skills.map((s) => s.skill.name) }));
  },
  async catalog() {
    const [courses, assessments] = await Promise.all([prisma.course.findMany({ where: { status: 'PUBLISHED' }, select: { slug: true, title: true } }), prisma.assessment.findMany({ where: { status: 'PUBLISHED', courseId: null, slug: { not: null } }, select: { slug: true } })]);
    return { courses, assessments: assessments.map((a) => a.slug!).filter(Boolean) };
  },
  async listConversations(userId) { return (await prisma.aiConversation.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' }, take: 30 })).map(conv); },
  async getConversation(userId, id) {
    const c = await prisma.aiConversation.findFirst({ where: { id, userId }, include: { messages: { orderBy: { createdAt: 'asc' } } } }); // scoped to the owner: another student's id finds nothing
    return c && { ...conv(c), messages: c.messages.map((m): MsgRow => ({ id: m.id, role: m.role, content: m.content, source: m.source, createdAt: m.createdAt })) };
  },
  async createConversation(userId, title) { return conv(await prisma.aiConversation.create({ data: { userId, title } })); },
  async addMessages(conversationId, msgs) {
    await prisma.$transaction([
      // createdAt is nudged by a millisecond per message so a question and its answer keep their order
      ...msgs.map((m, i) => prisma.aiMessage.create({ data: { conversationId, role: m.role, content: m.content, source: m.source, createdAt: new Date(Date.now() + i), providerError: m.providerError ?? null } })),
      prisma.aiConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } }),
    ]);
  },
  async deleteConversation(userId, id) { return (await prisma.aiConversation.deleteMany({ where: { id, userId } })).count > 0; },
  async usage(since) {
    const [rows, questions] = await Promise.all([
      prisma.aiMessage.findMany({ where: { role: 'ASSISTANT', createdAt: { gte: since } }, orderBy: { createdAt: 'desc' }, take: 20_000, select: { source: true, providerError: true, createdAt: true, conversation: { select: { userId: true } } } }), // capped so a very busy week cannot load the whole table
      prisma.aiMessage.count({ where: { role: 'USER', createdAt: { gte: since } } }),
    ]);
    return { answers: rows.map((r) => ({ source: r.source, providerError: r.providerError, createdAt: r.createdAt, userId: r.conversation.userId })), questions };
  },
  countUserMessagesSince: (userId, since) => prisma.aiMessage.count({ where: { role: 'USER', createdAt: { gte: since }, conversation: { userId } } }),
};
