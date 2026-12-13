// In-memory repositories for Phase 5 tests.
import type { AssessmentRepo, AttemptRow, SkillAssessmentFull, SkillRow } from '../services/assessmentService';
import type { CertificateRec, CertificateRepo, NewCertificate } from '../services/certificateService';

export class MemAssessments implements AssessmentRepo {
  attempts: (AttemptRow & { userId: string; answers: unknown; details: unknown })[] = [];
  skills = new Map<string, SkillRow & { userId: string }>();
  notes: { userId: string; title: string }[] = [];
  private n = 0;
  constructor(public items: SkillAssessmentFull[]) {}
  async listPublished() { return this.items.map(({ questions, ...s }) => ({ ...s, questionCount: questions.length })); }
  async findBySlug(slug: string) { return this.items.find((a) => a.slug === slug) ?? null; }
  async listAttempts(userId: string, o: { assessmentId?: string; limit?: number } = {}) {
    return this.attempts.filter((a) => a.userId === userId && (!o.assessmentId || a.assessmentId === o.assessmentId)).sort((a, b) => b.attemptedAt.getTime() - a.attemptedAt.getTime()).slice(0, o.limit ?? 100);
  }
  async saveAttempt(a: { userId: string; assessmentId: string; answers: unknown; scorePercent: number; passed: boolean; details: unknown; skillLevel: number }) {
    const item = this.items.find((x) => x.id === a.assessmentId)!;
    const attemptedAt = new Date(Date.UTC(2026, 0, 1, 0, 0, ++this.n));
    this.attempts.push({ id: `a${this.n}`, assessmentId: a.assessmentId, assessmentSlug: item.slug, title: item.title, kind: 'skill', courseSlug: null, courseTitle: null, scorePercent: a.scorePercent, passed: a.passed, skillLevel: a.skillLevel, attemptedAt, userId: a.userId, answers: a.answers, details: a.details });
    return { id: `a${this.n}`, attemptedAt };
  }
  async getSkill(userId: string, skill: string) { return this.skills.get(`${userId}:${skill}`) ?? null; }
  async listSkills(userId: string) { return [...this.skills.values()].filter((s) => s.userId === userId); }
  async saveSkill(userId: string, skill: string, level: number, scorePercent: number) { this.skills.set(`${userId}:${skill}`, { userId, skill, level, scorePercent }); }
  async notify(userId: string, n: { title: string }) { this.notes.push({ userId, title: n.title }); }
}

export class MemCerts implements CertificateRepo {
  rows: CertificateRec[] = [];
  notes: { userId: string; title: string }[] = [];
  names = new Map<string, string>();
  titles = new Map<string, { title: string; hours: number; slug: string }>();
  finalScores = new Map<string, number>();
  completed: { userId: string; courseId: string }[] = [];
  private n = 0;
  async findByUserCourse(u: string, c: string) { return this.rows.find((r) => r.userId === u && r.courseId === c) ?? null; }
  async findByNo(no: string) { return this.rows.find((r) => r.certificateNo === no) ?? null; }
  async findById(id: string) { return this.rows.find((r) => r.id === id) ?? null; }
  async create(c: NewCertificate) {
    const dupe = await this.findByUserCourse(c.userId, c.courseId); if (dupe) return { rec: dupe, created: false };
    if (this.rows.some((r) => r.certificateNo === c.certificateNo)) return null;
    const rec: CertificateRec = { ...c, id: `c${++this.n}`, revokedAt: null, revokedReason: null, revokedById: null }; this.rows.push(rec); return { rec, created: true };
  }
  async context(u: string, c: string) { const name = this.names.get(u), t = this.titles.get(c); return name && t ? { studentName: name, courseTitle: t.title, courseHours: t.hours } : null; }
  async bestFinalScore(u: string, c: string) { return this.finalScores.get(`${u}:${c}`) ?? null; }
  async listForUser(u: string) { return this.rows.filter((r) => r.userId === u); }
  async completedWithoutCertificate(u: string) {
    return this.completed.filter((x) => x.userId === u && !this.rows.some((r) => r.userId === u && r.courseId === x.courseId)).map((x) => ({ courseId: x.courseId, slug: this.titles.get(x.courseId)!.slug, title: this.titles.get(x.courseId)!.title }));
  }
  async update(id: string, patch: Partial<CertificateRec>) { const r = this.rows.find((x) => x.id === id)!; Object.assign(r, patch); return r; }
  async notify(userId: string, n: { title: string }) { this.notes.push({ userId, title: n.title }); }
}
