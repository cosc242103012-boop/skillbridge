// Certificate rules: eligibility, one certificate per student and course, public verification, revoke and reinstate.
// Eligibility is always recomputed from stored progress; nothing the browser sends can make a student eligible.
import { AppError } from '../lib/errors';
import { generateCertificateNo, parseCertificateNo } from '../lib/certificateId';
import { computeProgress } from '../lib/learning';
import type { LearningRepo } from './learningService';

export interface CertificateRec {
  id: string; certificateNo: string; userId: string; courseId: string; studentName: string; courseTitle: string;
  issuedAt: Date; completedAt: Date | null; courseHours: number | null; finalScorePercent: number | null;
  revokedAt: Date | null; revokedReason: string | null; revokedById: string | null;
}
export type NewCertificate = Omit<CertificateRec, 'id' | 'revokedAt' | 'revokedReason' | 'revokedById'>;

export interface CertificateRepo {
  findByUserCourse(userId: string, courseId: string): Promise<CertificateRec | null>;
  findByNo(no: string): Promise<CertificateRec | null>;
  findById(id: string): Promise<CertificateRec | null>;
  /** Returns null when the generated number is already taken; returns the existing row if the student already has one (race). */
  create(c: NewCertificate): Promise<{ rec: CertificateRec; created: boolean } | null>;
  context(userId: string, courseId: string): Promise<{ studentName: string; courseTitle: string; courseHours: number } | null>;
  bestFinalScore(userId: string, courseId: string): Promise<number | null>;
  listForUser(userId: string): Promise<CertificateRec[]>;
  completedWithoutCertificate(userId: string): Promise<{ courseId: string; slug: string; title: string }[]>;
  update(id: string, patch: Partial<Pick<CertificateRec, 'revokedAt' | 'revokedReason' | 'revokedById'>>): Promise<CertificateRec>;
  notify(userId: string, n: { type: 'CERTIFICATE'; title: string; body: string; link: string }): Promise<void>;
}
export interface Deps { learning: LearningRepo; certs: CertificateRepo }

export async function checkEligibility(learning: LearningRepo, userId: string, courseId: string) {
  const enrollment = await learning.findEnrollment(userId, courseId);
  if (!enrollment || enrollment.status === 'DROPPED') return { eligible: false, reasons: ['You are not enrolled in this course.'], progress: null, enrollment: null };
  const [outline, sets] = await Promise.all([learning.getOutline(courseId), learning.getProgressSets(userId, courseId)]);
  const progress = computeProgress(outline, sets);
  const reasons: string[] = [];
  if (progress.totalLessons === 0) reasons.push('This course has no lessons yet.');
  if (progress.requirements.lessonsRemaining) reasons.push(`${progress.requirements.lessonsRemaining} lesson(s) not completed`);
  if (progress.requirements.quizzesRemaining) reasons.push(`${progress.requirements.quizzesRemaining} quiz or exam pass(es) missing`);
  if (progress.requirements.finalProjectPending) reasons.push('The final project has not been submitted');
  return { eligible: progress.complete, reasons, progress, enrollment };
}

export async function issueCertificate(d: Deps, userId: string, courseId: string, opts: { now?: Date; generate?: typeof generateCertificateNo } = {}) {
  const now = opts.now ?? new Date(), generate = opts.generate ?? generateCertificateNo;
  const elig = await checkEligibility(d.learning, userId, courseId);
  if (!elig.eligible) throw new AppError(403, `Course completion requirements are not met: ${elig.reasons.join('; ')}.`);
  const existing = await d.certs.findByUserCourse(userId, courseId);
  if (existing) return { certificate: existing, created: false };
  const ctx = await d.certs.context(userId, courseId);
  if (!ctx) throw new AppError(404, 'Student or course not found.');
  const finalScorePercent = await d.certs.bestFinalScore(userId, courseId);

  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await d.certs.create({
      certificateNo: generate(now), userId, courseId, studentName: ctx.studentName, courseTitle: ctx.courseTitle, issuedAt: now,
      completedAt: elig.enrollment?.completedAt ?? now, courseHours: ctx.courseHours, finalScorePercent,
    });
    if (!res) continue; // number collision: try another
    if (res.created) await d.certs.notify(userId, { type: 'CERTIFICATE', title: 'Your certificate is ready', body: `You completed ${ctx.courseTitle}. Download or share your certificate.`, link: '/certificates' });
    return { certificate: res.rec, created: res.created };
  }
  throw new AppError(500, 'Could not generate a unique certificate number. Please try again.');
}

