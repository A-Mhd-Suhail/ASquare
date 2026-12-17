'use client';

import type { Message } from '@/lib/club';

/** Set while showing the demo: every request then goes to a made-up network in this browser tab. */
let demo: { send(body: Record<string, unknown>): { ok: true; data?: unknown } | { ok: false; error: string }; messages(friend: string): Message[] | null } | null = null;
export const setClubDemo = (value: typeof demo) => { demo = value; };

/** The messages with one friend. */
export async function readChat(friend: string): Promise<{ messages?: Message[]; problem?: string }> {
  if (demo) { const messages = demo.messages(friend); return messages ? { messages } : { problem: 'Connect with them first.' }; }
  try {
    const response = await fetch(`/api/club?chat=${encodeURIComponent(friend)}`);
    const data = await response.json();
    return response.ok ? { messages: data.messages } : { problem: data.error };
  } catch { return { problem: 'No internet connection.' }; }
}

export async function send<T = { ok: true }>(body: object): Promise<{ data?: T; problem?: string }> {
  if (demo) { const done = demo.send(body as Record<string, unknown>); return done.ok ? { data: done.data as T } : { problem: done.error }; }
  try {
    const response = await fetch('/api/club', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => null);
    return response.ok ? { data: data as T } : { problem: data?.error ?? 'That did not work. Try again.' };
  } catch {
    return { problem: 'No internet connection. Try again.' };
  }
}

/** Does something on the server, then reads the page again. Answers whether it worked. */
export type Run = (body: object) => Promise<boolean>;

export const when = (at: string) => new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export function ago(at: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - new Date(at).getTime()) / 60_000));
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h`;
  return minutes < 10080 ? `${Math.floor(minutes / 1440)} d` : when(at);
}

const PATHS = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 4.5a3.3 3.3 0 0 1 0 6.3M17.5 14.8c2.1.6 3.5 2.4 3.5 5.2',
  chat: 'M4 5h16v11H10l-5 4v-4H4z',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6',
  heart: 'M12 20S4 15 4 9.2A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.2C20 15 12 20 12 20z',
  send: 'M4 12 20 4l-5 16-3-7z',
  back: 'M15 5l-7 7 7 7',
} as const;
export function Icon({ name, filled }: { name: keyof typeof PATHS; filled?: boolean }) {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>;
}

export function Face({ avatar, size }: { avatar: string; size?: 'big' | 'small' }) {
  return <span className="campus-face" data-size={size} aria-hidden="true">{avatar}</span>;
}
