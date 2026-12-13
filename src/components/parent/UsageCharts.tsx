'use client';

import { useState } from 'react';
import { lastDays, readActivity } from '@/lib/client/activity';
import { formatWhen } from '@/lib/client/useLearningData';
import { currentStreak, dayOf, readStreak } from '@/lib/games/streak';
import { SUBJECT_TITLES } from '@/lib/curriculum';
import { SUBJECT_IDS } from '@/lib/curriculum/types';
import type { Attempt } from '@/lib/tests/types';
import type { ProgressEntry, SessionSummary } from '@/lib/storage/types';
import { Bars, COLOURS, Line, Pie, type Point } from './Charts';
import type { studentSummary } from '@/lib/tests/report';

const short = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const TIMES = [['Night', 0, 5], ['Morning', 5, 12], ['Noon', 12, 16], ['Evening', 16, 20], ['Late', 20, 24]] as const;

/** When the student studies, how much, and how it is going. */
export function UsageCharts({ student, name, subjects, progress, sessions, tests }: {
  student: string; name: string; subjects: ReturnType<typeof studentSummary>['subjects']; progress: ProgressEntry[]; sessions: SessionSummary[]; tests: Attempt[];
}) {
  // A subject keeps its colour everywhere on the page.
  const colourOf = (id?: string) => COLOURS[Math.max(0, subjects.findIndex((s) => s.subject === id)) % COLOURS.length];
  const topics = progress.filter((p) => p.completed + p.explored > 0).sort((a, b) => b.lastAt.localeCompare(a.lastAt)).slice(0, 8);
  const mostDone = Math.max(1, ...topics.map((t) => t.completed));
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
    return { label, value, tip: `${label}: ${value} minutes`, colour: COLOURS[TIMES.findIndex(([l]) => l === label)] };
  });
  const finished = SUBJECT_IDS.map((id) => {
    const value = progress.reduce((n, p) => (p.subject === id ? n + p.completed : n), 0);
    return { label: SUBJECT_TITLES[id], value, tip: `${SUBJECT_TITLES[id]}: ${value} lessons`, colour: colourOf(id) };
  });
  const marks: Point[] = [...tests].filter((t) => t.marked > 0).sort((a, b) => a.at.localeCompare(b.at)).slice(-12)
    .map((t) => { const value = Math.round((t.correct / t.marked) * 100); const day = short(dayOf(new Date(t.at))); return { label: day, value, tip: `${day}, ${t.paper.title}: ${value}%` }; });
  const asked = progress.reduce((n, p) => n + p.checksAsked, 0);
  const right = progress.reduce((n, p) => n + p.checksCorrect, 0);
  const answers = [{ label: 'Right', value: right, tip: `Right: ${right}`, colour: '#008a17' }, { label: 'Not right', value: asked - right, tip: `Not right: ${asked - right}`, colour: '#ec4647' }];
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
      <h3 className="text-xl font-bold">What {name} has learned</h3>
      <div className="chart-grid">
        <Pie title="Lessons by subject" note="All lessons finished" points={finished} unit="Lessons" empty="No lessons finished yet." />
        <figure className="chart-card" data-testid="subject-progress">
          <figcaption><strong>Subject progress</strong><span>Lessons done out of all lessons</span></figcaption>
          <ul className="rings">
            {subjects.map((s) => (
              <li key={s.subject}>
                <svg viewBox="0 0 42 42" role="img" aria-label={`${s.title}: ${s.completed} of ${s.total} lessons completed`}>
                  <circle cx="21" cy="21" r="15.9155" fill="none" strokeWidth="6" stroke={colourOf(s.subject)} opacity="0.18" />
                  {s.completed > 0 && <circle className="chart-slice" cx="21" cy="21" r="15.9155" fill="none" strokeWidth="6" strokeLinecap="round" stroke={colourOf(s.subject)} pathLength={100} strokeDasharray={`${Math.min(100, (s.completed / Math.max(1, s.total)) * 100)} 100`} transform="rotate(-90 21 21)" />}
                  <text x="21" y="24" textAnchor="middle" className="chart-total">{Math.round((s.completed / Math.max(1, s.total)) * 100)}%</text>
                </svg>
                <strong>{s.title}</strong>
                <span>{s.completed} of {s.total}{s.tested ? ', test taken' : s.due ? ', test ready' : ''}</span>
              </li>
            ))}
          </ul>
        </figure>
        <figure className="chart-card" data-testid="topics">
          <figcaption><strong>Latest topics</strong><span>Times each lesson was finished, and answers right</span></figcaption>
          {topics.length ? (
            <ul className="topic-bars">
              {topics.map((t) => (
                <li key={t.key}>
                  <span><strong>{t.title}</strong><span>{t.completed ? `${t.completed} finished` : 'started'}{t.checksAsked ? `, ${t.checksCorrect} of ${t.checksAsked} right` : ''}</span></span>
                  <i aria-hidden="true"><b style={{ width: `${Math.max(6, (t.completed / mostDone) * 100)}%`, background: colourOf(t.subject) }} /></i>
                </li>
              ))}
            </ul>
          ) : <p className="chart-empty">No topics yet. They appear after the first lesson.</p>}
        </figure>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-bold">When and how {name} studies</h3>
        <div className="seg" role="group" aria-label="Period">{[7, 14, 30].map((n) => <button key={n} type="button" aria-pressed={range === n} onClick={() => setRange(n)}>{n} days</button>)}</div>
      </div>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">{facts.map(([label, value], i) => <div key={label} className="stat-tile" data-hue={i}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="chart-grid">
        <Bars title="Minutes each day" points={time} unit="Minutes" empty="No time recorded in this period yet." />
        <Pie title="Time of day" note="When the app is used, in minutes" points={clock} unit="Minutes" empty="No time recorded in this period yet." />
        <Line title="Test scores" note="Latest 12 tests, out of 100" points={marks} unit="Percent" empty="No marked tests yet." colour={COLOURS[6]} />
        <Pie title="Questions in lessons" note="Answers to the teacher’s checks" points={answers} unit="Answers" empty="No questions answered yet." />
      </div>
      <p className="text-sm text-soft">Time is counted on this device while the app is on screen{used.length ? `, since ${short(used[0])}` : ', starting from today'}.</p>
    </section>
  );
}
