import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { indexKnowledge, loadKnowledge, norm } from '../lib/careerKnowledge';
import { recommendSkills, roleFits, type RecInput } from '../lib/recommend';

const root = path.resolve(__dirname, '../../../content');
const kb = loadKnowledge(); const ix = indexKnowledge(kb);
const courseFiles = fs.readdirSync(path.join(root, 'courses')).filter((f) => f.endsWith('.json')).map((f) => fs.readFileSync(path.join(root, 'courses', f), 'utf8'));
const courseText = new Map(courseFiles.map((t) => [JSON.parse(t).slug as string, t.toLowerCase()]));
const assessmentSlugs = new Set(fs.readdirSync(path.join(root, 'assessment-data')).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(root, 'assessment-data', f), 'utf8')).slug as string));
const allCourses = new Set(courseText.keys()); const allAssess = assessmentSlugs;

test('knowledge base is consistent with the real course and assessment content', () => {
  const names = new Set(kb.skills.map((s) => s.name)); const aliasOwner = new Map<string, string>();
  for (const s of kb.skills) {
    for (const c of s.courses) assert.ok(allCourses.has(c), `${s.name}: unknown course ${c}`);
    for (const a of s.assessments) assert.ok(allAssess.has(a), `${s.name}: unknown assessment ${a}`);
    for (const r of s.relatedTo) assert.ok(names.has(r), `${s.name}: unknown related skill ${r}`);
    if (s.courses.length) { const text = s.courses.map((c) => courseText.get(c)!).join(' '); for (const t of s.evidenceTerms) assert.ok(text.split(t.toLowerCase()).length - 1 >= 2, `${s.name}: course text never teaches "${t}"`); assert.ok(s.evidenceTerms.length > 0, `${s.name} links courses without evidence terms`); }
    else assert.ok(s.practice, `${s.name} has no course, so it needs a practice suggestion`);
    for (const k of [s.name, ...s.aliases].map(norm)) { assert.ok(!aliasOwner.has(k) || aliasOwner.get(k) === s.name, `alias "${k}" claimed by ${aliasOwner.get(k)} and ${s.name}`); aliasOwner.set(k, s.name); }
  }
  for (const r of kb.roles) { for (const k of [...r.core, ...r.growth]) assert.ok(names.has(k), `${r.key}: unknown skill ${k}`); for (const c of r.courses) assert.ok(allCourses.has(c), `${r.key}: unknown course ${c}`); assert.ok(r.interview.length >= 3 && r.core.length >= 3); }
  for (const s of kb.starter) assert.ok(names.has(s)); assert.equal(new Set(kb.roles.map((r) => r.key)).size, kb.roles.length);
  for (const k of ['resume', 'interview', 'portfolio', 'applications'] as const) assert.ok(kb.tips[k].length >= 3);
});
test('every skill that listings in the demo content use is known to the knowledge base', () => {
  const demo = JSON.parse(fs.readFileSync(path.join(root, 'opportunities/demo.json'), 'utf8')); const known = new Set(kb.skills.map((s) => s.name.toLowerCase()));
  for (const l of demo.listings) for (const s of l.skills) assert.ok(known.has(ix.canon(s).toLowerCase()), `demo listing skill "${s}" (${ix.canon(s)}) is not in the knowledge base`);
});

test('spellings map to one canonical skill; sentences are searched for skills and roles without false hits', () => {
  assert.equal(ix.canon('html'), 'HTML & CSS'); assert.equal(ix.canon(' JS '), 'JavaScript'); assert.equal(ix.canon('Backend & APIs'), 'REST APIs'); assert.equal(ix.canon('SQL & Databases'), 'SQL'); assert.equal(ix.canon('Underwater Basket Weaving'), 'Underwater Basket Weaving');
  assert.deepEqual(ix.skillsIn('I want to learn JS and react, maybe node.js too').sort(), ['JavaScript', 'Node.js', 'React']);
  assert.deepEqual(ix.skillsIn('what is the rest of the plan for this database'), [], 'ordinary words are not skills'); assert.deepEqual(ix.skillsIn('I know Java but not javascript').sort(), ['Java', 'JavaScript']);
  assert.equal(ix.roleIn('How do I become a data analyst?')!.key, 'data-analyst'); assert.equal(ix.roleIn('thinking about UX')!.key, 'ui-ux-designer'); assert.equal(ix.roleIn('I like full stack work')!.key, 'full-stack-developer'); assert.equal(ix.roleIn('what is the weather'), undefined);
  assert.equal(ix.roleIn('front end developer jobs')!.key, 'frontend-developer');
});

const L = (id: string, title: string, skills: string[]) => ({ id, title, skills });
const base = (o: Partial<RecInput> = {}): RecInput => ({ student: [], listings: [], availableCourses: allCourses, availableAssessments: allAssess, ...o });
const listings = [L('l1', 'Frontend Dev', ['React', 'TypeScript', 'HTML & CSS', 'Git']), L('l2', 'Backend Dev', ['Node.js', 'PostgreSQL', 'REST APIs', 'Git']), L('l3', 'Frontend Intern', ['HTML & CSS', 'JavaScript', 'Git']), L('l4', 'Designer', ['Figma', 'Wireframing']), L('l5', 'Full stack', ['React', 'Node.js', 'TypeScript', 'Git']), L('l6', 'Another frontend', ['React', 'TypeScript'])];

