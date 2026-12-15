'use client';

import { useState } from 'react';
import { DAYS, ROLES, SCHOOL_DAYS, type Person, type SchoolRole } from '@/lib/institution';
import { send, studentsOf, useSchool } from './api';

/** Totals for the admin and Head Master: people, and who is in which class. */
export function Overview() {
  const { view } = useSchool();
  const count = (role: SchoolRole) => view.people.filter((p) => p.role === role).length;
  const today = new Date().getDay();
  return (
    <div className="space-y-5">
      <div className="inst-stats">
        {([['Teachers', count('teacher')], ['Students', count('student')], ['Classes', view.classes.length], ['Periods today', view.periods.filter((p) => p.day === today).length]] as const).map(([label, n]) => (
          <div key={label} className="inst-stat" data-testid={`stat-${label}`}><strong className="tnum">{n}</strong><span>{label}</span></div>
        ))}
      </div>
      <section aria-labelledby="by-class" className="panel">
        <h3 id="by-class" className="text-lg font-bold">Students in each class</h3>
        {view.classes.length ? (
          <ul className="mt-3 divide-y divide-line">
            {view.classes.map((c) => {
              const list = studentsOf(view, c);
              return (
                <li key={c} className="py-2">
                  <details open>
                    <summary className="flex cursor-pointer justify-between gap-3"><strong>{c}</strong><span className="tnum text-soft">{list.length} student{list.length === 1 ? '' : 's'}</span></summary>
                    <p className="mt-1 text-sm text-soft">{list.map((s) => `${s.name} (${s.id})`).join(', ') || 'No students yet.'}</p>
                  </details>
                </li>
              );
            })}
          </ul>
        ) : <p className="mt-2 text-soft">Add students with their class under People.</p>}
      </section>
    </div>
  );
}

