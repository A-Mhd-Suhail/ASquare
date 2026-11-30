'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ProgressEntry, SessionSummary } from '../storage/types';
import { useLearner } from './learner';

interface Data { profileId: string; sessions: SessionSummary[]; progress: ProgressEntry[] }

/** Lessons and progress for the current child only. */
export function useLearningData() {
  const { store, profile } = useLearner();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    if (!store || !profile) return;
    try {
      const [sessions, progress] = await Promise.all([store.listSessions(profile.id), store.getProgress(profile.id)]);
      setData({ profileId: profile.id, sessions, progress });
      setFailed(false);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  }, [store, profile]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads saved data for the selected child.
  useEffect(() => { void load(); }, [load]);
  // Never show one child's data while another's is loading.
  const current = data && data.profileId === profile?.id ? data : null;
  return { sessions: current?.sessions ?? [], progress: current?.progress ?? [], loading: !current && !failed, failed, reload: load };
}

export const formatWhen = (iso: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
