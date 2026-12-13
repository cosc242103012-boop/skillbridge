// Skill recommendation engine. Deterministic and explainable: every suggestion lists the evidence behind it.
// Signals: (1) demand in currently open listings, (2) skills that appear next to skills the student already has,
// (3) the core skills of a target (or best-fitting) role, (4) skills the student rated low that listings ask for.
import { type KbIndex, type RoleInfo } from './careerKnowledge';

export interface RecListing { id: string; title: string; skills: string[] }
export interface RecInput { student: { name: string; level: number }[]; listings: RecListing[]; targetRole?: string | null; availableCourses: Set<string>; availableAssessments: Set<string>; max?: number }
export interface Improvement { id: string; title: string; from: number; to: number }
export interface Recommendation {
  skill: string; score: number; priority: 'high' | 'medium' | 'low'; reasons: string[];
  openListings: number; improves: Improvement[];
  courses: string[]; assessments: string[]; practice: string | null;
}
export interface Strengthen { skill: string; level: number; openListings: number; reason: string; assessments: string[] }
export interface RoleFit { key: string; title: string; coverage: number; have: string[]; missingCore: string[] }
export interface RecOutput {
  basis: { openListings: number; targetRole: { key: string; title: string } | null; inferredRole: { key: string; title: string } | null };
  recommendations: Recommendation[]; strengthen: Strengthen[]; roleFit: RoleFit[]; notes: string[];
}

const pct = (have: number, total: number) => (total === 0 ? 0 : Math.round((have / total) * 100));

export function roleFits(ix: KbIndex, haveSet: Set<string>): RoleFit[] {
  return ix.kb.roles.map((r) => {
    const core = r.core.map((c) => ix.canon(c)); const have = core.filter((c) => haveSet.has(c.toLowerCase()));
    return { key: r.key, title: r.title, coverage: pct(have.length, core.length), have, missingCore: core.filter((c) => !haveSet.has(c.toLowerCase())) };
  }).sort((a, b) => b.coverage - a.coverage || a.missingCore.length - b.missingCore.length || a.title.localeCompare(b.title));
}

