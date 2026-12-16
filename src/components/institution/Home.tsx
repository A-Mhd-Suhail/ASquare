'use client';

import { useEffect, useState } from 'react';
import { EVERYONE, LEAGUES, ROLES, attendanceOf, classesOn, dateKey, gradeBook, weekday, addDays, type DayClass } from '@/lib/institution';
import { myClasses, send, studentsOf, useSchool } from './api';
import { NoteCard, longDate } from './Calendar';
import { Overview } from './Leader';

export const initials = (name: string) => name.replace(/^Demo\s+/i, '').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

/** A round badge with a person's initials; no photographs are kept. */
export function Avatar({ name, league, size }: { name: string; league?: string; size?: 'big' }) {
  return <span className="inst-avatar" data-size={size} data-league={league} aria-hidden="true">{initials(name)}</span>;
}

const clock = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

function ClassRow({ c, state, testId }: { c: DayClass; state?: 'done' | 'now' | 'next'; testId?: string }) {
  return (
    <li className="inst-class" data-state={state} data-testid={testId}>
      <p className="inst-class-time tnum"><strong>{c.start}</strong><span>{c.end}</span></p>
      <div className="min-w-0 flex-1">
        <p className="inst-class-subject">{c.subject}</p>
        <p className="inst-class-who">{c.className}, {c.teacherName}</p>
        <p className="inst-topic">{c.topic}</p>
      </div>
      {state && state !== 'done' && <span className="inst-pill" data-tone={state}>{state === 'now' ? 'Now' : 'Next'}</span>}
      {state === 'done' && <span className="inst-pill" data-tone="done">Done</span>}
    </li>
  );
}

/** The first screen of every portal: who you are, then today's classes and what comes after. */
export function Home() {
  const { view } = useSchool();
  const { me, standing } = view;
  // The clock is read in the browser, and again every minute, so "Now" stays true.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const tick = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(tick); }, []);
  const date = dateKey(now);
  const time = clock(now);
  const mine = new Set(myClasses(view));
  const of = (day: string) => classesOn(day, { ...view, termStart: view.institution.termStart })
    .filter((c) => (me.role === 'teacher' && !me.parent ? c.teacherId === me.id : mine.has(c.className)));
  const todays = of(date);
  const next = todays.find((c) => c.start > time);
  const later: { date: string; classes: DayClass[] }[] = [];
  for (let ahead = 1; ahead <= 7 && later.length < 2; ahead++) {
    const day = addDays(date, ahead);
    const classes = of(day);
    if (weekday(day) !== 0 && classes.length) later.push({ date: day, classes });
  }
  const notes = view.notes.filter((n) => n.date === date && mine.has(n.className));
  const waiting = view.doubts.filter((d) => !d.answer && (d.toId === me.id || (d.toId === EVERYONE && !me.parent && me.role !== 'student' && mine.has(d.className)))).length;
  const leader = me.role === 'admin' || me.role === 'hm';
  const todo = me.role === 'student' ? view.homework.filter((h) => !h.submissions.some((x) => x.studentId === me.id)).length : 0;
  const marks = gradeBook(view.marks);
  const att = attendanceOf(me.id, me.className ?? '', view.attendance);
  const stats: [label: string, value: string][] = me.parent
    ? [['Attendance', att.days ? `${att.percent}%` : '-'], ['Average mark', marks.length ? `${Math.round(marks.reduce((s, g) => s + g.average, 0) / marks.length)}%` : '-'], ['Classes today', String(todays.length)]]
    : standing ? [['Points', String(standing.points)], ['Classes today', String(todays.length)], [me.role === 'teacher' ? 'Doubts waiting' : 'Doubts asked', String(me.role === 'teacher' ? waiting : view.doubts.filter((d) => d.fromId === me.id).length)]]
      : [['Teachers', String(view.people.filter((p) => p.role === 'teacher').length)], ['Students', String(view.people.filter((p) => p.role === 'student').length)], ['Classes today', String(todays.length)]];
  const role = me.parent ? `Parent of ${me.name}, ${me.className}` : `${ROLES[me.role]}${me.className ? `, ${me.className}` : ''}${me.subjects?.length ? `, ${me.subjects.join(', ')}` : ''}`;

  return (
    <div className="inst-stack">
      <section className="inst-hero" aria-label="Your profile">
        <Avatar name={me.name} league={standing && !me.parent ? standing.league : undefined} size="big" />
        <div className="min-w-0 flex-1">
          <h1>{me.parent ? `${me.name}’s parent` : me.name}</h1>
          <p className="inst-role">{role}</p>
          <p className="inst-hero-id tnum">{view.institution.name}, {view.institution.city}. {me.id} at {view.institution.code}</p>
          {standing && !me.parent && (
            <p className="inst-hero-league">
              <span className="inst-league-chip" data-league={standing.league}>{standing.league} league</span>
              <span>{standing.next ? `${standing.next.need} points to ${standing.next.name}` : 'Top league'}</span>
              <progress max={LEAGUES[LEAGUES.length - 1].from} value={Math.min(standing.points, LEAGUES[LEAGUES.length - 1].from)} aria-label="Points towards Gold" />
            </p>
          )}
        </div>
        <dl className="inst-hero-stats">
          {stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd className="tnum">{value}</dd></div>)}
        </dl>
      </section>

      {!me.parent && me.role === 'teacher' && waiting > 0 && <p className="inst-alert">{waiting} doubt{waiting > 1 ? 's are' : ' is'} waiting for your answer.</p>}

      {todo > 0 && <p className="inst-alert" data-testid="homework-due">{todo} homework {todo > 1 ? 'tasks are' : 'task is'} waiting{me.parent ? '' : ' for you'}.</p>}

      {!me.parent && me.role === 'teacher' && <Praising />}

      <div className="inst-columns">
        <section className="inst-card" aria-labelledby="upcoming">
          <header className="inst-card-head"><h2 id="upcoming">{leader ? 'Today in school' : 'Upcoming classes'}</h2><p>{longDate(date)}</p></header>
          {todays.length ? (
            <ol className="inst-classes">
              {todays.map((c) => <ClassRow key={c.periodId} c={c} testId="today-class" state={c.end <= time ? 'done' : c.start <= time ? 'now' : c === next ? 'next' : undefined} />)}
            </ol>
          ) : <p className="inst-empty">No classes today.</p>}
        </section>
        <section className="inst-card" aria-labelledby="coming">
          <header className="inst-card-head"><h2 id="coming">Coming next</h2></header>
          {later.length ? later.map((d) => (
            <div key={d.date} className="inst-later">
              <h3>{longDate(d.date)}</h3>
              <ul>{d.classes.slice(0, 5).map((c) => <li key={c.periodId}><span className="tnum">{c.start}</span><span className="min-w-0"><strong>{c.subject}</strong> {me.role === 'student' || me.parent ? c.topic : c.className}</span></li>)}</ul>
              {d.classes.length > 5 && <p className="inst-empty">and {d.classes.length - 5} more</p>}
            </div>
          )) : <p className="inst-empty">Nothing is on the timetable yet.</p>}
        </section>
      </div>

      {notes.length > 0 && <section className="inst-card space-y-2" aria-labelledby="todays-notes"><header className="inst-card-head"><h2 id="todays-notes">Today’s notes</h2></header>{notes.map((n) => <NoteCard key={n.id} note={n} />)}</section>}
      {leader && <><h2 className="sr-only">Counts and classes</h2><Overview /></>}
    </div>
  );
}

