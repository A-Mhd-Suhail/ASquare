/** When a student used the app on this device: minutes for each day and hour. Nothing about what was typed. */
export interface Day { minutes: number; hours: Record<string, number> }
export type Activity = Record<string, Day>;

const key = (student: string) => `avt:v1:usage:${student}`;
const KEPT_DAYS = 90;
export const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export function readActivity(student: string): Activity {
  try { return JSON.parse(localStorage.getItem(key(student)) ?? '{}') as Activity; } catch { return {}; }
}

export function addMinutes(activity: Activity, minutes: number, now: Date): Activity {
  const day = dayKey(now);
  const hour = String(now.getHours());
  const old = activity[day] ?? { minutes: 0, hours: {} };
  const next = { ...activity, [day]: { minutes: old.minutes + minutes, hours: { ...old.hours, [hour]: (old.hours[hour] ?? 0) + minutes } } };
  return Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b)).slice(-KEPT_DAYS));
}

/** Counts the time this tab is on screen for the student logged in. Returns how to stop. */
export function trackActivity(student: string): () => void {
  const count = (minutes: number) => {
    if (document.visibilityState !== 'visible') return;
    try { localStorage.setItem(key(student), JSON.stringify(addMinutes(readActivity(student), minutes, new Date()))); } catch { /* storage unavailable */ }
  };
  count(0);
  const timer = window.setInterval(() => count(0.5), 30_000);
  return () => window.clearInterval(timer);
}

/** The last so many days, oldest first, with nothing missed out. */
export function lastDays(count: number, now = new Date()): string[] {
  return Array.from({ length: count }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - (count - 1 - i)); return dayKey(d); });
}