export function recommendSkills(ix: KbIndex, input: RecInput): RecOutput {
  const max = input.max ?? 8;
  const mine = new Map<string, number>(); // canonical lower-case name -> level
  for (const s of input.student) { const k = ix.canon(s.name).toLowerCase(); mine.set(k, Math.max(mine.get(k) ?? 0, s.level)); }
  const haveSet = new Set(mine.keys());
  const listings = input.listings.map((l) => ({ ...l, skills: [...new Set(l.skills.map((s) => ix.canon(s)))] }));

  // Role anchor: the requested role, else the role whose core skills the student already covers best (only when they cover something).
  const fits = roleFits(ix, haveSet);
  const target: RoleInfo | undefined = input.targetRole ? ix.role(input.targetRole) : undefined;
  const inferred: RoleInfo | undefined = !target && fits[0] && fits[0].coverage > 0 && fits[0].coverage < 100 ? ix.role(fits[0].key) : undefined;
  const anchor = target ?? inferred;
  const anchorCore = new Set((anchor?.core ?? []).map((c) => ix.canon(c).toLowerCase())); const anchorGrowth = new Set((anchor?.growth ?? []).map((c) => ix.canon(c).toLowerCase()));

  const demand = new Map<string, number>(); const pairs = new Map<string, Map<string, number>>(); const display = new Map<string, string>();
  for (const l of listings) {
    const overlap = l.skills.filter((s) => haveSet.has(s.toLowerCase()));
    for (const s of l.skills) {
      const k = s.toLowerCase(); display.set(k, s); demand.set(k, (demand.get(k) ?? 0) + 1);
      if (!haveSet.has(k) && overlap.length > 0) { const m = pairs.get(k) ?? new Map<string, number>(); for (const o of overlap) m.set(o, (m.get(o) ?? 0) + 1); pairs.set(k, m); }
    }
  }
  for (const s of ix.kb.skills) display.set(ix.canon(s.name).toLowerCase(), s.name);

  const candidates = new Set<string>([...demand.keys(), ...anchorCore, ...anchorGrowth]);
  if (haveSet.size === 0 && !anchor) for (const s of ix.kb.starter) candidates.add(ix.canon(s).toLowerCase()); // a brand-new student gets sensible foundations
  const starter = new Set(ix.kb.starter.map((s) => ix.canon(s).toLowerCase()));

  const recs: Recommendation[] = [];
  for (const k of candidates) {
    if (haveSet.has(k)) continue;
    const name = display.get(k) ?? k; const info = ix.skill(name);
    const d = demand.get(k) ?? 0; const pair = pairs.get(k); const pairTotal = pair ? [...pair.values()].reduce((a, b) => a + b, 0) : 0;
    const roleW = anchorCore.has(k) ? 3 : anchorGrowth.has(k) ? 1.5 : 0; const starterW = haveSet.size === 0 && !anchor && starter.has(k) ? 1.5 : 0;
    const score = 2 * Math.log2(1 + d) + 0.6 * Math.min(pairTotal, 5) + roleW + starterW;
    if (score <= 0) continue;
    const reasons: string[] = [];
    if (d > 0) reasons.push(`${d} open ${d === 1 ? 'listing asks' : 'listings ask'} for it`);
    if (pair && pair.size > 0) reasons.push(`It appears alongside ${[...pair.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([n]) => display.get(n) ?? n).join(' and ')}, which you already have`);
    if (anchor && anchorCore.has(k)) reasons.push(`Core skill for ${anchor.title}${target ? '' : ' (the role closest to your current skills)'}`);
    else if (anchor && anchorGrowth.has(k)) reasons.push(`Helps you grow as a ${anchor.title}`);
    if (starterW) reasons.push('A common first skill for beginners');
    // How much would learning it lift the student's match on real open listings?
    const improves: Improvement[] = [];
    for (const l of listings) {
      if (!l.skills.some((s) => s.toLowerCase() === k) || l.skills.length === 0) continue;
      const have = l.skills.filter((s) => haveSet.has(s.toLowerCase())).length;
      improves.push({ id: l.id, title: l.title, from: pct(have, l.skills.length), to: pct(have + 1, l.skills.length) });
    }
    improves.sort((a, b) => (b.to - b.from) - (a.to - a.from) || b.from - a.from);
    const courses = (info?.courses ?? []).filter((c) => input.availableCourses.has(c)); const assessments = (info?.assessments ?? []).filter((a) => input.availableAssessments.has(a));
    recs.push({ skill: name, score: Math.round(score * 10) / 10, priority: 'low', reasons, openListings: d, improves: improves.slice(0, 3), courses, assessments, practice: courses.length === 0 ? info?.practice ?? null : null });
  }
  recs.sort((a, b) => b.score - a.score || b.openListings - a.openListings || a.skill.localeCompare(b.skill));
  const top = recs.slice(0, max);
  top.forEach((r, i) => { r.priority = i < Math.ceil(top.length / 3) ? 'high' : i < Math.ceil((2 * top.length) / 3) ? 'medium' : 'low'; });

  // Skills the student already lists at a low self-rating that open listings ask for.
  const strengthen: Strengthen[] = [];
  for (const [k, level] of mine) {
    const d = demand.get(k) ?? 0; if (level > 2 || d === 0) continue;
    const name = display.get(k) ?? k; const info = ix.skill(name);
    strengthen.push({ skill: name, level, openListings: d, reason: `You rated it ${level} of 5, and ${d} open ${d === 1 ? 'listing asks' : 'listings ask'} for it`, assessments: (info?.assessments ?? []).filter((a) => input.availableAssessments.has(a)) });
  }
  strengthen.sort((a, b) => b.openListings - a.openListings || a.level - b.level).splice(4);

  const notes: string[] = [];
  if (listings.length < 5) notes.push(`Only ${listings.length} open ${listings.length === 1 ? 'listing is' : 'listings are'} available right now, so market signals are limited. Role-based suggestions carry more weight.`);
  if (haveSet.size === 0) notes.push('You have not listed any skills yet. Add skills in your portfolio builder or take a skill assessment for more precise advice.');
  if (target && !fits.some((f) => f.key === target.key)) notes.push('That role is not in the knowledge base.');
  return {
    basis: { openListings: listings.length, targetRole: target ? { key: target.key, title: target.title } : null, inferredRole: inferred ? { key: inferred.key, title: inferred.title } : null },
    recommendations: top, strengthen, roleFit: fits.slice(0, 3), notes,
  };
}
