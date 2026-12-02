/** Turns user text into a safe ILIKE pattern: wildcards in the text match literally. */
export function likePattern(q: string): string {
  const t = q.trim();
  if (!t) return '%';
  return `%${t.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
}
