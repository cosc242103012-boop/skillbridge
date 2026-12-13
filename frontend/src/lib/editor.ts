// Small pure helpers used by the admin course editor (kept separate so they can be unit tested).
export const splitLines = (s: string): string[] => s.split('\n');
export const joinLines = (a: string[]): string => a.join('\n');
export const cleanLines = (a: string[]): string[] => a.map((x) => x.trim()).filter(Boolean);

export function moveItem<T>(arr: T[], index: number, dir: -1 | 1): T[] {
  const j = index + dir;
  if (index < 0 || index >= arr.length || j < 0 || j >= arr.length) return arr;
  const copy = [...arr]; [copy[index], copy[j]] = [copy[j], copy[index]]; return copy;
}
export const removeAt = <T,>(arr: T[], index: number): T[] => arr.filter((_, i) => i !== index);

export const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
