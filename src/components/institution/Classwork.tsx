'use client';

import { useState } from 'react';
import { attendanceOf, dateKey, gradeBook } from '@/lib/institution';
import { myClasses, personName, send, studentsOf, useSchool } from './api';
import { NoteCard, longDate, useDay } from './Calendar';

const today = () => dateKey(new Date());

/** Notes by date and class. Teachers add them; students and parents read them. */
export function Notes() {
  const { view, reload } = useSchool();
  const classes = myClasses(view);
  const staff = !view.me.parent && view.me.role !== 'student';
  const [form, setForm] = useState({ date: today(), className: classes[0] ?? '', subject: view.me.subjects?.[0] ?? '', title: '', text: '' });
  const [problem, setProblem] = useState('');
  const [filter, setFilter] = useState('');
  const shown = view.notes.filter((n) => classes.includes(n.className) && (!filter || n.className === filter)).sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));
  return (
    <div className="space-y-5">
      {staff && (
        <form className="panel space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          const sent = await send({ action: 'note', ...form });
          setProblem(sent.ok ? '' : sent.error);
          if (sent.ok) { setForm({ ...form, title: '', text: '' }); await reload(); }
        }}>
          <h3 className="text-lg font-bold">Add class notes</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block font-bold">Date<input type="date" className="field mt-1 block w-full" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
            <label className="block font-bold">Class<select className="field mt-1 block w-full" value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })}>{classes.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="block font-bold">Subject<input className="field mt-1 block w-full" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></label>
          </div>
          <label className="block font-bold">Title<input className="field mt-1 block w-full" maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
          <label className="block font-bold">Notes for students<textarea className="field mt-1 block w-full" rows={6} maxLength={4000} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} /></label>
          {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
          <button type="submit" className="btn btn-primary" disabled={!form.className || !form.subject || !form.title || !form.text}>Save notes</button>
        </form>
      )}
      {classes.length > 1 && <label className="block max-w-xs font-bold">Show class<select className="field mt-1 block w-full" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">All my classes</option>{classes.map((c) => <option key={c}>{c}</option>)}</select></label>}
      {shown.length ? (
        <div className="space-y-4">
          {[...new Set(shown.map((n) => n.date))].map((d) => (
            <section key={d} className="space-y-2"><h3 className="font-bold">{longDate(d)}</h3>{shown.filter((n) => n.date === d).map((n) => <NoteCard key={n.id} note={n} />)}</section>
          ))}
        </div>
      ) : <p className="text-soft">No notes yet.</p>}
    </div>
  );
}

/** A teacher marks who is absent; a student or parent sees their own record. */
export function AttendanceTab() {
  const { view, reload } = useSchool();
  const classes = myClasses(view);
  const [date, setDate] = useState(today());
  const [cls, setCls] = useState(classes[0] ?? '');
  const [absent, setAbsent] = useState<string[]>([]);
  const [problem, setProblem] = useState('');
  const [saved, setSaved] = useState('');
  if (view.me.role === 'student') {
    const mine = attendanceOf(view.me.id, view.me.className ?? '', view.attendance);
    return (
      <div className="space-y-4">
        <div className="inst-stats">
          <div className="inst-stat"><strong className="tnum" data-testid="attendance-percent">{mine.percent}%</strong><span>Present</span></div>
          <div className="inst-stat"><strong className="tnum">{mine.present}</strong><span>Days present</span></div>
          <div className="inst-stat"><strong className="tnum">{mine.absent.length}</strong><span>Days absent</span></div>
        </div>
        {mine.absent.length > 0 ? <p>Absent on: {mine.absent.map(longDate).join('; ')}</p> : <p className="text-soft">{mine.days ? 'Present on every day marked.' : 'No attendance marked yet.'}</p>}
      </div>
    );
  }
  const students = studentsOf(view, cls);
  const marked = view.attendance.find((a) => a.date === date && a.className === cls);
  return (
    <form className="panel space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      const sent = await send({ action: 'attendance', date, className: cls, absent });
      setProblem(sent.ok ? '' : sent.error);
      setSaved(sent.ok ? `Saved: ${students.length - absent.length} present, ${absent.length} absent.` : '');
      if (sent.ok) await reload();
    }}>
      <div className="flex flex-wrap gap-3">
        <label className="block font-bold">Date<input type="date" className="field mt-1 block" value={date} onChange={(e) => { setDate(e.target.value); setAbsent([]); }} /></label>
        <label className="block font-bold">Class<select className="field mt-1 block" value={cls} onChange={(e) => { setCls(e.target.value); setAbsent([]); }}>{classes.map((c) => <option key={c}>{c}</option>)}</select></label>
      </div>
      {marked && <p className="text-sm text-soft">Already marked by {marked.by}: {marked.absent.length} absent. Saving again replaces it.</p>}
      <p className="text-sm text-soft">Everyone is present unless you tick them absent.</p>
      <ul className="inst-roll">
        {students.map((s) => (
          <li key={s.id}><label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="h-5 w-5" checked={absent.includes(s.id)} onChange={(e) => setAbsent(e.target.checked ? [...absent, s.id] : absent.filter((x) => x !== s.id))} /><span><strong>{s.name}</strong> <span className="text-soft tnum">{s.id}</span></span><span className="ml-auto text-sm">{absent.includes(s.id) ? 'Absent' : 'Present'}</span></label></li>
        ))}
      </ul>
      {!students.length && <p className="text-soft">No students in this class yet.</p>}
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      {saved && <p role="status" className="notice">{saved}</p>}
      <button type="submit" className="btn btn-primary" disabled={!students.length}>Save attendance</button>
    </form>
  );
}

