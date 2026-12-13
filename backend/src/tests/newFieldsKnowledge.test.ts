import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKnowledge, indexKnowledge } from '../lib/careerKnowledge';
import { recommendSkills } from '../lib/recommend';

const ix = indexKnowledge(loadKnowledge());

test('new learning fields are known to the AI layer: spellings, roles and course links', () => {
  assert.equal(ix.canon('docker'), 'Docker'); assert.equal(ix.canon('GitHub Actions'), 'CI/CD'); assert.equal(ix.canon('infosec'), 'Cybersecurity'); assert.equal(ix.canon('scikit-learn'), 'Machine Learning'); assert.equal(ix.canon('AWS'), 'Cloud Computing');
  assert.deepEqual(ix.skillsIn('I want to learn docker and machine learning').sort(), ['Docker', 'Machine Learning']);
  assert.equal(ix.roleIn('how do I become a devops engineer')!.key, 'devops-engineer');
  assert.equal(ix.roleIn('I am interested in cyber security')!.key, 'security-analyst');
  assert.equal(ix.roleIn('what does a machine learning engineer do')!.key, 'machine-learning-engineer');
  assert.deepEqual(ix.role('devops-engineer')!.courses, ['cloud-and-devops']);
  assert.ok(ix.skill('Cybersecurity')!.courses.includes('cybersecurity-fundamentals'));
  assert.ok(ix.skill('Data Analysis')!.courses.includes('data-analytics'));
});
test('a student targeting a new role is recommended its core skills, each linked to the real course and assessment', () => {
  const avail = { courses: new Set(['cloud-and-devops', 'cybersecurity-fundamentals', 'machine-learning-ai', 'data-analytics']), assessments: new Set(['cloud-and-devops-fundamentals', 'cybersecurity-fundamentals', 'machine-learning-fundamentals', 'data-analytics-fundamentals']) };
  const run = (role: string, have: string[]) => recommendSkills(ix, { student: have.map((name) => ({ name, level: 3 })), listings: [], targetRole: role, availableCourses: avail.courses, availableAssessments: avail.assessments });
  const dev = run('devops-engineer', ['Git']); const names = dev.recommendations.map((r) => r.skill);
  for (const s of ['Docker', 'CI/CD', 'Cloud Computing']) assert.ok(names.includes(s), `${s} recommended for a DevOps target`);
  assert.deepEqual(dev.recommendations.find((r) => r.skill === 'Docker')!.courses, ['cloud-and-devops']);
  assert.deepEqual(dev.recommendations.find((r) => r.skill === 'Docker')!.assessments, ['cloud-and-devops-fundamentals']);
  const sec = run('security-analyst', ['Python']).recommendations; assert.ok(sec.some((r) => r.skill === 'Cybersecurity' && r.courses.includes('cybersecurity-fundamentals')));
  const ml = run('machine-learning-engineer', ['Python']).recommendations; assert.ok(ml.some((r) => r.skill === 'Machine Learning' && r.assessments.includes('machine-learning-fundamentals')));
  assert.equal(dev.basis.targetRole!.key, 'devops-engineer');
});
