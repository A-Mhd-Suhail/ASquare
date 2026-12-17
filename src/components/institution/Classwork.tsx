'use client';

import { QuizPanel } from './Quiz';
import { useState } from 'react';
import { EVERYONE, LEAGUES, POST_KINDS, ROLES, attendanceOf, dateKey, gradeBook, type PostKind } from '@/lib/institution';
import { myClasses, personName, send, studentsOf, useSchool } from './api';
import { NoteCard, longDate } from './Calendar';
import { Avatar } from './Home';
import { Who, usePerson } from './People';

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

/** Doubt Media: a student posts a doubt for the class, or asks one teacher; teachers solve them and may ask a student. */
export function Doubts() {
  const { view, reload } = useSchool();
  const student = view.me.role === 'student';
  const targets = student ? [...new Set(view.periods.filter((p) => p.className === view.me.className).map((p) => p.teacherId))].map((id) => ({ id, label: `${personName(view, id)} (${view.periods.filter((p) => p.teacherId === id && p.className === view.me.className).map((p) => p.subject).filter((v, i, a) => a.indexOf(v) === i).join(', ')})` }))
    : view.people.filter((p) => p.role === 'student' && myClasses(view).includes(p.className ?? '')).map((p) => ({ id: p.id, label: `${p.name}, ${p.className}` }));
  const [to, setTo] = useState(student ? EVERYONE : '');
  const [text, setText] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState('');
  const person = usePerson();
  const act = async (body: object) => { const sent = await send(body); setProblem(sent.ok ? '' : sent.error); if (sent.ok) await reload(); return sent.ok; };
  const doubts = [...view.doubts].sort((a, b) => b.at.localeCompare(a.at));
  const mayAnswer = (d: (typeof doubts)[number]) => !view.me.parent && (d.toId === view.me.id || (d.toId === EVERYONE && view.me.role !== 'student'));
  return (
    <div className="inst-feed">
      {person.card}
      {!view.me.parent && (
        <form className="panel inst-compose space-y-3" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'doubt', to, text })) setText(''); }}>
          <h3 className="text-lg font-bold">{student ? 'Post a doubt' : 'Ask a student'}</h3>
          <label className="block font-bold">{student ? 'Who should see it' : 'Student'}<select className="field mt-1 block w-full" value={to} onChange={(e) => setTo(e.target.value)}>{student ? <option value={EVERYONE}>Everyone in my class and my teachers</option> : <option value="">Choose</option>}{targets.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
          <label className="block font-bold">{student ? 'Your doubt' : 'Your question'}<textarea className="field mt-1 block w-full" rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} /></label>
          <button type="submit" className="btn btn-primary" disabled={!to || !text.trim()}>Send</button>
        </form>
      )}
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      {doubts.length ? (
        <ul className="space-y-3">
          {doubts.map((d) => (
            <li key={d.id} className="inst-post" data-testid="doubt">
              <header className="inst-by">
                <Avatar name={d.fromName} />
                <p><Who id={d.fromId} name={d.fromName} open={person.open} /><span>{d.toId === EVERYONE ? `${d.fromId === view.me.id ? 'You' : d.fromName} posted to ${d.className}` : d.fromId === view.me.id ? `You asked ${d.toName}` : `${d.fromName} asked you`}, {longDate(d.at.slice(0, 10))}</span></p>
                <span className="inst-pill" data-tone={d.answer ? 'solved' : 'waiting'}>{d.answer ? 'Solved' : 'Open'}</span>
              </header>
              <p className="inst-post-text">{d.text}</p>
              {d.answer ? <p className="inst-answer">{d.answeredById && d.answeredByName ? <><Who id={d.answeredById} name={d.answeredByName} open={person.open} /><span>: </span></> : <span>Answer: </span>}{d.answer}</p> : mayAnswer(d) ? (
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

/** The S-Book (Smart Book): marks, averages per subject and attendance, for one student or for a teacher's classes. */
export function SBook() {
  const { view, reload } = useSchool();
  const staff = !view.me.parent && view.me.role !== 'student';
  const students = view.people.filter((p) => p.role === 'student' && myClasses(view).includes(p.className ?? ''));
  const [form, setForm] = useState({ studentId: '', subject: view.me.subjects?.[0] ?? '', title: '', score: '', outOf: '100', remark: '', date: today() });
  const [problem, setProblem] = useState('');
  const who = view.me.role === 'student' ? [view.people.find((p) => p.id === view.me.id) ?? view.me] : students;
  return (
    <div className="space-y-5">
      <QuizPanel />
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
          <section key={s.id} className="panel space-y-2" data-testid="sbook">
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

/** School Media: what was learnt or done, and coming events. Only people of this institution can read it. */
export function Media() {
  const { view, reload } = useSchool();
  const { me } = view;
  const staff = !me.parent && me.role !== 'student';
  const [kind, setKind] = useState<PostKind>(staff ? 'activity' : 'learnt');
  const person = usePerson();
  const [replies, setReplies] = useState<Record<string, string>>({});
  const leader = !me.parent && (me.role === 'admin' || me.role === 'hm');
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const act = async (body: object) => { const sent = await send(body); setProblem(sent.ok ? '' : sent.error); if (sent.ok) await reload(); return sent.ok; };
  const posts = [...view.posts].sort((a, b) => b.at.localeCompare(a.at));
  const mayRemove = (p: (typeof posts)[number]) => !me.parent && (p.byId === me.id || me.role === 'admin' || me.role === 'hm' || (me.role === 'teacher' && p.role === 'student'));
  return (
    <div className="inst-feed">
      {person.card}
      {!me.parent && (
        <form className="panel inst-compose space-y-3" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'post', kind, text })) setText(''); }}>
          <h3 className="text-lg font-bold">Share with your school</h3>
          <label className="block max-w-xs font-bold">About<select className="field mt-1 block w-full" value={kind} onChange={(e) => setKind(e.target.value as PostKind)}>{Object.entries(POST_KINDS).filter(([id]) => (staff ? id !== 'project' : id !== 'event')).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
          <label className="block font-bold">Your post<textarea className="field mt-1 block w-full" rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} /></label>
          <button type="submit" className="btn btn-primary" disabled={!text.trim()}>Post</button>
        </form>
      )}
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      {posts.length ? (
        <ul className="space-y-3">
          {posts.map((p) => (
            <li key={p.id} className="inst-post" data-testid="post" data-kind={p.kind}>
              <header className="inst-by">
                <Avatar name={p.byName} />
                <p><Who id={p.byId} name={p.byName} open={person.open} /><span>{ROLES[p.role]}, {longDate(p.at.slice(0, 10))}</span></p>
                <span className="inst-pill" data-tone={p.kind}>{POST_KINDS[p.kind]}</span>
              </header>
              <p className="inst-post-text">{p.text}</p>
              <div className="inst-reactions">
                {me.parent || p.byId === me.id
                  ? <span className="tnum" data-testid="likes">{p.likes} like{p.likes === 1 ? '' : 's'}</span>
                  : <button type="button" className="inst-like" aria-pressed={p.liked} onClick={() => void act({ action: 'like', id: p.id })}>{p.liked ? 'Liked' : 'Like'} <span className="tnum" data-testid="likes">{p.likes}</span></button>}
                <span className="text-soft">{p.comments.length} comment{p.comments.length === 1 ? '' : 's'}</span>
              </div>
              {p.comments.length > 0 && (
                <ul className="inst-comments">
                  {p.comments.map((c) => (
                    <li key={c.id} data-testid="comment">
                      <p className="min-w-0 flex-1"><Who id={c.byId} name={c.byName} open={person.open} /> {c.text}</p>
                      {!me.parent && (c.byId === me.id || leader || (me.role === 'teacher' && c.role === 'student')) && <button type="button" className="link min-h-11 text-sm" aria-label={`Remove the comment by ${c.byName}`} onClick={() => void act({ action: 'remove-comment', id: p.id, comment: c.id })}>Remove</button>}
                    </li>
                  ))}
                </ul>
              )}
              {!me.parent && (
                <form className="mt-2 flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'comment', id: p.id, text: replies[p.id] ?? '' })) setReplies({ ...replies, [p.id]: '' }); }}>
                  <input className="field min-w-0 flex-1" aria-label={`Comment on the post by ${p.byName}`} placeholder="Write a comment" maxLength={200} value={replies[p.id] ?? ''} onChange={(e) => setReplies({ ...replies, [p.id]: e.target.value })} />
                  <button type="submit" className="btn btn-quiet" disabled={!(replies[p.id] ?? '').trim()}>Comment</button>
                </form>
              )}
              {mayRemove(p) && <button type="button" className="link mt-1 min-h-11 text-sm" aria-label={`Remove the post by ${p.byName}`} onClick={() => void act({ action: 'remove-post', id: p.id })}>Remove</button>}
            </li>
          ))}
        </ul>
      ) : <p className="text-soft">No posts yet.</p>}
    </div>
  );
}

/** A teacher's or student's own profile and league. */
export function MyProfile() {
  const { view } = useSchool();
  const { me, standing } = view;
  if (!standing) return null;
  const own = view.profiles.find((p) => p.id === me.id);
  const following = view.profiles.filter((p) => p.followed);
  const top = LEAGUES[LEAGUES.length - 1].from;
  return (
    <div className="space-y-4">
      <section className="panel flex flex-wrap items-center gap-5" aria-labelledby="profile-name">
        <span className="inst-league" data-league={standing.league} data-testid="league">{standing.league}</span>
        <div className="min-w-0 flex-1">
          <h3 id="profile-name" className="text-2xl font-bold">{me.name}</h3>
          <p className="text-soft">{ROLES[me.role]}{me.className ? `, ${me.className}` : ''}{me.subjects?.length ? `, ${me.subjects.join(', ')}` : ''} ({me.id})</p>
          <p className="mt-1 font-bold tnum" data-testid="points">{standing.points} points</p>
          <p className="text-sm" data-testid="my-follows">{own?.followers ?? 0} followers, {own?.following ?? 0} following</p>
          <progress className="inst-progress" max={top} value={Math.min(standing.points, top)} aria-label="Points towards Gold" />
          <p className="text-sm text-soft">{standing.next ? `${standing.next.need} more points for ${standing.next.name}.` : 'You are in the top league.'}</p>
        </div>
      </section>
      {following.length > 0 && (
        <section className="panel space-y-2" aria-labelledby="follows">
          <h3 id="follows" className="text-lg font-bold">People you follow</h3>
          <ul className="divide-y divide-line">{following.map((p) => <li key={p.id} className="flex items-center gap-3 py-2"><Avatar name={p.name} league={p.league} /><span className="min-w-0 flex-1"><strong>{p.name}</strong> <span className="text-sm text-soft">{ROLES[p.role]}</span></span><span className="text-sm tnum">{p.points} points, {p.league}</span></li>)}</ul>
        </section>
      )}
      <section className="panel space-y-2" aria-labelledby="earned">
        <h3 id="earned" className="text-lg font-bold">How your points were earned</h3>
        <ul className="divide-y divide-line">{standing.parts.map((p) => <li key={p.label} className="flex justify-between gap-3 py-2"><span>{p.label} <span className="text-soft">({p.each} points each)</span></span><strong className="tnum">{p.count}</strong></li>)}</ul>
        <p className="text-sm text-soft">Bronze from the start, Silver at {LEAGUES[1].from} points, Gold at {LEAGUES[2].from}. Marks are not counted.</p>
      </section>
    </div>
  );
}
