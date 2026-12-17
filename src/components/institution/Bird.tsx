'use client';

import { useEffect, useRef, useState } from 'react';
import { OBSERVATION_BASIS, REVIEW_DECISIONS, type ReviewDecision } from '@/lib/institution';
import { send, useSchool } from './api';

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Classroom Bird: the co-teacher's view. Coverage and engagement from records; observations with human review; an audit log. */
export function Bird() {
  const { view, reload } = useSchool();
  const bird = view.bird;
  const leader = !view.me.parent && ['admin', 'hm'].includes(view.me.role);
  const opened = useRef(false);
  const [form, setForm] = useState({ date: new Date().toISOString().slice(0, 10), className: view.classes[0] ?? '', subject: view.me.subjects?.[0] ?? '', kind: 'exam' as 'exam' | 'class', minutes: '45', alerts: [{ minute: '', note: '' }] });
  const [problem, setProblem] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  // Opening these screens is written to the audit log.
  useEffect(() => { if (!opened.current && bird) { opened.current = true; void send({ action: 'log-view', target: 'observations' }); } }, [bird]);
  if (!bird) return null;
  const waiting = bird.observations.filter((o) => !o.review);
  return (
    <section className="space-y-5" aria-labelledby="bird-h" data-testid="bird">
      <div>
        <h3 id="bird-h" className="text-lg font-bold">Classroom Bird (co-teacher)</h3>
        <p className="text-sm text-soft" data-testid="bird-basis">{OBSERVATION_BASIS}</p>
      </div>

      <div className="panel space-y-2">
        <h4 className="font-bold">Syllabus covered</h4>
        <p className="text-sm text-soft">A topic counts as covered when a classroom report shows the board matched it (60% or more). No report means nothing is claimed, not that it was missed.</p>
        {bird.coverage.length ? (
          <ul className="space-y-2">{bird.coverage.map((c) => (
            <li key={`${c.className}${c.subject}`} data-testid="coverage">
              <p className="font-semibold">{c.className} {c.subject}: {c.covered} of {c.topics} topics ({c.percent}%)</p>
              <div className="h-2 rounded bg-black/10" role="img" aria-label={`${c.percent}% covered`}><div className="h-2 rounded bg-[var(--pen)]" style={{ width: `${c.percent}%` }} /></div>
            </li>
          ))}</ul>
        ) : <p className="text-soft">No syllabus is set yet.</p>}
      </div>

      <div className="panel space-y-2">
        <h4 className="font-bold">Engagement by class</h4>
        <table className="data-table w-full text-sm"><thead><tr><th>Class</th><th>Students</th><th>Doubts asked</th><th>Quizzes</th><th>Quiz answers</th><th>Praised for class work</th></tr></thead>
          <tbody>{bird.engagement.map((e) => <tr key={e.className} data-testid="engagement"><td>{e.className}</td><td className="tnum">{e.students}</td><td className="tnum">{e.doubtsAsked}</td><td className="tnum">{e.quizzes}</td><td className="tnum">{e.quizzes ? `${e.quizParticipation}%` : '–'}</td><td className="tnum">{e.praised}</td></tr>)}</tbody></table>
      </div>

      <div className="panel space-y-3">
        <h4 className="font-bold">Exam and class observations ({waiting.length} waiting for review)</h4>
        {!leader && (
          <form className="space-y-3" onSubmit={async (e) => {
            e.preventDefault();
            const sent = await send({ action: 'observation', date: form.date, className: form.className, subject: form.subject, kind: form.kind, minutes: Number(form.minutes), alerts: form.alerts.filter((a) => a.note.trim()).map((a) => ({ minute: Number(a.minute) || 0, note: a.note })) });
            setProblem(sent.ok ? '' : sent.error);
            if (sent.ok) { setForm({ ...form, alerts: [{ minute: '', note: '' }] }); await reload(); }
          }}>
            <div className="grid gap-3 sm:grid-cols-5">
              <label className="block font-bold">Date<input type="date" className="field mt-1 block w-full" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
              <label className="block font-bold">Class<select className="field mt-1 block w-full" value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })}>{view.classes.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className="block font-bold">Subject<input className="field mt-1 block w-full" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></label>
              <label className="block font-bold">Kind<select className="field mt-1 block w-full" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as 'exam' | 'class' })}><option value="exam">Exam</option><option value="class">Class</option></select></label>
              <label className="block font-bold">Minutes<input type="number" min={1} max={300} className="field mt-1 block w-full" value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })} /></label>
            </div>
            <fieldset className="space-y-2"><legend className="font-bold">What was noticed (evidence)</legend>
              {form.alerts.map((a, i) => (
                <div key={i} className="flex gap-2">
                  <input type="number" min={0} className="field w-24" placeholder="Minute" aria-label={`Minute of note ${i + 1}`} value={a.minute} onChange={(e) => setForm({ ...form, alerts: form.alerts.map((x, k) => (k === i ? { ...x, minute: e.target.value } : x)) })} />
                  <input className="field flex-1" maxLength={140} placeholder="For example: two students talked for about 3 minutes" aria-label={`Note ${i + 1}`} value={a.note} onChange={(e) => setForm({ ...form, alerts: form.alerts.map((x, k) => (k === i ? { ...x, note: e.target.value } : x)) })} />
                </div>
              ))}
              {form.alerts.length < 10 && <button type="button" className="link" onClick={() => setForm({ ...form, alerts: [...form.alerts, { minute: '', note: '' }] })}>Add another note</button>}
            </fieldset>
            {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
            <button type="submit" className="btn btn-primary" disabled={!form.className || !form.subject}>Send for review</button>
          </form>
        )}
        {bird.observations.length ? (
          <ul className="space-y-3" data-testid="observations">
            {bird.observations.map((o) => (
              <li key={o.id} className="panel-quiet space-y-1">
                <p className="font-bold">{o.className} {o.subject} {o.kind === 'exam' ? 'exam' : 'class'}, {o.date} <span className="inst-badge" data-testid="review-state">{o.review ? REVIEW_DECISIONS[o.review.decision] : 'Waiting for review'}</span></p>
                <p className="text-sm text-soft">Written by {o.teacherName}, {o.minutes} minutes, {o.alerts.length} note{o.alerts.length === 1 ? '' : 's'}.</p>
                {o.alerts.length > 0 && <ul className="list-disc pl-5 text-sm">{o.alerts.map((a, i) => <li key={i}>Minute {a.minute}: {a.note}</li>)}</ul>}
                {o.review && <p className="text-sm">Reviewed by {o.review.byName}, {when(o.review.at)}.{o.review.note ? ` ${o.review.note}` : ''}</p>}
                {leader && !o.review && (
                  <div className="flex flex-wrap items-end gap-2">
                    <label className="block text-sm font-bold">Note<input className="field mt-1 block" maxLength={300} value={notes[o.id] ?? ''} onChange={(e) => setNotes({ ...notes, [o.id]: e.target.value })} /></label>
                    {(Object.keys(REVIEW_DECISIONS) as ReviewDecision[]).map((d) => (
                      <button key={d} type="button" className="btn btn-quiet !min-h-9" onClick={async () => { await send({ action: 'review-observation', id: o.id, decision: d, note: notes[o.id] ?? '' }); await reload(); }}>{REVIEW_DECISIONS[d]}</button>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="text-soft">No observations yet.</p>}
      </div>

      {leader && <Bubbles />}

      {leader && view.audit && (
        <div className="panel space-y-2" data-testid="audit">
          <h4 className="font-bold">Who opened or changed monitoring records</h4>
          <table className="data-table w-full text-sm"><thead><tr><th>When</th><th>Who</th><th>What</th><th>About</th></tr></thead>
            <tbody>{view.audit.slice(0, 40).map((a) => <tr key={a.id}><td>{when(a.at)}</td><td>{a.byName}</td><td>{a.action}</td><td>{a.target}</td></tr>)}</tbody></table>
        </div>
      )}
    </section>
  );
}

/** Link a Smart Bubble robot to a student. The key is shown once, here, and never again. */
function Bubbles() {
  const { view, reload } = useSchool();
  const students = view.people.filter((p) => p.role === 'student');
  const [name, setName] = useState('');
  const [studentId, setStudentId] = useState(students[0]?.id ?? '');
  const [key, setKey] = useState('');
  const [problem, setProblem] = useState('');
  return (
    <div className="panel space-y-3" data-testid="bubbles">
      <h4 className="font-bold">Smart Bubble robots</h4>
      <p className="text-sm text-soft">A robot signs in with its own key and acts as one student. It can read that student&apos;s timetable and homework, ask a teacher a doubt and answer a pop-up quiz, nothing else. The robot hardware itself has not been tested.</p>
      <form className="flex flex-wrap items-end gap-3" onSubmit={async (e) => {
        e.preventDefault();
        const sent = await send({ action: 'add-bubble', name, studentId });
        if (!sent.ok) { setProblem(sent.error); return; }
        setProblem('');
        setKey((sent.data as { key: string }).key);
        setName('');
        await reload();
      }}>
        <label className="block font-bold">Robot name<input className="field mt-1 block" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
        <label className="block font-bold">Student<select className="field mt-1 block" value={studentId} onChange={(e) => setStudentId(e.target.value)}>{students.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.className})</option>)}</select></label>
        <button type="submit" className="btn btn-primary" disabled={!name.trim() || !studentId}>Link robot</button>
      </form>
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      {key && <p className="notice" data-testid="bubble-key">Copy this key now. It is not shown again: <code className="break-all">{key}</code></p>}
      <ul className="space-y-1">
        {(view.bubbles ?? []).map((b) => (
          <li key={b.id} className="flex flex-wrap items-center gap-3" data-testid="bubble-row">
            <span><b>{b.name}</b> for {b.studentName}{b.lastSeen ? `, last used ${when(b.lastSeen)}` : ', never used'}</span>
            <button type="button" className="link" onClick={async () => { await send({ action: 'remove-bubble', id: b.id }); await reload(); }}>Remove</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
