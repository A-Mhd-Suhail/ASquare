/** The daily streak: finishing at least one game on a day keeps it alive. Kept on this device, per student. */
export interface Streak { days: string[]; points: number }

const key = (student: string) => `avt:v1:streak:${student}`;
export const dayOf = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const before = (day: string) => { const [y, m, d] = day.split('-').map(Number); return dayOf(new Date(y, m - 1, d - 1)); };

/** Days in a row ending today, or yesterday when today has not been played yet. */
export function currentStreak(days: string[], today: string): number {
  const played = new Set(days);
  let day = played.has(today) ? today : before(today);
  let count = 0;
  while (played.has(day)) { count++; day = before(day); }
  return count;
}

export function bestStreak(days: string[]): number {
  const played = new Set(days);
  let best = 0;
  for (const day of played) {
    if (played.has(before(day))) continue;
    let count = 0;
    const [y, m, d] = day.split('-').map(Number);
    while (played.has(dayOf(new Date(y, m - 1, d + count)))) count++;
    best = Math.max(best, count);
  }
  return best;
}

export function readStreak(student: string): Streak {
  try {
    const saved = JSON.parse(localStorage.getItem(key(student)) ?? 'null') as Streak | null;
    if (saved && Array.isArray(saved.days)) return { days: saved.days, points: Number(saved.points) || 0 };
  } catch { /* private mode, or damaged: start again */ }
  return { days: [], points: 0 };
}

export function recordRound(student: string, score: number, now = new Date()): Streak {
  const old = readStreak(student);
  const today = dayOf(now);
  const next = { days: [...old.days.filter((d) => d !== today), today].slice(-400), points: old.points + Math.max(0, Math.round(score)) };
  try { localStorage.setItem(key(student), JSON.stringify(next)); } catch { /* private mode */ }
  return next;
}
