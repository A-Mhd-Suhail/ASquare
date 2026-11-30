import { redactPersonal } from '../teaching/safety';

/** An answer a child or parent marked as wrong or worrying. Kept in this browser for the parent to read. */
export interface Report { id: string; at: string; profileId: string; title: string; question: string; answer: string }

type KeyValue = Pick<Storage, 'getItem' | 'setItem'>;
const KEY = 'avt:v1:reports';
const MAX = 50;

export function readReports(storage: KeyValue = localStorage): Report[] {
  try { return JSON.parse(storage.getItem(KEY) ?? '[]') as Report[]; } catch { return []; }
}

export function addReport(report: Omit<Report, 'id' | 'at'>, storage: KeyValue = localStorage): boolean {
  const entry: Report = {
    id: crypto.randomUUID(), at: new Date().toISOString(), profileId: report.profileId, title: report.title.slice(0, 120),
    question: redactPersonal(report.question).slice(0, 500), answer: redactPersonal(report.answer).slice(0, 1500),
  };
  try { storage.setItem(KEY, JSON.stringify([entry, ...readReports(storage)].slice(0, MAX))); return true; } catch { return false; }
}

/** Removes one report, or all of one child's. */
export function removeReport(id: string | undefined, storage: KeyValue = localStorage, profileId?: string) {
  const keep = readReports(storage).filter((r) => (profileId ? r.profileId !== profileId : r.id !== id));
  try { storage.setItem(KEY, JSON.stringify(keep)); } catch { /* private mode */ }
}