/** Students ask their teachers; teachers ask their students. Each sees what was sent to them and by them. */
export function Doubts() {
  const { view, reload } = useSchool();
  const student = view.me.role === 'student';
  const targets = student ? [...new Set(view.periods.filter((p) => p.className === view.me.className).map((p) => p.teacherId))].map((id) => ({ id, label: `${personName(view, id)} (${view.periods.filter((p) => p.teacherId === id && p.className === view.me.className).map((p) => p.subject).filter((v, i, a) => a.indexOf(v) === i).join(', ')})` }))
    : view.people.filter((p) => p.role === 'student' && myClasses(view).includes(p.className ?? '')).map((p) => ({ id: p.id, label: `${p.name}, ${p.className}` }));
  const [to, setTo] = useState('');
  const [text, setText] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState('');
  const act = async (body: object) => { const sent = await send(body); setProblem(sent.ok ? '' : sent.error); if (sent.ok) await reload(); return sent.ok; };
  const doubts = [...view.doubts].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div className="space-y-5">
      {!view.me.parent && (
        <form className="panel space-y-3" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'doubt', to, text })) setText(''); }}>
          <h3 className="text-lg font-bold">{student ? 'Ask your teacher a doubt' : 'Ask a student'}</h3>
          <label className="block font-bold">{student ? 'Teacher' : 'Student'}<select className="field mt-1 block w-full" value={to} onChange={(e) => setTo(e.target.value)}><option value="">Choose</option>{targets.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
          <label className="block font-bold">{student ? 'Your doubt' : 'Your question'}<textarea className="field mt-1 block w-full" rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} /></label>
          <button type="submit" className="btn btn-primary" disabled={!to || !text.trim()}>Send</button>
        </form>
      )}
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      {doubts.length ? (
        <ul className="space-y-3">
          {doubts.map((d) => (
            <li key={d.id} className="inst-note" data-testid="doubt">
              <p className="text-sm text-soft">{d.fromId === view.me.id ? `You asked ${d.toName}` : `${d.fromName} asked you`}, {longDate(d.at.slice(0, 10))}</p>
              <p className="mt-1 font-bold">{d.text}</p>
              {d.answer ? <p className="mt-2 whitespace-pre-wrap"><span className="text-soft">Answer: </span>{d.answer}</p> : d.toId === view.me.id && !view.me.parent ? (
                <form className="mt-2 flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'answer', id: d.id, text: answers[d.id] ?? '' })) setAnswers({ ...answers, [d.id]: '' }); }}>
                  <input className="field min-w-0 flex-1" aria-label={`Answer to ${d.fromName}`} value={answers[d.id] ?? ''} onChange={(e) => setAnswers({ ...answers, [d.id]: e.target.value })} />
                  <button type="submit" className="btn btn-quiet" disabled={!(answers[d.id] ?? '').trim()}>Answer</button>
                </form>
              ) : <p className="mt-1 text-sm text-soft">Waiting for an answer.</p>}
            </li>
          ))}
        </ul>
      ) : <p className="text-soft">No doubts yet.</p>}
    </div>
  );
}

