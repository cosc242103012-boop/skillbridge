import { slugify, uniqueSlug } from './slug';
import { dedupeSkills } from './opportunityRules';
import { MAX_FEATURED, MAX_PROJECTS, RESERVED_SLUGS, SLUG_RE } from './portfolioSchema';
import { isHttpUrl } from './urls';

/** Starting address for a new portfolio, made from the student's name; always valid (3-40 chars) and never reserved. */
export function defaultSlug(fullName: string, taken: Set<string>): string {
  for (const r of RESERVED_SLUGS) taken.add(r);
  const root = slugify(fullName).slice(0, 32).replace(/-+$/, '');
  const s = uniqueSlug(root.length >= 3 ? root : `student-${root}`, taken);
  return SLUG_RE.test(s) ? s : uniqueSlug('student', taken);
}

/** Order that `ids` asks for; ids that do not belong to the portfolio are rejected, missing ones keep their relative order at the end. */
export function applyOrder(current: string[], ids: string[]): { ok: true; order: string[] } | { ok: false; reason: string } {
  const set = new Set(current);
  if (new Set(ids).size !== ids.length) return { ok: false, reason: 'The same project appears twice.' };
  if (ids.some((id) => !set.has(id))) return { ok: false, reason: 'Unknown project in the new order.' };
  return { ok: true, order: [...ids, ...current.filter((id) => !ids.includes(id))] };
}

export const canAddProject = (count: number): boolean => count < MAX_PROJECTS;
export const canFeature = (featuredCount: number, alreadyFeatured: boolean): boolean => alreadyFeatured || featuredCount < MAX_FEATURED;

export const cleanTech = (list: string[]): string[] => dedupeSkills(list).slice(0, 12);

/** Only keep a link taken from another record (e.g. a course project submission) when it is a safe http(s) address. */
export const safeLink = (u: string | null | undefined): string | null => (u && isHttpUrl(u) ? u : null);

/** Public view of one project: nothing about the owner beyond what the portfolio page itself shows. */
export function publicProject<T extends { id: string; title: string; description: string; techStack: string[]; imageUrl: string | null; liveUrl: string | null; repoUrl: string | null; featured: boolean; role: string | null; createdAt: Date }>(p: T) {
  return { id: p.id, title: p.title, description: p.description, techStack: p.techStack, imageUrl: p.imageUrl, liveUrl: p.liveUrl, repoUrl: p.repoUrl, featured: p.featured, role: p.role, createdAt: p.createdAt };
}
