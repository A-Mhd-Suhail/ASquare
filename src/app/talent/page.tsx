'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Logo } from '@/components/ui/SiteHeader';
import { INTERESTS, type InterestKind, type ScoutView, type Talent } from '@/lib/talent';

type State = { kind: 'loading' } | { kind: 'out' } | { kind: 'off'; message: string } | { kind: 'in'; view: ScoutView };

async function send(body: object): Promise<string> {
  const response = await fetch('/api/scout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  if (response?.ok) return '';
  return (await response?.json().catch(() => null))?.error ?? 'That did not work. Check the internet connection.';
}

function Door({ done }: { done(): void }) {
  const [join, setJoin] = useState(false);
  const [form, setForm] = useState({ company: '', person: '', email: '', password: '' });
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const field = (key: keyof typeof form, label: string, type = 'text', auto = 'off') => (
    <label className="block font-bold">{label}
      <input type={type} className="field mt-1 block w-full" value={form[key]} maxLength={type === 'password' ? 200 : 120} autoComplete={auto} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );
  return (
    <form className="panel mx-auto w-full max-w-md space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      const failed = await send(join ? { action: 'apply', ...form } : { action: 'login', email: form.email, password: form.password || ' ' });
      setBusy(false);
      setProblem(failed);
      if (!failed) done();
    }}>
      <div className="seg w-full" role="group" aria-label="Log in or apply">
        <button type="button" aria-pressed={!join} onClick={() => { setJoin(false); setProblem(''); }}>Log in</button>
        <button type="button" aria-pressed={join} onClick={() => { setJoin(true); setProblem(''); }}>Apply for access</button>
      </div>
      {join && field('company', 'Company or organisation', 'text', 'organization')}
      {join && field('person', 'Your name', 'text', 'name')}
      {field('email', 'Work email', 'email', 'email')}
      {field('password', 'Password', 'password', join ? 'new-password' : 'current-password')}
      {join && <p className="text-sm text-soft">8 letters or more. We check every application before any student can be seen.</p>}
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      <button type="submit" className="btn btn-primary w-full" disabled={busy}>{join ? 'Send application' : 'Log in'}</button>
    </form>
  );
}

function Card({ student, sent }: { student: Talent; sent(): void }) {
  const [kind, setKind] = useState<InterestKind>('internship');
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState('');
  return (
    <li className="talent-card" data-testid="talent">
      <div className="flex items-center gap-3">
        <span className="talent-face" aria-hidden="true">{student.avatar}</span>
        <div className="min-w-0 flex-1"><h3 className="truncate text-lg font-bold">{student.username}</h3><p className="text-sm text-soft">{student.level}</p></div>
        <p className="text-right"><strong className="block font-display text-2xl tnum">{student.score}</strong><span className="text-xs text-soft">Nebula Score</span></p>
      </div>
      {student.skills.length > 0 && <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Skills">{student.skills.map((s) => <li key={s} className="talent-skill">{s}</li>)}</ul>}
      <p className="mt-3 text-sm text-soft tnum">{student.certificates.length} certificates, {student.projects.length} projects, {student.lessons} lessons, {student.streak} day streak</p>
      {student.certificates.length > 0 && (
        <details className="talent-more"><summary>Certificates</summary>
          <ul>{student.certificates.map((c) => <li key={c.id}><strong>{c.title}</strong>: {c.right} of {c.total}. Number {c.id}</li>)}</ul>
        </details>
      )}
      {student.projects.length > 0 && (
        <details className="talent-more"><summary>Projects</summary>
          <ul>{student.projects.map((p, i) => <li key={i}><strong>{p.title}</strong> ({p.language})<p>{p.about}</p>{p.code && <pre tabIndex={0}>{p.code}</pre>}</li>)}</ul>
        </details>
      )}
      <details className="talent-more"><summary>{student.interested ? 'Interest sent. Send again' : 'Show interest'}</summary>
        <form className="mt-2 space-y-2" onSubmit={async (e) => {
          e.preventDefault();
          const failed = await send({ action: 'interest', username: student.username, kind, message });
          setProblem(failed);
          if (!failed) { setMessage(''); sent(); }
        }}>
          <label className="block font-bold">Offer<select className="field mt-1 block w-full" value={kind} onChange={(e) => setKind(e.target.value as InterestKind)}>{Object.entries(INTERESTS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
          <label className="block font-bold">Message to the parent<textarea className="field mt-1 block w-full" rows={3} maxLength={400} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
          <p className="text-sm text-soft">The student’s parent sees this with your company, name and email. No links or phone numbers.</p>
          {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
          <button type="submit" className="btn btn-primary">Send to the parent</button>
        </form>
      </details>
    </li>
  );
}

export default function TalentPage() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [find, setFind] = useState('');
  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/scout');
      if (response.ok) return setState({ kind: 'in', view: await response.json() as ScoutView });
      if (response.status === 401) return setState({ kind: 'out' });
      setState({ kind: 'off', message: (await response.json().catch(() => null))?.error ?? 'The server cannot be reached.' });
    } catch {
      setState({ kind: 'off', message: 'No internet connection.' });
    }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the recruiter's page from the server after mounting.
  useEffect(() => { void load(); }, [load]);
  const view = state.kind === 'in' ? state.view : null;
  const wanted = find.trim().toLowerCase();
  const students = view?.students.filter((s) => !wanted || [s.username, ...s.skills, ...s.certificates.map((c) => c.title), ...s.projects.map((p) => p.language)].some((t) => t.toLowerCase().includes(wanted))) ?? [];
  return (
    <div className="talent">
      <header className="talent-head">
        <div className="talent-wrap flex items-center justify-between gap-3">
          <Logo light />
          {view && <button type="button" className="talent-out" onClick={async () => { await send({ action: 'logout' }); await load(); }}>Log out</button>}
        </div>
        <div className="talent-wrap">
          <h1>Nebula Talent Hub</h1>
          <p>Meet students through what they have built and passed: certificates, projects and skills. Parents decide who is listed and who replies.</p>
        </div>
      </header>
      <main id="main" className="talent-wrap py-8">
        {state.kind === 'loading' && <p role="status">Loading…</p>}
        {state.kind === 'off' && <p role="alert" className="notice">{state.message}</p>}
        {state.kind === 'out' && <Door done={() => void load()} />}
        {view && !view.me.approved && <p className="notice !p-5" data-testid="talent-waiting">Thank you, {view.me.person}. Your application for {view.me.company} is being checked. Students appear here once it is approved.</p>}
        {view?.me.approved && (
          <>
            <label className="block max-w-md font-bold">Search by skill, course or username<input type="search" className="field mt-1 block w-full" value={find} onChange={(e) => setFind(e.target.value)} /></label>
            <h2 className="sr-only">Students</h2>
            {students.length ? <ul className="talent-grid">{students.map((s) => <Card key={s.username} student={s} sent={() => void load()} />)}</ul>
              : <p className="mt-6 text-soft">{wanted ? 'Nobody matches that.' : 'No student is listed yet.'}</p>}
          </>
        )}
        <p className="mt-10 text-sm text-soft"><Link href="/privacy" className="link">How information is handled</Link></p>
      </main>
    </div>
  );
}
