'use client';

import { useState } from 'react';
import { lastDays, readActivity } from '@/lib/client/activity';
import { formatWhen } from '@/lib/client/useLearningData';
import { currentStreak, dayOf, readStreak } from '@/lib/games/streak';
import { SUBJECT_TITLES } from '@/lib/curriculum';
import { SUBJECT_IDS } from '@/lib/curriculum/types';
import type { Attempt } from '@/lib/tests/types';
import type { ProgressEntry, SessionSummary } from '@/lib/storage/types';
import { Bars, Line, Pie, type Point } from './Charts';

const short = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const TIMES = [['Night', 0, 5], ['Morning', 5, 12], ['Noon', 12, 16], ['Evening', 16, 20], ['Late', 20, 24]] as const;

/** When the student studies, how much, and how it is going. */
export function UsageCharts({ student, progress, sessions, tests }: {
  student: string; progress: ProgressEntry[]; sessions: SessionSummary[]; tests: Attempt[];
}) {
  const [range, setRange] = useState(14);
  const [activity] = useState(() => readActivity(student));
  const [streak] = useState(() => readStreak(student));
  const days = lastDays(range);
  const minutes = (day: string) => Math.round(activity[day]?.minutes ?? 0);
  const total = days.reduce((n, d) => n + minutes(d), 0);
  const active = days.filter((d) => activity[d]).length;
  const time: Point[] = days.map((d) => ({ label: short(d), value: minutes(d), tip: `${short(d)}: ${minutes(d)} minutes` }));
  const clock: Point[] = TIMES.map(([label, from, to]) => {
    const value = Math.round(days.reduce((n, d) => n + Object.entries(activity[d]?.hours ?? {}).reduce((s, [h, m]) => (Number(h) >= from && Number(h) < to ? s + m : s), 0), 0));
    return { label, value, tip: `${label}: ${value} minutes` };
  });
  const finished = SUBJECT_IDS.map((id) => {
    const value = progress.reduce((n, p) => (p.subject === id ? n + p.completed : n), 0);
    return { label: SUBJECT_TITLES[id], value, tip: `${SUBJECT_TITLES[id]}: ${value} lessons` };
  });
  const marks: Point[] = [...tests].filter((t) => t.marked > 0).sort((a, b) => a.at.localeCompare(b.at)).slice(-12)
    .map((t) => { const value = Math.round((t.correct / t.marked) * 100); const day = short(dayOf(new Date(t.at))); return { label: day, value, tip: `${day}, ${t.paper.title}: ${value}%` }; });
  const asked = progress.reduce((n, p) => n + p.checksAsked, 0);
  const right = progress.reduce((n, p) => n + p.checksCorrect, 0);
  const answers = [{ label: 'Right', value: right, tip: `Right: ${right}` }, { label: 'Not right', value: asked - right, tip: `Not right: ${asked - right}` }];
  const used = Object.keys(activity).sort();
  const lastUsed = [...sessions.map((s) => s.updatedAt), ...tests.map((t) => t.at)].sort().at(-1);
  const facts: [string, string][] = [
    ['Time learning', total < 60 ? `${total} min` : `${Math.floor(total / 60)} h ${total % 60} min`],
    ['Days used', `${active} of ${range}`],
    ['Game streak', `${currentStreak(streak.days, dayOf(new Date()))} days`],
    ['Last lesson or test', lastUsed ? formatWhen(lastUsed) : 'None yet'],
  ];
  return (
    <section className="space-y-3" aria-label="Activity graphs" data-testid="usage-charts">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-bold">Activity at a glance</h3>
        <div className="seg" role="group" aria-label="Period">{[7, 14, 30].map((n) => <button key={n} type="button" aria-pressed={range === n} onClick={() => setRange(n)}>{n} days</button>)}</div>
      </div>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">{facts.map(([label, value]) => <div key={label} className="panel"><dt className="text-soft">{label}</dt><dd className="font-display text-xl font-bold sm:text-2xl">{value}</dd></div>)}</dl>
      <div className="chart-grid">
        <Bars title="Minutes each day" points={time} unit="Minutes" empty="No time recorded in this period yet." />
        <Bars title="Time of day" note="When the app is used" points={clock} unit="Minutes" empty="No time recorded in this period yet." />
        <Pie title="Lessons by subject" note="All lessons finished" points={finished} unit="Lessons" empty="No lessons finished yet." />
        <Line title="Test scores" note="Latest 12 tests, out of 100" points={marks} unit="Percent" empty="No marked tests yet." />
        <Pie title="Questions in lessons" note="Answers to the teacher’s checks" points={answers} unit="Answers" empty="No questions answered yet." />
      </div>
      <p className="text-sm text-soft">Time is counted on this device while the app is on screen{used.length ? `, since ${short(used[0])}` : ', starting from today'}.</p>
    </section>
  );
}
