'use client';

import { useMemo, useState } from 'react';
import { DAYS, classesOn, dateKey, monthGrid, weekday, type DayClass } from '@/lib/institution';
import { myClasses, send, useSchool } from './api';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const longDate = (date: string) => `${DAYS[weekday(date)]}, ${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;

/** The classes of one day that this person teaches or learns. */
export function useDay(date: string): DayClass[] {
  const { view } = useSchool();
  return useMemo(() => {
    const mine = new Set(myClasses(view));
    const all = classesOn(date, { ...view, termStart: view.institution.termStart });
    return view.me.role === 'teacher' ? all.filter((c) => c.teacherId === view.me.id) : all.filter((c) => mine.has(c.className));
  }, [view, date]);
}

/** A month of school days. Tapping a date shows that day's classes, topics and notes. */
export function Calendar({ initial }: { initial?: string }) {
  const { view } = useSchool();
  const today = dateKey(new Date());
  const [chosen, setChosen] = useState(initial ?? today);
  const [month, setMonth] = useState(() => ({ y: Number(chosen.slice(0, 4)), m: Number(chosen.slice(5, 7)) - 1 }));
  const days = new Set(view.periods.filter((p) => myClasses(view).includes(p.className) || p.teacherId === view.me.id).map((p) => p.day));
  const noted = new Set(view.notes.map((n) => n.date));
  const go = (step: number) => setMonth(({ y, m }) => ({ y: m + step < 0 ? y - 1 : m + step > 11 ? y + 1 : y, m: (m + step + 12) % 12 }));
  return (
    <div className="inst-cal-wrap">
      <div className="inst-cal" aria-label="Calendar">
        <div className="inst-cal-head">
          <button type="button" className="btn btn-quiet" aria-label="Previous month" onClick={() => go(-1)}>‹</button>
          <h3 aria-live="polite">{MONTHS[month.m]} {month.y}</h3>
          <button type="button" className="btn btn-quiet" aria-label="Next month" onClick={() => go(1)}>›</button>
        </div>
        <table className="inst-cal-grid">
          <thead><tr>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <th key={d} scope="col">{d}</th>)}</tr></thead>
          <tbody>
            {monthGrid(month.y, month.m).map((week, i) => (
              <tr key={i}>
                {week.map((date, j) => (
                  <td key={j}>
                    {date && (
                      <button type="button" className="inst-day" aria-pressed={chosen === date} aria-label={`${longDate(date)}${days.has(weekday(date)) ? ', classes' : ''}`}
                        data-today={date === today || undefined} data-classes={days.has(weekday(date)) || undefined} onClick={() => setChosen(date)}>
                        <span>{Number(date.slice(8))}</span>
                        {noted.has(date) && <i className="inst-dot" aria-hidden="true" />}
                      </button>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-soft">Bold dates have classes. A dot means notes were added.</p>
      </div>
      <DayPanel date={chosen} />
    </div>
  );
}

export function DayPanel({ date }: { date: string }) {
  const { view, reload } = useSchool();
  const classes = useDay(date);
  const notes = view.notes.filter((n) => n.date === date && myClasses(view).includes(n.className));
  const other = notes.filter((n) => !classes.some((c) => c.className === n.className && c.subject === n.subject));
  const canPlan = (c: DayClass) => !view.me.parent && (view.me.role === 'admin' || view.me.role === 'hm' || c.teacherId === view.me.id);
  return (
    <section className="inst-dayp" aria-labelledby="day-title">
      <h3 id="day-title" className="text-xl font-bold">{longDate(date)}</h3>
      {classes.length ? (
        <ol className="inst-periods">
          {classes.map((c) => {
            const its = notes.filter((n) => n.className === c.className && n.subject === c.subject);
            const over = date < dateKey(new Date());
            return (
              <li key={c.periodId} data-testid="day-class">
                <span className="inst-time tnum">{c.start}–{c.end}</span>
                <details className="min-w-0 flex-1">
                  <summary className="cursor-pointer">
                    <span className="font-bold">{c.subject}</span> <span className="text-soft">for {c.className}, {c.teacherName}</span>
                    <span className="inst-topic block">{c.topic}{c.totalTopics > 0 && !c.planned && <span className="text-soft"> (topic {c.topicNumber} of {c.totalTopics})</span>}</span>
                    <span className="inst-badge">{its.length ? 'Open class notes' : over ? 'Class over, no notes yet' : 'Notes come after class'}</span>
                  </summary>
                  <div className="mt-2 space-y-2">
                    {its.length ? its.map((n) => <NoteCard key={n.id} note={n} />) : <p className="text-sm text-soft">No notes yet. They appear here when the teacher ends the class with the classroom camera, or when the Head Master adds them.</p>}
                    {canPlan(c) && <PlanTopic date={date} c={c} done={reload} />}
                  </div>
                </details>
              </li>
            );
          })}
        </ol>
      ) : <p className="text-soft">No classes on this day.</p>}
      {other.length > 0 && (
        <div className="space-y-2">
          <h4 className="font-bold">Other notes from this day</h4>
          {other.map((n) => <NoteCard key={n.id} note={n} />)}
        </div>
      )}
    </section>
  );
}

function PlanTopic({ date, c, done }: { date: string; c: DayClass; done(): Promise<void> }) {
  const [topic, setTopic] = useState('');
  const [problem, setProblem] = useState('');
  return (
    <details className="mt-1 text-sm">
      <summary className="link">Change topic for this day</summary>
      <form className="mt-2 flex flex-wrap gap-2" onSubmit={async (e) => {
        e.preventDefault();
        const sent = await send({ action: 'plan', date, periodId: c.periodId, topic });
        setProblem(sent.ok ? '' : sent.error);
        if (sent.ok) { setTopic(''); await done(); }
      }}>
        <input className="field min-w-0 flex-1" aria-label="Topic for this day" value={topic} maxLength={120} placeholder="Leave empty to follow the syllabus" onChange={(e) => setTopic(e.target.value)} />
        <button type="submit" className="btn btn-quiet">Save</button>
      </form>
      {problem && <p role="alert" className="notice mt-2" data-tone="bad">{problem}</p>}
    </details>
  );
}

const SOURCE = { teacher: 'Written by the teacher', 'camera-ai': 'AI-generated notes from the class board. Check with your teacher.', 'camera-basic': 'Copied from the class board. Check with your teacher.' } as const;

export function NoteCard({ note }: { note: import('@/lib/institution').SchoolNote }) {
  return (
    <article className="inst-note" data-testid="note">
      <p className="font-bold">{note.title}</p>
      <p className="text-sm text-soft">{note.subject}, {note.className}, {note.teacherName}. {SOURCE[note.source]}</p>
      <p className="mt-2 whitespace-pre-wrap">{note.text}</p>
    </article>
  );
}
