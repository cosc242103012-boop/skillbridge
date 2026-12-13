export const slugify = (s: string): string =>
  s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'item';

export function uniqueSlug(base: string, taken: Set<string>): string {
  let s = slugify(base), n = 2;
  const root = s;
  while (taken.has(s)) s = `${root}-${n++}`;
  taken.add(s);
  return s;
}
