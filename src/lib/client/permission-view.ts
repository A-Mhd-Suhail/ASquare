/**
 * What the Parent area shows for each permission. A permission is only ever shown
 * as granted when the server has it saved: a ticked box alone is "pending".
 */
export type ItemState = 'granted' | 'not-granted' | 'pending' | 'error';

export interface Saved { granted: string[]; stale: string[] }

export function itemState(purpose: string, view: { saved: Saved | null; draft: string[]; saving: boolean; failed: boolean }): ItemState {
  const { saved, draft, saving, failed } = view;
  if (!saved) return failed ? 'error' : 'pending';
  const granted = saved.granted.includes(purpose);
  const changed = granted !== draft.includes(purpose);
  if (saving) return changed ? 'pending' : granted ? 'granted' : 'not-granted';
  if (changed) return failed ? 'error' : 'pending';
  return granted ? 'granted' : 'not-granted';
}

export type Overall = 'all' | 'some' | 'none' | 'renew' | 'not-needed';

export function overallState(offered: string[], saved: Saved): Overall {
  if (!offered.length) return 'not-needed';
  const count = offered.filter((p) => saved.granted.includes(p)).length;
  if (count === offered.length) return 'all';
  if (count) return 'some';
  return offered.some((p) => saved.stale.includes(p)) ? 'renew' : 'none';
}

export const OVERALL_LABELS: Record<Overall, string> = {
  all: 'Permissions granted', some: 'Partly granted', none: 'Not granted', renew: 'Needs permission again', 'not-needed': 'No permission needed',
};