test('recommendations: ranked by demand and adjacency, never include owned skills, explain themselves', () => {
  const r = recommendSkills(ix, base({ student: [{ name: 'html', level: 3 }, { name: 'React', level: 3 }], listings }));
  const names = r.recommendations.map((x) => x.skill); assert.ok(!names.includes('HTML & CSS') && !names.includes('React'), 'alias "html" counts as owning HTML & CSS');
  assert.equal(names[0], 'Git', 'asked for by 4 of 6 listings'); const ts = r.recommendations.find((x) => x.skill === 'TypeScript')!;
  assert.equal(ts.openListings, 3); assert.match(ts.reasons[0], /3 open listings ask for it/); assert.ok(ts.reasons.some((x) => /alongside React/.test(x)));
  assert.deepEqual(ts.improves.map((i) => [i.id, i.from, i.to]).sort(), [['l1', 50, 75], ['l5', 25, 50], ['l6', 50, 100]].sort()); assert.deepEqual(ts.improves.map((i) => i.id), ['l6', 'l1', 'l5'], 'biggest lift first, then the listing you are closest to');
  assert.deepEqual(r.recommendations.map((x) => x.score), [...r.recommendations.map((x) => x.score)].sort((a, b) => b - a)); assert.equal(new Set(names).size, names.length);
  assert.equal(r.basis.openListings, 6); assert.equal(ts.practice, 'Convert one of your JavaScript projects to TypeScript and add it to your portfolio.'); assert.deepEqual(ts.courses, []);
});
test('resources: only existing courses and assessments are suggested; skills without a course get a practice idea instead', () => {
  const r = recommendSkills(ix, base({ student: [{ name: 'JavaScript', level: 3 }], listings, availableCourses: new Set(['backend-development']), availableAssessments: new Set(['backend-api-security']) }));
  const node = r.recommendations.find((x) => x.skill === 'Node.js')!; assert.deepEqual(node.courses, ['backend-development'], 'web-development is not available so it is not offered'); assert.deepEqual(node.assessments, ['backend-api-security']); assert.equal(node.practice, null);
  const git = r.recommendations.find((x) => x.skill === 'Git')!; assert.deepEqual(git.courses, []); assert.match(git.practice!, /GitHub/);
  const none = recommendSkills(ix, base({ student: [{ name: 'JavaScript', level: 3 }], listings, availableCourses: new Set(), availableAssessments: new Set() })); assert.ok(none.recommendations.every((x) => x.courses.length === 0 && x.assessments.length === 0));
});
test('target role raises that role\'s core skills; with no target the closest role is inferred and said so', () => {
  const t = recommendSkills(ix, base({ student: [{ name: 'Python', level: 3 }], listings: [L('x', 'Role', ['Figma'])], targetRole: 'data-analyst' }));
  assert.deepEqual(t.recommendations.slice(0, 3).map((x) => x.skill), ['Data Analysis', 'Data Visualization', 'SQL'], 'equal scores are ordered alphabetically'); assert.match(t.recommendations[0].reasons.join(' '), /Core skill for Data Analyst/); assert.equal(t.basis.targetRole!.key, 'data-analyst'); assert.equal(t.basis.inferredRole, null);
  const inf = recommendSkills(ix, base({ student: [{ name: 'Figma', level: 3 }, { name: 'Wireframing', level: 3 }], listings: [] })); assert.equal(inf.basis.inferredRole!.key, 'ui-ux-designer'); assert.match(inf.recommendations[0].reasons.join(' '), /closest to your current skills/);
  const bad = recommendSkills(ix, base({ student: [], listings: [], targetRole: 'astronaut' })); assert.equal(bad.basis.targetRole, null);
});
test('a brand-new student gets foundations and an honest note; priorities are tiered; the list is capped', () => {
  const r = recommendSkills(ix, base({ listings: [] })); assert.deepEqual(r.recommendations.map((x) => x.skill).sort(), ['HTML & CSS', 'JavaScript', 'Python', 'SQL']); assert.ok(r.notes.some((n) => /not listed any skills/.test(n))); assert.ok(r.notes.some((n) => /Only 0 open listings/.test(n)));
  const big = recommendSkills(ix, base({ student: [{ name: 'Git', level: 3 }], listings, max: 6 })); assert.equal(big.recommendations.length, 6); assert.deepEqual(big.recommendations.map((x) => x.priority), ['high', 'high', 'medium', 'medium', 'low', 'low']);
});
test('skills rated low that listings ask for are suggested for strengthening; results are deterministic', () => {
  const input = base({ student: [{ name: 'Git', level: 1 }, { name: 'React', level: 5 }, { name: 'Figma', level: 2 }], listings });
  const r = recommendSkills(ix, input); assert.deepEqual(r.strengthen.map((s) => s.skill), ['Git', 'Figma']); assert.match(r.strengthen[0].reason, /rated it 1 of 5, and 4 open listings/);
  assert.deepEqual(recommendSkills(ix, input), r); assert.deepEqual(recommendSkills(ix, { ...input, student: [...input.student].reverse() }).recommendations, r.recommendations, 'input order does not matter');
});
test('role fit shows coverage and what is missing', () => {
  const fits = roleFits(ix, new Set(['html & css', 'javascript', 'react'])); assert.equal(fits[0].key, 'frontend-developer'); assert.equal(fits[0].coverage, 75); assert.deepEqual(fits[0].missingCore, ['Git']);
  const r = recommendSkills(ix, base({ student: [{ name: 'HTML', level: 3 }, { name: 'JS', level: 3 }, { name: 'React', level: 3 }, { name: 'Git', level: 2 }], listings: [] })); assert.equal(r.roleFit[0].coverage, 100); assert.equal(r.basis.inferredRole, null, 'a role the student already fully covers is not "inferred" as a gap');
});
