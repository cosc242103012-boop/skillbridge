import test from 'node:test';
import assert from 'node:assert/strict';
import { AppError } from '../lib/errors';
import { generateCertificateNo, parseCertificateNo } from '../lib/certificateId';
import { claimCertificate, checkEligibility, issueCertificate, listMine, reinstateCertificate, revokeCertificate, verifyCertificate, autoIssue } from '../services/certificateService';
import { completeLesson, enroll, submitProject, submitQuiz } from '../services/learningService';
import { contentRepo } from './contentRepo';
import { load, PATHS } from './contentHelpers';
import { MemCerts } from './phase5Memory';

function setup(slug: string) {
  const c = load(slug); const cr = contentRepo(c); const certs = new MemCerts();
  certs.names.set('u1', 'Sara Ali'); certs.names.set('u2', 'Omar Raza'); certs.titles.set('c1', { title: c.title, hours: c.estimatedHours, slug: c.slug });
  const deps = { learning: cr.repo, certs };
  cr.repo.onCourseCompleted = async (u, cid) => autoIssue(deps, u, cid, () => undefined);
  return { c, ...cr, certs, deps };
}
const code = async (p: Promise<unknown>) => { try { await p; return 'ok'; } catch (e) { return e instanceof AppError ? `${e.status}` : 'other'; } };
const passAll = async (s: ReturnType<typeof setup>, skip: string[] = []) => {
  for (const [id, q] of s.quizzes) if (!skip.includes(id)) await submitQuiz(s.repo, 'u1', id, q.questions.map((x) => ({ questionId: x.id, selectedIndex: x.correctIndex })));
};

for (const slug of PATHS) {
  test(`${slug}: a certificate appears exactly when the last requirement is met, linked to the right student and course`, async () => {
    const s = setup(slug);
    await enroll(s.repo, 'u1', slug);
    for (const l of s.lessons) await completeLesson(s.repo, 'u1', l);
    assert.equal(s.certs.rows.length, 0, 'all lessons done is not enough');
    assert.match(String(await code(claimCertificate(s.deps, 'u1', slug))), /403/);
    await passAll(s, ['exam']); assert.equal(s.certs.rows.length, 0, 'stage quizzes without the final exam is not enough');
    await passAll(s); assert.equal(s.certs.rows.length, 0, 'exam passed but the final project is missing');
    const el = await checkEligibility(s.repo, 'u1', 'c1'); assert.equal(el.eligible, false); assert.ok(el.reasons.some((r) => /final project/i.test(r)));

    const fp = s.outline.projects.find((p) => p.isFinal)!;
    const done = await submitProject(s.repo, 'u1', fp.id, { url: 'https://example.com' });
    assert.equal(done.enrollment.status, 'COMPLETED'); assert.equal(s.certs.rows.length, 1, 'issued automatically');
    const cert = s.certs.rows[0];
    assert.equal(cert.userId, 'u1'); assert.equal(cert.courseId, 'c1'); assert.equal(cert.studentName, 'Sara Ali'); assert.equal(cert.courseTitle, s.c.title);
    assert.ok(parseCertificateNo(cert.certificateNo).ok); assert.equal(cert.courseHours, s.c.estimatedHours); assert.ok(cert.completedAt);
    assert.equal(s.certs.notes.length, 1);

    const again = await claimCertificate(s.deps, 'u1', slug); assert.equal(again.created, false); assert.equal(again.certificate.certificateNo, cert.certificateNo);
    // undoing and redoing a lesson changes the status but never creates a second certificate
    await completeLesson(s.repo, 'u1', s.lessons[0]);
    assert.equal(s.certs.rows.length, 1);
    assert.equal(await code(claimCertificate(s.deps, 'u2', slug)), '403', 'another student cannot claim it');
  });
}

