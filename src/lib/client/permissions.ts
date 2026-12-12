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

/**
 * Fetches, trying once more when the server is waking up (a slow first answer or a 5xx) or the connection drops.
 * A host that runs the server on demand can take many seconds to answer the first request after a quiet spell.
 */
export async function reliableFetch(url: string, init: RequestInit = {}, wait = 30_000): Promise<Response> {
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(wait) });
      if (response.status < 500 || attempt === 1) return response;
      last = new Error(`Server answered ${response.status}.`);
    } catch (error) {
      last = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 800));
  }
  throw last;
}

/** `reason` is the server's own words for a parent, when it gave any. */
class NoticeError extends Error {
  constructor(readonly reason: string, status: number) { super(`Permissions could not be read (${status}).`); }
}

export async function readNotice(studentRef: string, teacher?: string): Promise<Notice> {
  const response = await reliableFetch(`/api/consent?studentRef=${encodeURIComponent(studentRef)}${teacher ? `&teacher=${encodeURIComponent(teacher)}` : ''}`, { cache: 'no-store', headers: await authHeaders() });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new NoticeError(body?.error ?? '', response.status);
  }
  return (await response.json()) as Notice;
}

/** The saved permissions for one student, read from the server. */
export function useNotice(studentRef: string) {
  const [found, setFound] = useState<{ ref: string; notice: Notice | null; failed: boolean; reason?: string }>({ ref: studentRef, notice: null, failed: false });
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
      setFound({ ref: studentRef, notice: null, failed: true, reason: error instanceof NoticeError ? error.reason : '' });
      return null;
    }
  }, [studentRef]);
  useEffect(() => { void load(); }, [load]);
  const current = found.ref === studentRef ? found : { notice: null, failed: false };
  return { notice: current.notice, failed: current.failed, reason: 'reason' in current ? current.reason : '', load };
}
