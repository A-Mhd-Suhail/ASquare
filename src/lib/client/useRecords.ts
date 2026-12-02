'use client';

import { useCallback, useEffect, useState } from 'react';
import { authHeaders } from './supabase';
import { useLearner } from './learner';
import type { LearnerRecord, ProgressEntry, SessionSummary } from '../storage/types';
import type { Attempt } from '../tests/types';
import type { WorkRecord } from '../work/check';
import type { MaterialSummary } from '../server/materials';

export interface StudentData { profileId: string; sessions: SessionSummary[]; progress: ProgressEntry[]; tests: Attempt[]; work: WorkRecord[] }

/** Everything saved about one student, never mixed with another's. */
export function useStudentData(profileId: string | undefined) {
  const { store } = useLearner();
  const [data, setData] = useState<StudentData | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    if (!store || !profileId) return;
    const records = <T extends LearnerRecord>(kind: 'test' | 'work') => store.listRecords<T>(profileId, kind);
    try {
      const [sessions, progress, tests, work] = await Promise.all([store.listSessions(profileId), store.getProgress(profileId), records<Attempt>('test'), records<WorkRecord>('work')]);
      setData({ profileId, sessions, progress, tests, work });
      setFailed(false);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  }, [store, profileId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads saved data for the chosen student.
  useEffect(() => { void load(); }, [load]);
  return { data: data && data.profileId === profileId ? data : null, failed, reload: load };
}

/** One student's uploaded books, from the server. */
export function useBooks(profileId: string | undefined) {
  const [found, setFound] = useState<{ ref?: string; books: MaterialSummary[] | null; problem: string }>({ books: null, problem: '' });
  const load = useCallback(async () => {
    if (!profileId) return;
    const response = await fetch(`/api/materials?studentRef=${encodeURIComponent(profileId)}`, { cache: 'no-store', headers: await authHeaders() }).catch(() => null);
    const body = (await response?.json().catch(() => null)) as { materials?: MaterialSummary[]; error?: string } | null;
    setFound(response?.ok && body?.materials ? { ref: profileId, books: body.materials, problem: '' } : { ref: profileId, books: null, problem: body?.error ?? 'The books could not be loaded.' });
  }, [profileId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the list from the server.
  useEffect(() => { void load(); }, [load]);
  const current = found.ref === profileId ? found : { books: null, problem: '' };
  return { books: current.books, problem: current.problem, reload: load };
}