/** The teacher ticks who took part well today. Each ticked student earns 2 points. */
function Praising() {
  const { view, reload } = useSchool();
  const classes = myClasses(view);
  const [cls, setCls] = useState(classes[0] ?? '');
  const today = dateKey(new Date());
  const students = studentsOf(view, cls);
  const given = view.praise.filter((p) => p.date === today).map((p) => p.studentId);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [message, setMessage] = useState('');
  const chosen = picked ?? given;
  if (!classes.length) return null;
  return (
    <details className="panel">
      <summary className="min-h-11 cursor-pointer py-2 font-bold">Who took part well today?</summary>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        const sent = await send({ action: 'praise', date: today, className: cls, students: chosen.filter((id) => students.some((s) => s.id === id)) });
        setMessage(sent.ok ? 'Saved. Each ticked student has 2 points for today.' : sent.error);
        if (sent.ok) { setPicked(null); await reload(); }
      }}>
        <label className="block max-w-xs font-bold">Class<select className="field mt-1 block w-full" value={cls} onChange={(e) => { setCls(e.target.value); setPicked(null); setMessage(''); }}>{classes.map((c) => <option key={c}>{c}</option>)}</select></label>
        <ul className="grid gap-1 sm:grid-cols-2">{students.map((s) => <li key={s.id}><label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="h-5 w-5" checked={chosen.includes(s.id)} onChange={(e) => setPicked(e.target.checked ? [...chosen, s.id] : chosen.filter((id) => id !== s.id))} />{s.name}</label></li>)}</ul>
        <button type="submit" className="btn btn-primary">Save class work</button>
        {message && <p role="status" className="text-sm">{message}</p>}
      </form>
    </details>
  );
}