/** Gives IDs to the Head Master, teachers and students. The first password is shown once, to hand over. */
export function People() {
  const { view, reload } = useSchool();
  const [form, setForm] = useState({ role: 'teacher' as Exclude<SchoolRole, 'admin'>, name: '', className: '', subjects: '' });
  const [issued, setIssued] = useState<{ person: Person; password: string } | null>(null);
  const [problem, setProblem] = useState('');
  const roles = view.me.role === 'admin' ? (['teacher', 'student', 'hm'] as const) : (['teacher', 'student'] as const);
  const act = async (body: object) => {
    const sent = await send<{ person?: Person; password?: string }>(body);
    setProblem(sent.ok ? '' : sent.error);
    if (sent.ok) await reload();
    return sent;
  };
  return (
    <div className="space-y-5">
      <form className="panel space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        const sent = await act({ action: 'add-person', role: form.role, name: form.name, className: form.className || undefined, subjects: form.subjects ? form.subjects.split(',').map((x) => x.trim()).filter(Boolean) : undefined });
        if (sent.ok && sent.data.person) { setIssued({ person: sent.data.person, password: sent.data.password! }); setForm({ ...form, name: '' }); }
      }}>
        <h3 className="text-lg font-bold">Give a new ID</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block font-bold">Role<select className="field mt-1 block w-full" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as typeof form.role })}>{roles.map((r) => <option key={r} value={r}>{ROLES[r]}</option>)}</select></label>
          <label className="block font-bold">Full name<input className="field mt-1 block w-full" value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="block font-bold">{form.role === 'student' ? 'Class (like 8-A)' : 'Class teacher of (optional)'}<input className="field mt-1 block w-full uppercase" value={form.className} maxLength={16} onChange={(e) => setForm({ ...form, className: e.target.value })} /></label>
          {form.role !== 'student' && <label className="block font-bold">Subjects (comma between)<input className="field mt-1 block w-full" value={form.subjects} onChange={(e) => setForm({ ...form, subjects: e.target.value })} /></label>}
        </div>
        <button type="submit" className="btn btn-primary" disabled={!form.name}>Create ID</button>
      </form>
      {issued && (
        <div className="inst-slip" role="status" data-testid="issued">
          <p className="font-bold">Give this to {issued.person.name}. The password is shown only now.</p>
          <dl className="verify-facts mt-2">
            <dt>Institution ID</dt><dd className="tnum">{view.institution.code}</dd>
            <dt>Their ID</dt><dd className="tnum" data-testid="issued-id">{issued.person.id}</dd>
            <dt>First password</dt><dd className="tnum" data-testid="issued-password">{issued.password}</dd>
          </dl>
          <button type="button" className="btn btn-quiet mt-2" onClick={() => setIssued(null)}>Done</button>
        </div>
      )}
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      <section aria-labelledby="people-list">
        <h3 id="people-list" className="text-lg font-bold">Everyone with an ID</h3>
        <ul className="mt-2 divide-y divide-line border-y border-line">
          {[...view.people].sort((a, b) => a.id.localeCompare(b.id)).map((p) => (
            <li key={p.id} className="flex min-h-14 flex-wrap items-center gap-3 py-2" data-testid="person">
              <span className="inst-badge tnum">{p.id}</span>
              <span className="min-w-0 flex-1"><strong>{p.name}</strong><span className="block text-sm text-soft">{ROLES[p.role]}{p.className ? `, ${p.className}` : ''}{p.subjects?.length ? `, ${p.subjects.join(', ')}` : ''}</span></span>
              {(p.role !== 'hm' || view.me.role === 'admin') && (
                <>
                  <button type="button" className="btn btn-quiet" onClick={async () => { const sent = await act({ action: 'reset-password', id: p.id }); if (sent.ok) setIssued({ person: p, password: sent.data.password! }); }}>New password</button>
                  <button type="button" className="btn btn-quiet" onClick={() => void act({ action: 'remove-person', id: p.id })}>Remove</button>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** The weekly timetable and the syllabus that decides each day's topic. */
export function Timetable() {
  const { view, reload } = useSchool();
  const teachers = view.people.filter((p) => p.role === 'teacher' || p.role === 'hm');
  const [form, setForm] = useState({ day: 1, start: '09:00', end: '09:45', className: '', subject: '', teacherId: '' });
  const [syl, setSyl] = useState({ className: '', subject: '', topics: '' });
  const [term, setTerm] = useState(view.institution.termStart);
  const [problem, setProblem] = useState('');
  const act = async (body: object) => { const sent = await send(body); setProblem(sent.ok ? '' : sent.error); if (sent.ok) await reload(); return sent.ok; };
  return (
    <div className="space-y-5">
      <div className="inst-week" role="table" aria-label="Weekly timetable">
        {SCHOOL_DAYS.map((d) => (
          <div key={d} role="rowgroup" className="inst-week-day">
            <h4 role="row"><span role="columnheader">{DAYS[d]}</span></h4>
            {view.periods.filter((p) => p.day === d).sort((a, b) => a.start.localeCompare(b.start)).map((p) => (
              <div key={p.id} role="row" className="inst-cell" data-testid="period">
                <span role="cell" className="tnum text-xs">{p.start}–{p.end}</span>
                <span role="cell" className="font-bold">{p.className} {p.subject}</span>
                <span role="cell" className="text-xs text-soft">{teachers.find((t) => t.id === p.teacherId)?.name ?? p.teacherId}</span>
                <button type="button" className="inst-x" aria-label={`Remove ${p.subject} for ${p.className} on ${DAYS[d]}`} onClick={() => void act({ action: 'remove-period', id: p.id })}>×</button>
              </div>
            ))}
          </div>
        ))}
      </div>
      <form className="panel space-y-3" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'add-period', ...form })) setForm({ ...form, subject: '' }); }}>
        <h3 className="text-lg font-bold">Add a period</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block font-bold">Day<select className="field mt-1 block w-full" value={form.day} onChange={(e) => setForm({ ...form, day: Number(e.target.value) })}>{SCHOOL_DAYS.map((d) => <option key={d} value={d}>{DAYS[d]}</option>)}</select></label>
          <label className="block font-bold">Starts<input type="time" className="field mt-1 block w-full" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></label>
          <label className="block font-bold">Ends<input type="time" className="field mt-1 block w-full" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} /></label>
          <label className="block font-bold">Class<input className="field mt-1 block w-full uppercase" list="inst-classes" value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} /></label>
          <label className="block font-bold">Subject<input className="field mt-1 block w-full" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></label>
          <label className="block font-bold">Teacher<select className="field mt-1 block w-full" value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}><option value="">Choose</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.id})</option>)}</select></label>
        </div>
        <datalist id="inst-classes">{view.classes.map((c) => <option key={c} value={c} />)}</datalist>
        <button type="submit" className="btn btn-primary" disabled={!form.className || !form.subject || !form.teacherId}>Add period</button>
      </form>
      <form className="panel space-y-3" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'syllabus', className: syl.className, subject: syl.subject, topics: syl.topics.split('\n') })) setSyl({ ...syl, topics: '' }); }}>
        <h3 className="text-lg font-bold">Syllabus: topics in teaching order</h3>
        <p className="text-sm text-soft">Each meeting of a class and subject takes the next topic. The calendar shows it on every date, so teachers and students know it in advance.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block font-bold">Class<input className="field mt-1 block w-full uppercase" list="inst-classes" value={syl.className} onChange={(e) => setSyl({ ...syl, className: e.target.value })} /></label>
          <label className="block font-bold">Subject<input className="field mt-1 block w-full" value={syl.subject} onChange={(e) => setSyl({ ...syl, subject: e.target.value })} /></label>
        </div>
        <label className="block font-bold">Topics, one on each line<textarea className="field mt-1 block w-full" rows={5} value={syl.topics} onChange={(e) => setSyl({ ...syl, topics: e.target.value })} /></label>
        <button type="submit" className="btn btn-primary" disabled={!syl.className || !syl.subject || !syl.topics.trim()}>Save syllabus</button>
        {view.syllabus.length > 0 && (
          <ul className="space-y-1 text-sm">{view.syllabus.map((s) => <li key={`${s.className}|${s.subject}`}><strong>{s.className} {s.subject}</strong>: {s.topics.length} topics, starting with “{s.topics[0]}”</li>)}</ul>
        )}
      </form>
      <form className="panel flex flex-wrap items-end gap-3" onSubmit={async (e) => { e.preventDefault(); await act({ action: 'term', termStart: term }); }}>
        <label className="block font-bold">Term began on<input type="date" className="field mt-1 block" value={term} onChange={(e) => setTerm(e.target.value)} /></label>
        <button type="submit" className="btn btn-quiet">Save</button>
      </form>
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
    </div>
  );
}

/** What was sent for verification, for the institution admin. */
export function Documents() {
  const { view } = useSchool();
  const a = view.application;
  if (!a) return null;
  return (
    <section className="panel space-y-3" aria-labelledby="docs">
      <h3 id="docs" className="text-lg font-bold">Verification: {a.status === 'approved' ? 'approved' : a.status}</h3>
      <dl className="verify-facts">
        <dt>Registration number</dt><dd>{a.registration}</dd>
        <dt>Board</dt><dd>{a.board}</dd>
        <dt>Contact</dt><dd>{a.contactName}, {a.phone}</dd>
        <dt>Email</dt><dd className="break-all">{a.email}</dd>
      </dl>
      <h4 className="font-bold">Documents you said you will show</h4>
      <ul className="list-disc pl-5">{a.documents.map((d) => <li key={d}>{d}</li>)}</ul>
      <p className="text-sm text-soft">Files are not uploaded to this site. The site owner asks for them on your official email and checks them there.</p>
    </section>
  );
}
