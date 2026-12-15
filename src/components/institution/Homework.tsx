'use client';

import { useState } from 'react';
import { dateKey, type Homework as Work } from '@/lib/institution';
import { myClasses, send, studentsOf, useSchool } from './api';
import { longDate } from './Calendar';

/** One piece of homework: a student answers it, its teacher reads the answers, a parent sees whether it is done. */
function Card({ work }: { work: Work }) {
  const { view, reload } = useSchool();
  const { me } = view;
  const mine = work.submissions.find((x) => x.studentId === me.id);
  const [text, setText] = useState(mine?.text ?? '');
  const [problem, setProblem] = useState('');
  const act = async (body: object) => { const sent = await send(body); setProblem(sent.ok ? '' : sent.error); if (sent.ok) await reload(); };
  const student = me.role === 'student';
  const staff = !me.parent && !student;
  const mayRemove = staff && (work.teacherId === me.id || me.role === 'hm' || me.role === 'admin');
  const late = !mine && work.due < dateKey(new Date());
  return (
    <li className="inst-post" data-testid="homework">
      <header className="inst-by">
        <p><strong>{work.subject}, {work.className}</strong><span>{work.teacherName}. Due {longDate(work.due)}</span></p>
        {student || me.parent
          ? <span className="inst-pill" data-tone={mine ? 'solved' : 'waiting'}>{mine ? 'Submitted' : late ? 'Late' : 'To do'}</span>
          : <span className="inst-pill" data-tone="activity">{work.submissions.length} of {studentsOf(view, work.className).length || work.submissions.length} submitted</span>}
      </header>
      <p className="inst-post-text">{work.text}</p>
      {student && !me.parent && (
        <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); void act({ action: 'submit-homework', id: work.id, text }); }}>
          <label className="block font-bold">Your answer<textarea className="field mt-1 block w-full" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} /></label>
          <button type="submit" className="btn btn-primary" disabled={!text.trim() || text === mine?.text}>{mine ? 'Send again' : 'Submit'}</button>
        </form>
      )}
      {me.parent && mine && <p className="inst-answer"><span>Answer: </span>{mine.text}</p>}
      {staff && work.submissions.length > 0 && (
        <details className="mt-3">
          <summary className="min-h-11 cursor-pointer py-2 font-bold">Read the answers</summary>
          <ul>{work.submissions.map((x) => <li key={x.studentId} className="inst-answer" data-testid="submission"><span>{x.studentName}: </span>{x.text}</li>)}</ul>
        </details>
      )}
      {mayRemove && <button type="button" className="link mt-1 min-h-11 text-sm" aria-label={`Remove the ${work.subject} homework`} onClick={() => void act({ action: 'remove-homework', id: work.id })}>Remove</button>}
      {problem && <p role="alert" className="notice mt-2" data-tone="bad">{problem}</p>}
    </li>
  );
}

export function Homework() {
  const { view, reload } = useSchool();
  const { me } = view;
  const staff = !me.parent && me.role !== 'student';
  const classes = myClasses(view);
  const [form, setForm] = useState({ className: classes[0] ?? '', subject: me.subjects?.[0] ?? '', text: '', due: dateKey(new Date()) });
  const [problem, setProblem] = useState('');
  return (
    <div className="inst-feed">
      {staff && (
        <form className="panel inst-compose space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          const sent = await send({ action: 'homework', ...form });
          setProblem(sent.ok ? '' : sent.error);
          if (sent.ok) { setForm({ ...form, text: '' }); await reload(); }
        }}>
          <h3 className="text-lg font-bold">Give homework</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block font-bold">Class<select className="field mt-1 block w-full" value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })}>{classes.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="block font-bold">Subject<input className="field mt-1 block w-full" maxLength={40} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></label>
            <label className="block font-bold">Due date<input type="date" className="field mt-1 block w-full" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} /></label>
          </div>
          <label className="block font-bold">What to do<textarea className="field mt-1 block w-full" rows={3} maxLength={600} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} /></label>
          {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
          <button type="submit" className="btn btn-primary" disabled={!form.className || !form.subject || !form.text.trim()}>Post homework</button>
        </form>
      )}
      {view.homework.length ? <ul>{view.homework.map((h) => <Card key={h.id} work={h} />)}</ul> : <p className="text-soft">No homework yet.</p>}
    </div>
  );
}