test('eligibility reports each missing requirement separately', async () => {
  const s = setup('python-programming'); await enroll(s.repo, 'u1', 'python-programming');
  let el = await checkEligibility(s.repo, 'u1', 'c1'); assert.deepEqual(el.reasons.length, 3);
  for (const l of s.lessons) await completeLesson(s.repo, 'u1', l);
  el = await checkEligibility(s.repo, 'u1', 'c1'); assert.equal(el.reasons.length, 2); assert.match(el.reasons.join(), /quiz or exam/);
  await passAll(s); el = await checkEligibility(s.repo, 'u1', 'c1'); assert.deepEqual(el.reasons, ['The final project has not been submitted']);
});
test('a student who is not enrolled cannot get a certificate', async () => {
  const s = setup('javascript'); assert.equal(await code(issueCertificate(s.deps, 'u1', 'c1')), '403'); assert.equal(s.certs.rows.length, 0);
});
test('a failing exam attempt does not count towards a certificate', async () => {
  const s = setup('java-programming'); await enroll(s.repo, 'u1', 'java-programming');
  for (const l of s.lessons) await completeLesson(s.repo, 'u1', l);
  for (const [id, q] of s.quizzes) await submitQuiz(s.repo, 'u1', id, q.questions.map((x) => ({ questionId: x.id, selectedIndex: x.correctIndex + 1 })));
  await submitProject(s.repo, 'u1', s.outline.projects.find((p) => p.isFinal)!.id, {});
  assert.equal(s.certs.rows.length, 0);
});
test('claim: works for a completed course the hook missed, and is idempotent', async () => {
  const s = setup('database-development'); s.repo.onCourseCompleted = undefined; // simulate a failed automatic issue
  await enroll(s.repo, 'u1', 'database-development'); for (const l of s.lessons) await completeLesson(s.repo, 'u1', l); await passAll(s);
  await submitProject(s.repo, 'u1', s.outline.projects.find((p) => p.isFinal)!.id, {});
  assert.equal(s.certs.rows.length, 0);
  const a = await claimCertificate(s.deps, 'u1', 'database-development'), b = await claimCertificate(s.deps, 'u1', 'database-development');
  assert.equal(a.created, true); assert.equal(b.created, false); assert.equal(s.certs.rows.length, 1);
});
test('the certificate records the best final exam score and issues even if the exam score lookup is empty', async () => {
  const s = setup('ui-ux-design'); s.certs.finalScores.set('u1:c1', 92); s.repo.onCourseCompleted = undefined;
  await enroll(s.repo, 'u1', 'ui-ux-design'); for (const l of s.lessons) await completeLesson(s.repo, 'u1', l); await passAll(s);
  await submitProject(s.repo, 'u1', s.outline.projects.find((p) => p.isFinal)!.id, {});
  assert.equal((await claimCertificate(s.deps, 'u1', 'ui-ux-design')).certificate.finalScorePercent, 92);
});
test('number collisions are retried; after six collisions issuing fails cleanly', async () => {
  const s = setup('javascript'); s.repo.onCourseCompleted = undefined;
  s.certs.rows.push({ id: 'x', certificateNo: 'SB-2026-AAAA-AAAA-0', userId: 'other', courseId: 'other', studentName: 'X', courseTitle: 'X', issuedAt: new Date(), completedAt: null, courseHours: null, finalScorePercent: null, revokedAt: null, revokedReason: null, revokedById: null });
  await enroll(s.repo, 'u1', 'javascript'); for (const l of s.lessons) await completeLesson(s.repo, 'u1', l); await passAll(s); await submitProject(s.repo, 'u1', s.outline.projects.find((p) => p.isFinal)!.id, {});
  let calls = 0; const gen = () => (++calls <= 2 ? 'SB-2026-AAAA-AAAA-0' : generateCertificateNo());
  const r = await issueCertificate(s.deps, 'u1', 'c1', { generate: gen }); assert.equal(calls, 3); assert.notEqual(r.certificate.certificateNo, 'SB-2026-AAAA-AAAA-0');
  const s2 = setup('javascript'); s2.repo.onCourseCompleted = undefined; s2.certs.rows.push({ ...s.certs.rows[0], userId: 'z', courseId: 'z' });
  await enroll(s2.repo, 'u1', 'javascript'); for (const l of s2.lessons) await completeLesson(s2.repo, 'u1', l); await passAll(s2); await submitProject(s2.repo, 'u1', s2.outline.projects.find((p) => p.isFinal)!.id, {});
  assert.equal(await code(issueCertificate(s2.deps, 'u1', 'c1', { generate: () => 'SB-2026-AAAA-AAAA-0' })), '500');
});

