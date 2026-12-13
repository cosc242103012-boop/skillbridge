// Matches an admin's edited list against the rows already stored. Items whose id exists (once) are updates;
// anything else, including invented or repeated ids, is a new row. Stored rows not matched are deleted.
export function matchIncoming<T extends { id?: string }>(existingIds: string[], incoming: T[]) {
  const known = new Set(existingIds), used = new Set<string>();
  const matches = incoming.map((item, index) => {
    const id = item.id && known.has(item.id) && !used.has(item.id) ? item.id : null;
    if (id) used.add(id);
    return { item, index, id };
  });
  return { matches, toDelete: existingIds.filter((id) => !used.has(id)) };
}

export const lessonSlug = (position: number, title: string) =>
  `l${position}-${title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'lesson'}`;
