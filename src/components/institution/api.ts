'use client';

import { createContext, useContext } from 'react';
import { dateKey, type DemoRole, type InstitutionView } from '@/lib/institution';

export type Sent<T = Record<string, unknown>> = { ok: true; data: T } | { ok: false; error: string };

/** Set while looking around the demo: everything then goes to the made-up school. */
let demo: DemoRole | null = null;
let demoWho: string | undefined;
export const setDemo = (role: DemoRole | null, who?: string) => { demo = role; demoWho = role ? who : undefined; };
const KEY = 'avt:demo-school';
const steps = (): { as: DemoRole; who?: string; body: object }[] => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? '[]'); } catch { return []; } };
export const resetDemo = () => { try { sessionStorage.removeItem(KEY); } catch { /* private mode */ } };

export async function demoCall(as: DemoRole, next?: object, who?: string): Promise<{ view: InstitutionView; result: unknown; problem: string } | null> {
  const response = await fetch('/api/institution/demo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ as, who, today: dateKey(new Date()), steps: steps(), next }) }).catch(() => null);
  return response?.ok ? await response.json() : null;
}

export async function send<T = Record<string, unknown>>(body: object): Promise<Sent<T>> {
  if (demo) {
    const done = await demoCall(demo, body, demoWho);
    if (!done) return { ok: false, error: 'The demo could not be reached.' };
    if (done.problem) return { ok: false, error: done.problem };
    // Asking the assistant changes nothing, so it is not replayed.
    if ((body as { action: string }).action !== 'assistant') try { sessionStorage.setItem(KEY, JSON.stringify([...steps(), { as: demo, who: demoWho, body }].slice(-30))); } catch { /* private mode */ }
    return { ok: true, data: done.result as T };
  }
  const response = await fetch('/api/institution', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  const data = await response?.json().catch(() => null);
  if (response?.ok) return { ok: true, data: data as T };
  return { ok: false, error: data?.error ?? 'That did not work. Check the internet connection.' };
}

/** The logged-in person's institution, and a way to read it again after a change. */
export const School = createContext<{ view: InstitutionView; reload(): Promise<void> } | null>(null);
export function useSchool() {
  const school = useContext(School);
  if (!school) throw new Error('useSchool outside the portal');
  return school;
}

export const personName = (view: InstitutionView, id: string) => view.people.find((p) => p.id === id)?.name ?? id;
export const studentsOf = (view: InstitutionView, className: string) => view.people.filter((p) => p.role === 'student' && p.className === className).sort((a, b) => a.name.localeCompare(b.name));
/** The classes this person teaches or learns in. Leaders see every class. */
export function myClasses(view: InstitutionView): string[] {
  const { me } = view;
  if (me.role === 'student') return me.className ? [me.className] : [];
  if (me.role === 'teacher') return [...new Set([...view.periods.filter((p) => p.teacherId === me.id).map((p) => p.className), ...(me.className ? [me.className] : [])])].sort();
  return view.classes;
}
