'use client';

import { useCallback, useEffect, useState } from 'react';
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
}

export async function readNotice(studentRef: string): Promise<Notice> {
  const response = await fetch(`/api/consent?studentRef=${encodeURIComponent(studentRef)}`, { cache: 'no-store', headers: await authHeaders() });
  if (!response.ok) throw new Error(`Permissions could not be read (${response.status}).`);
  return (await response.json()) as Notice;
}

/** The saved permissions for one student, read from the server. */
export function useNotice(studentRef: string) {
  const [found, setFound] = useState<{ ref: string; notice: Notice | null; failed: boolean }>({ ref: studentRef, notice: null, failed: false });
  const load = useCallback(async () => {
    try {
      const notice = await readNotice(studentRef);
      setFound({ ref: studentRef, notice, failed: false });
      return notice;
    } catch (error) {
      console.error(error);
      // What was read before may no longer be true, so it is not shown.
      setFound({ ref: studentRef, notice: null, failed: true });
      return null;
    }
  }, [studentRef]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the saved permissions from the server.
  useEffect(() => { void load(); }, [load]);
  const current = found.ref === studentRef ? found : { notice: null, failed: false };
  return { notice: current.notice, failed: current.failed, load };
}