// Student-initiated claim. Same rules as automatic issuing; revoked certificates are never re-issued.
export async function claimCertificate(d: Deps, userId: string, slug: string, opts: { now?: Date } = {}) {
  const course = await d.learning.findCourseBySlug(slug);
  if (!course || course.status === 'DRAFT') throw new AppError(404, 'Course not found.');
  const r = await issueCertificate(d, userId, course.id, opts);
  if (r.certificate.revokedAt) throw new AppError(403, 'This certificate has been revoked. Contact support if you think this is a mistake.');
  return r;
}

/** Hook for the learning flow: never lets a certificate problem break lesson or quiz saving. */
export async function autoIssue(d: Deps, userId: string, courseId: string, log: (e: unknown) => void = console.error) {
  try { await issueCertificate(d, userId, courseId); } catch (e) { log(e); }
}

export async function listMine(d: Deps, userId: string) {
  const [certificates, claimable] = await Promise.all([d.certs.listForUser(userId), d.certs.completedWithoutCertificate(userId)]);
  return { certificates, claimable };
}

export interface PublicCertificate { certificateNo: string; studentName: string; courseTitle: string; issuedAt: Date; completedAt: Date | null; courseHours: number | null; finalScorePercent: number | null; revokedAt: Date | null }
export type VerifyResult = { status: 'invalid-format' | 'not-found' } | { status: 'valid' | 'revoked'; certificate: PublicCertificate };

/** Public lookup. Returns only what is printed on the certificate; never the student's email, id or any revocation reason. */
export async function verifyCertificate(repo: CertificateRepo, input: string): Promise<VerifyResult> {
  const parsed = parseCertificateNo(input);
  if (!parsed.ok) return { status: 'invalid-format' };
  const c = await repo.findByNo(parsed.canonical);
  if (!c) return { status: 'not-found' };
  const certificate: PublicCertificate = { certificateNo: c.certificateNo, studentName: c.studentName, courseTitle: c.courseTitle, issuedAt: c.issuedAt, completedAt: c.completedAt, courseHours: c.courseHours, finalScorePercent: c.finalScorePercent, revokedAt: c.revokedAt };
  return { status: c.revokedAt ? 'revoked' : 'valid', certificate };
}

export async function revokeCertificate(repo: CertificateRepo, id: string, reason: string, adminId: string, now = new Date()) {
  const why = reason.trim();
  if (why.length < 3 || why.length > 300) throw new AppError(400, 'Give a reason of 3 to 300 characters.');
  const c = await repo.findById(id);
  if (!c) throw new AppError(404, 'Certificate not found.');
  if (c.revokedAt) throw new AppError(409, 'This certificate is already revoked.');
  const updated = await repo.update(id, { revokedAt: now, revokedReason: why, revokedById: adminId });
  await repo.notify(c.userId, { type: 'CERTIFICATE', title: 'A certificate was revoked', body: `Your certificate for ${c.courseTitle} was revoked by an administrator.`, link: '/certificates' });
  return updated;
}

export async function reinstateCertificate(repo: CertificateRepo, id: string) {
  const c = await repo.findById(id);
  if (!c) throw new AppError(404, 'Certificate not found.');
  if (!c.revokedAt) throw new AppError(409, 'This certificate is not revoked.');
  const updated = await repo.update(id, { revokedAt: null, revokedReason: null, revokedById: null });
  await repo.notify(c.userId, { type: 'CERTIFICATE', title: 'Your certificate was reinstated', body: `Your certificate for ${c.courseTitle} is valid again.`, link: '/certificates' });
  return updated;
}
