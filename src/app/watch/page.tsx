'use client';

import Link from 'next/link';
import { useState } from 'react';
import { SiteHeader } from '@/components/ui/SiteHeader';
import { SUBJECT_TITLES, topicsFor } from '@/lib/curriculum';
import { CLASS_IDS, GRADES, type GradeId } from '@/lib/grades';
import { useLearner } from '@/lib/client/learner';

/**
 * Distraction-free videos: Nebula's own animated board lessons, one at a time. No advertisements, no
 * suggested videos, no comments and nothing plays by itself after a lesson ends.
 */
export default function WatchPage() {
  const { profile } = useLearner();
  const [chosen, setChosen] = useState<GradeId | null>(null);
  const [find, setFind] = useState('');
  const grade = chosen ?? profile?.grade ?? 'c6';
  const wanted = find.trim().toLowerCase();
  const topics = topicsFor(grade).filter((t) => !wanted || `${t.title} ${t.chapter} ${SUBJECT_TITLES[t.subject]}`.toLowerCase().includes(wanted));
  return (
    <>
      <SiteHeader plain title="Watch" />
      <main id="main" className="page space-y-5">
        <h1 className="font-display text-3xl font-bold">Watch lessons, without distractions</h1>
        <p className="max-w-2xl text-soft">Each lesson is drawn and explained on the board for you. There are no advertisements, no suggested videos and no comments, and nothing starts by itself when a lesson ends. Stop any time to ask why.</p>
        <div role="group" aria-label="Class" className="seg flex-wrap">
          {CLASS_IDS.map((g) => <button key={g} type="button" aria-pressed={g === grade} onClick={() => setChosen(g)}>{GRADES[g].label}</button>)}
        </div>
        <label className="block max-w-md font-bold">Find a lesson<input type="search" className="field mt-1 block w-full" value={find} onChange={(e) => setFind(e.target.value)} /></label>
        <ul className="fill-row [--min:16rem]">
          {topics.slice(0, 90).map((t) => (
            <li key={t.id} className="panel flex flex-col gap-2" data-testid="watch-topic">
              <p className="text-sm text-soft">{SUBJECT_TITLES[t.subject]}, {t.chapter}</p>
              <p className="font-display text-lg font-bold">{t.title}</p>
              <Link href={`/classroom?topic=${t.id}`} className="btn btn-sun mt-auto self-start" aria-label={`Watch ${t.title}`}>Watch</Link>
            </li>
          ))}
        </ul>
        {!topics.length && <p className="text-soft">No lesson matches that.</p>}
      </main>
    </>
  );
}
