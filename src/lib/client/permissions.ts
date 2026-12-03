'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { authHeaders } from './supabase';

export interface Notice {
  version: string;
  items: { purpose: string; title: string; provider: string; data: string; terms: string[] }[];
  /** What the server has saved and would act on now. */
  granted: string[];
  stale: string[];
  grantedAt: string | null;
  codeRequired: boolean;
  canGrant: boolean;
  /** The AI teachers a parent can choose between. Empty when there is no choice. */
  teachers: { id: string; name: string }[];
  /** The one these items and ticks are about. */
  teacher: string | null;
}

export async function readNotice(studentRef: string, teacher?: string): Promise<Notice> {
  const response = await fetch(`/api/consent?studentRef=${encodeURIComponent(studentRef)}${teacher ? `&teacher=${encodeURIComponent(teacher)}` : ''}`, { cache: 'no-store', headers: await authHeaders(), signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Permissions could not be read (${response.status}).`);
  return (await response.json()) as Notice;
}

/** The saved permissions for one student, read from the server. */
export function useNotice(studentRef: string) {
  const [found, setFound] = useState<{ ref: string; notice: Notice | null; failed: boolean }>({ ref: studentRef, notice: null, failed: false });
  /** The AI teacher the parent is looking at, kept while the permissions are read again. */
  const looking = useRef<string | undefined>(undefined);
  const load = useCallback(async (teacher?: string) => {
    if (teacher) looking.current = teacher;
    try {
      const notice = await readNotice(studentRef, looking.current);
      setFound({ ref: studentRef, notice, failed: false });
      return notice;
    } catch (error) {
      console.error(error);
      // What was read before may no longer be true, so it is not shown.
      setFound({ ref: studentRef, notice: null, failed: true });
      return null;
    }
  }, [studentRef]);
  useEffect(() => { void load(); }, [load]);
  const current = found.ref === studentRef ? found : { notice: null, failed: false };
  return { notice: current.notice, failed: current.failed, load };
}