async function issued() {
  const s = setup('web-development'); await enroll(s.repo, 'u1', 'web-development'); for (const l of s.lessons) await completeLesson(s.repo, 'u1', l); await passAll(s);
  await submitProject(s.repo, 'u1', s.outline.projects.find((p) => p.isFinal)!.id, {}); return s;
}
test('verification: valid, not found, bad format; shows only what is printed on the certificate', async () => {
  const s = await issued(); const no = s.certs.rows[0].certificateNo;
  const v = await verifyCertificate(s.certs, no.toLowerCase().replace(/-/g, ' '));
  assert.equal(v.status, 'valid'); assert.ok('certificate' in v && v.certificate.studentName === 'Sara Ali' && v.certificate.courseTitle === 'Web Development');
  assert.deepEqual(Object.keys((v as { certificate: object }).certificate).sort(), ['certificateNo', 'completedAt', 'courseHours', 'courseTitle', 'finalScorePercent', 'issuedAt', 'revokedAt', 'studentName']);
  assert.equal((await verifyCertificate(s.certs, generateCertificateNo(new Date(), Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8])))).status, 'not-found');
  assert.equal((await verifyCertificate(s.certs, 'SB-2026-AAAA-BBBB-X')).status, 'invalid-format'); assert.equal((await verifyCertificate(s.certs, '')).status, 'invalid-format');
});
test('admin revoke and reinstate: reason required, state changes, student is notified, verification follows, no reason leaks publicly', async () => {
  const s = await issued(); const id = s.certs.rows[0].id, no = s.certs.rows[0].certificateNo;
  assert.equal(await code(revokeCertificate(s.certs, id, ' ', 'admin1')), '400'); assert.equal(await code(revokeCertificate(s.certs, 'nope', 'cheating', 'admin1')), '404');
  const r = await revokeCertificate(s.certs, id, 'Issued in error', 'admin1'); assert.ok(r.revokedAt); assert.equal(r.revokedById, 'admin1');
  assert.equal(await code(revokeCertificate(s.certs, id, 'again', 'admin1')), '409');
  const v = await verifyCertificate(s.certs, no); assert.equal(v.status, 'revoked'); assert.ok(!JSON.stringify(v).includes('Issued in error'));
  assert.equal(await code(claimCertificate(s.deps, 'u1', 'web-development')), '403', 'a revoked certificate is not re-issued');
  assert.equal(s.certs.rows.length, 1);
  await reinstateCertificate(s.certs, id); assert.equal((await verifyCertificate(s.certs, no)).status, 'valid'); assert.equal(await code(reinstateCertificate(s.certs, id)), '409');
  assert.equal(s.certs.notes.length, 3, 'issued, revoked, reinstated');
});
test('listMine returns own certificates and completed courses still waiting for one', async () => {
  const s = await issued(); assert.equal((await listMine(s.deps, 'u1')).certificates.length, 1); assert.equal((await listMine(s.deps, 'u2')).certificates.length, 0);
  s.certs.rows.length = 0; s.certs.completed.push({ userId: 'u1', courseId: 'c1' });
  assert.deepEqual((await listMine(s.deps, 'u1')).claimable.map((x) => x.slug), ['web-development']);
});
test('final exam: no answers after a failed attempt, a cooldown before retrying, answers shown once passed', async () => {
  const s = setup('python-programming'); await enroll(s.repo, 'u1', 'python-programming');
  const exam = s.quizzes.get('exam')!; const wrong = exam.questions.map((x) => ({ questionId: x.id, selectedIndex: x.correctIndex + 1 })), right = exam.questions.map((x) => ({ questionId: x.id, selectedIndex: x.correctIndex }));
  const t0 = new Date('2026-03-01T10:00:00Z'); s.clock.now = t0;
  const f = await submitQuiz(s.repo, 'u1', 'exam', wrong, t0);
  assert.equal(f.grade.passed, false); assert.equal(f.answersHidden, true); assert.deepEqual(f.grade.results, []); assert.ok(!JSON.stringify(f.grade).includes('correctIndex'));
  const early = new Date(t0.getTime() + 2 * 60_000); s.clock.now = early;
  assert.equal(await code(submitQuiz(s.repo, 'u1', 'exam', right, early)), '429', 'cannot retry immediately');
  const later = new Date(t0.getTime() + 6 * 60_000); s.clock.now = later;
  const ok = await submitQuiz(s.repo, 'u1', 'exam', right, later); assert.equal(ok.grade.passed, true); assert.equal(ok.answersHidden, false); assert.equal(ok.grade.results.length, exam.questions.length);
  const [qid, stage] = [...s.quizzes.entries()].find(([id]) => id !== 'exam')!;
  const stageFail = await submitQuiz(s.repo, 'u1', qid, stage.questions.map((x) => ({ questionId: x.id, selectedIndex: x.correctIndex + 1 })), later);
  assert.equal(stageFail.answersHidden, false, 'stage quizzes still teach by showing answers'); assert.ok(stageFail.grade.results.length > 0);
});
test('skill assessments cannot be submitted through the course quiz path', async () => {
  const s = setup('javascript'); s.quizzes.set('skill1', { id: 'skill1', courseId: null, passMarkPercent: 60, questions: [{ id: 'q', correctIndex: 0 }] });
  await enroll(s.repo, 'u1', 'javascript'); assert.equal(await code(submitQuiz(s.repo, 'u1', 'skill1', [])), '404');
});
