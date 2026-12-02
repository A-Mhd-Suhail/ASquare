'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { SUBJECT_TITLES, type SubjectId } from '@/lib/curriculum';
import { testDue } from '@/lib/tests/completion';
import type { Attempt } from '@/lib/tests/types';
import type { LearnerStore, Profile } from '@/lib/storage/types';

/** After the last lesson of a subject, offers its test. Never after an ordinary lesson. */
export function TestOffer({ profile, store, topicId, finished }: { profile: Profile; store: LearnerStore; topicId?: string; finished: boolean }) {
  const [due, setDue] = useState<SubjectId | null>(null);
  useEffect(() => {
    if (!finished || !topicId) return;
    let current = true;
    // A moment for the finished lesson to be saved.
    const timer = setTimeout(() => {
      Promise.all([store.getProgress(profile.id), store.listRecords<Attempt>(profile.id, 'test')])
        .then(([progress, tests]) => { if (current) setDue(testDue(profile, progress, tests, topicId)); })
        .catch((error) => console.error(error));
    }, 600);
    return () => { current = false; clearTimeout(timer); };
  }, [finished, topicId, store, profile]);
  if (!due || !finished) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-marigold bg-marigold-soft px-3 py-2" data-testid="test-offer">
      <p className="font-bold">You have finished all the {SUBJECT_TITLES[due]} lessons. Ready for the subject test?</p>
      <Link href={`/test?subject=${due}`} className="btn btn-sun">Take the test</Link>
      <button type="button" className="link" onClick={() => setDue(null)}>Later</button>
    </div>
  );
}
