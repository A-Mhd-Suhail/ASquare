'use client';

import { useCallback, useEffect, useState } from 'react';
import { asStyle, DEFAULT_STYLE, type LearningStyle } from '../teaching/style';

/**
 * What a student likes, kept per student on this device. These are learning preferences only: they never change the
 * class the school enrolled the student in (only the school administrator can do that, on the server).
 */
export interface LearningPrefs {
  style: LearningStyle;
  /** Subjects the student wants to see first. */
  subjects: string[];
  /** Extra classes (levels) the student wants to explore, such as "c7". The enrolled class is not one of these. */
  extraLevels: string[];
  /** Topic ids the student picked to study. */
  topics: string[];
}

export const DEFAULT_PREFS: LearningPrefs = { style: DEFAULT_STYLE, subjects: [], extraLevels: [], topics: [] };
const key = (id: string) => `nebula:prefs:${id}`;
const strings = (value: unknown, max: number) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string').slice(0, max) : []);

export function readPrefs(id: string): LearningPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(key(id)) ?? '{}') as Partial<LearningPrefs>;
    return { style: asStyle(raw.style), subjects: strings(raw.subjects, 20), extraLevels: strings(raw.extraLevels, 12), topics: strings(raw.topics, 40) };
  } catch { return DEFAULT_PREFS; }
}

export function writePrefs(id: string, prefs: LearningPrefs) {
  try { localStorage.setItem(key(id), JSON.stringify(prefs)); window.dispatchEvent(new CustomEvent('nebula:prefs', { detail: id })); } catch { /* private mode */ }
}

/** The student's preferences, kept in step across the page (and other tabs). */
export function useLearningPrefs(id: string) {
  const [prefs, setPrefs] = useState<LearningPrefs>(() => (typeof window === 'undefined' ? DEFAULT_PREFS : readPrefs(id)));
  useEffect(() => {
    const again = (event: Event) => { if (!(event instanceof CustomEvent) || event.detail === id) setPrefs(readPrefs(id)); };
    const other = (event: StorageEvent) => { if (event.key === key(id)) setPrefs(readPrefs(id)); };
    window.addEventListener('nebula:prefs', again);
    window.addEventListener('storage', other);
    return () => { window.removeEventListener('nebula:prefs', again); window.removeEventListener('storage', other); };
  }, [id]);
  const update = useCallback((patch: Partial<LearningPrefs>) => { const next = { ...readPrefs(id), ...patch }; writePrefs(id, next); setPrefs(next); }, [id]);
  return { prefs, update };
}
