'use client';

import { useCallback, useEffect, useState } from 'react';
import { COLOURS, Ring } from '@/components/parent/Charts';

interface Today { used: number; limit: number; perLesson: number; everyoneUsed: number; everyoneLimit: number }

/** What this student has left today, in pictures. */
export function MyLimits({ student }: { student: string }) {
  const [today, setToday] = useState<Today | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    const response = await fetch(`/api/limits?student=${encodeURIComponent(student)}`, { cache: 'no-store' }).catch(() => null);
    if (!response?.ok) return setFailed(true);
    setToday((await response.json()) as Today);
    setFailed(false);
  }, [student]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads today's count after mounting.
  useEffect(() => { void load(); }, [load]);

  return (
    <section id="limits" aria-labelledby="limits-title" data-testid="my-limits" className="panel scroll-mt-4">
      <h2 id="limits-title" className="text-xl font-bold">My limits</h2>
      <p className="mt-1 text-soft">Questions for your AI teacher today. They fill up again at midnight.</p>
      {failed && <p role="alert" className="mt-3">Your limits could not be loaded. <button type="button" className="link" onClick={() => void load()}>Try again</button></p>}
      {!today && !failed && <p role="status" className="mt-3">Counting…</p>}
      {today && (
        <div className="ring-grid mt-4">
          <Ring label="My questions today" used={today.used} limit={today.limit} unit="questions" colour={COLOURS[2]} note={`Up to ${today.perLesson.toLocaleString('en-IN')} in one lesson`} />
          <Ring label="Everyone together" used={today.everyoneUsed} limit={today.everyoneLimit} unit="questions" colour={COLOURS[6]} note="Everyone who uses this app" />
        </div>
      )}
    </section>
  );
}
