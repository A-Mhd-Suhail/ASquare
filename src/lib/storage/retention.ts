/** Lessons last changed before this moment are removed. Null when everything is kept. */
export function historyCutoff(days: number, now = new Date()): string | null {
  return days > 0 ? new Date(now.getTime() - days * 86_400_000).toISOString() : null;
}
