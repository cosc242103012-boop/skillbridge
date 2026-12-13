import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import type { CertificateRec, CertificateRepo } from '../services/certificateService';

export const prismaCertificateRepo: CertificateRepo = {
  findByUserCourse: (userId, courseId) => prisma.certificate.findUnique({ where: { userId_courseId: { userId, courseId } } }) as Promise<CertificateRec | null>,
  findByNo: (certificateNo) => prisma.certificate.findUnique({ where: { certificateNo } }) as Promise<CertificateRec | null>,
  findById: (id) => prisma.certificate.findUnique({ where: { id } }) as Promise<CertificateRec | null>,

  // The database enforces both uniqueness rules, so two requests at once can never create two certificates.
  async create(c) {
    try { return { rec: (await prisma.certificate.create({ data: c })) as CertificateRec, created: true }; }
    catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const existing = await prisma.certificate.findUnique({ where: { userId_courseId: { userId: c.userId, courseId: c.courseId } } });
        return existing ? { rec: existing as CertificateRec, created: false } : null; // null means the number was taken: try another
      }
      throw e;
    }
  },

  async context(userId, courseId) {
    const [u, c] = await Promise.all([prisma.user.findUnique({ where: { id: userId }, select: { fullName: true } }), prisma.course.findUnique({ where: { id: courseId }, select: { title: true, estimatedHours: true } })]);
    return u && c ? { studentName: u.fullName, courseTitle: c.title, courseHours: c.estimatedHours } : null;
  },
  async bestFinalScore(userId, courseId) {
    const r = await prisma.quizAttempt.aggregate({ where: { userId, assessment: { courseId, isFinalExam: true } }, _max: { scorePercent: true } });
    return r._max.scorePercent ?? null;
  },
  listForUser: (userId) => prisma.certificate.findMany({ where: { userId }, orderBy: { issuedAt: 'desc' } }) as Promise<CertificateRec[]>,
  async completedWithoutCertificate(userId) {
    const [done, certs] = await Promise.all([
      prisma.enrollment.findMany({ where: { userId, status: 'COMPLETED' }, include: { course: { select: { id: true, slug: true, title: true } } } }),
      prisma.certificate.findMany({ where: { userId }, select: { courseId: true } }),
    ]);
    const have = new Set(certs.map((c) => c.courseId));
    return done.filter((e) => !have.has(e.courseId)).map((e) => ({ courseId: e.course.id, slug: e.course.slug, title: e.course.title }));
  },
  update: (id, patch) => prisma.certificate.update({ where: { id }, data: patch }) as Promise<CertificateRec>,
  async notify(userId, n) { await prisma.notification.create({ data: { userId, type: n.type, title: n.title, body: n.body, link: n.link } }); },
};