/** The G-Book: marks, averages per subject and attendance, for one student or for a teacher's classes. */
export function GBook() {
  const { view, reload } = useSchool();
  const staff = !view.me.parent && view.me.role !== 'student';
  const students = view.people.filter((p) => p.role === 'student' && myClasses(view).includes(p.className ?? ''));
  const [form, setForm] = useState({ studentId: '', subject: view.me.subjects?.[0] ?? '', title: '', score: '', outOf: '100', remark: '', date: today() });
  const [problem, setProblem] = useState('');
  const who = view.me.role === 'student' ? [view.people.find((p) => p.id === view.me.id) ?? view.me] : students;
  return (
    <div className="space-y-5">
      {staff && (
        <form className="panel space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          const sent = await send({ action: 'mark', ...form, score: Number(form.score), outOf: Number(form.outOf) });
          setProblem(sent.ok ? '' : sent.error);
          if (sent.ok) { setForm({ ...form, score: '', remark: '' }); await reload(); }
        }}>
          <h3 className="text-lg font-bold">Add a mark</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block font-bold">Student<select className="field mt-1 block w-full" value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}><option value="">Choose</option>{students.map((s) => <option key={s.id} value={s.id}>{s.name}, {s.className}</option>)}</select></label>
            <label className="block font-bold">Subject<input className="field mt-1 block w-full" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></label>
            <label className="block font-bold">Test name<input className="field mt-1 block w-full" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
            <label className="block font-bold">Mark<input type="number" min={0} className="field mt-1 block w-full" value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} /></label>
            <label className="block font-bold">Out of<input type="number" min={1} className="field mt-1 block w-full" value={form.outOf} onChange={(e) => setForm({ ...form, outOf: e.target.value })} /></label>
            <label className="block font-bold">Date<input type="date" className="field mt-1 block w-full" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
          </div>
          <label className="block font-bold">Remark (optional)<input className="field mt-1 block w-full" maxLength={300} value={form.remark} onChange={(e) => setForm({ ...form, remark: e.target.value })} /></label>
          {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
          <button type="submit" className="btn btn-primary" disabled={!form.studentId || !form.subject || !form.title || form.score === ''}>Save mark</button>
        </form>
      )}
      {who.map((s) => {
        const marks = view.marks.filter((m) => m.studentId === s.id);
        const att = attendanceOf(s.id, s.className ?? '', view.attendance);
        return (
          <section key={s.id} className="panel space-y-2" data-testid="gbook">
            <h3 className="text-lg font-bold">{s.name} <span className="font-normal text-soft">{s.className}</span></h3>
            <p className="text-sm">Attendance {att.days ? `${att.percent}% (${att.present} of ${att.days} days)` : 'not marked yet'}</p>
            {marks.length ? (
              <>
                <ul className="flex flex-wrap gap-2">{gradeBook(marks).map((g) => <li key={g.subject} className="inst-badge">{g.subject}: {g.average}% over {g.tests} test{g.tests === 1 ? '' : 's'}</li>)}</ul>
                <table className="chart-table w-full text-sm"><thead><tr><th>Date</th><th>Subject</th><th>Test</th><th>Mark</th><th>Remark</th></tr></thead>
                  <tbody>{marks.map((m) => <tr key={m.id}><td className="tnum">{m.date}</td><td>{m.subject}</td><td>{m.title}</td><td className="tnum">{m.score}/{m.outOf}</td><td>{m.remark}</td></tr>)}</tbody></table>
              </>
            ) : <p className="text-sm text-soft">No marks yet.</p>}
          </section>
        );
      })}
    </div>
  );
}

/** Today at a glance: the classes, their topics and today's notes. */
export function Today() {
  const { view } = useSchool();
  const date = today();
  const classes = useDay(date);
  const notes = view.notes.filter((n) => n.date === date && myClasses(view).includes(n.className));
  const waiting = view.doubts.filter((d) => d.toId === view.me.id && !d.answer).length;
  return (
    <div className="space-y-4">
      <h3 className="text-xl font-bold">{longDate(date)}</h3>
      {waiting > 0 && <p className="notice">{waiting} doubt{waiting > 1 ? 's are' : ' is'} waiting for your answer.</p>}
      {classes.length ? (
        <ol className="inst-periods">
          {classes.map((c) => (
            <li key={c.periodId} data-testid="today-class">
              <span className="inst-time tnum">{c.start}–{c.end}</span>
              <div><p className="font-bold">{c.subject} <span className="font-normal text-soft">for {c.className}, {c.teacherName}</span></p><p className="inst-topic">{c.topic}</p></div>
            </li>
          ))}
        </ol>
      ) : <p className="text-soft">No classes today.</p>}
      {notes.length > 0 && <div className="space-y-2"><h4 className="font-bold">Today’s notes</h4>{notes.map((n) => <NoteCard key={n.id} note={n} />)}</div>}
    </div>
  );
}

/** A parent's one-screen answer to "how is my child doing?". */
export function Progress() {
  const { view } = useSchool();
  const att = attendanceOf(view.me.id, view.me.className ?? '', view.attendance);
  const subjects = gradeBook(view.marks);
  const overall = subjects.length ? Math.round(subjects.reduce((sum, g) => sum + g.average, 0) / subjects.length) : null;
  const remarks = view.marks.filter((m) => m.remark).slice(0, 4);
  return (
    <div className="space-y-4">
      <div className="inst-stats">
        <div className="inst-stat"><strong className="tnum">{att.days ? `${att.percent}%` : '-'}</strong><span>Attendance</span></div>
        <div className="inst-stat"><strong className="tnum">{overall === null ? '-' : `${overall}%`}</strong><span>Average mark</span></div>
        <div className="inst-stat"><strong className="tnum">{view.doubts.filter((d) => d.fromId === view.me.id).length}</strong><span>Doubts asked</span></div>
      </div>
      <section className="panel space-y-2" aria-labelledby="by-subject">
        <h3 id="by-subject" className="text-lg font-bold">Marks by subject</h3>
        {subjects.length ? <ul className="flex flex-wrap gap-2">{subjects.map((g) => <li key={g.subject} className="inst-badge">{g.subject}: {g.average}%</li>)}</ul> : <p className="text-soft">No marks yet.</p>}
        {remarks.map((m) => <p key={m.id} className="text-sm"><strong>{m.subject}, {m.title}:</strong> {m.remark}</p>)}
      </section>
    </div>
  );
}
