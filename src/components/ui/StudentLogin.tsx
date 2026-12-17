'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CharacterFigure } from '@/components/characters/CharacterFigure';
import { useLearner } from '@/lib/client/learner';
import { checkStudentPin, hasStudentPin, sameStudent, setStudentPin } from '@/lib/client/student-pin';
import { campusSignIn, campusSignOut } from '@/lib/client/campus-account';
import { demoProfile, isDemo } from '@/lib/client/demo';
import { studyRoomProfile } from '@/lib/client/school-link';
import type { InstitutionView } from '@/lib/institution';
import { Logo } from './SiteHeader';

export function PinField({ id, label, value, onChange, describedBy }: { id: string; label: string; value: string; onChange(next: string): void; describedBy?: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block font-bold">{label}</label>
      <input id={id} type={shown ? 'text' : 'password'} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby={describedBy} className="field mt-1 block w-full max-w-72 !text-lg" value={value} maxLength={200} onChange={(e) => onChange(e.target.value)} />
      <label className="mt-1 flex min-h-10 items-center gap-2 text-sm text-soft"><input type="checkbox" className="h-4 w-4 accent-[var(--pen)]" checked={shown} onChange={(e) => setShown(e.target.checked)} /> Show<span className="sr-only"> {label}</span></label>
    </div>
  );
}

/**
 * The front door: a username and a password, or a look around first. It never lists who else uses
 * this device; a student is found only by typing their own username.
 */
export function StudentLogin() {
  const router = useRouter();
  const { store, profiles, signIn, save, problem: loading } = useLearner();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [school, setSchool] = useState<string | null>(null);

  /** The same login as the school's: school ID, student ID and password. It opens My Study Room straight away. */
  async function schoolLogin() {
    const login = await fetch('/api/institution', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'login', institution: school, id: username.trim(), password, parent: false }) }).catch(() => null);
    if (!login?.ok) return setProblem((await login?.json().catch(() => null))?.error ?? 'The school login did not work. Check the school ID, student ID and password.');
    const view = await fetch('/api/institution').then((r) => (r.ok ? r.json() as Promise<InstitutionView> : null)).catch(() => null);
    if (!view || view.me.role !== 'student') return setProblem('This login is for students. Teachers and parents use the Institution portal.');
    await campusSignOut();
    const id = await studyRoomProfile(store!, view, save);
    signIn(id);
    router.push('/dashboard');
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!store || busy) return;
    if (!username.trim() || !password) return setProblem('Type your username and password.');
    if (school !== null && !school.trim()) return setProblem('Type your school ID, like INS-ABC123.');
    setBusy(true);
    setProblem('');
    try {
      if (school !== null) return await schoolLogin();
      const found = sameStudent(profiles, username);
      const named = isDemo(found) ? undefined : found;
      await campusSignOut();
      if (!named) {
        // Made on another device: the password is checked by Campus, then this device asks for the class.
        if (await campusSignIn(username.trim(), password)) return router.push(`/onboarding?name=${encodeURIComponent(username.trim())}`);
        return setProblem('That username and password do not match an account here. Check them, or create an account.');
      }
      if (!(await hasStudentPin(store, named.id))) await setStudentPin(store, named.id, password);
      else {
        const result = await checkStudentPin(store, named.id, password);
        if (!result.ok) {
          setPassword('');
          if (result.reason === 'wrong') return setProblem(`That password is not right. ${result.left} ${result.left === 1 ? 'try' : 'tries'} left.`);
          if (result.reason === 'locked') return setProblem(`Too many wrong tries. Wait ${Math.max(1, Math.ceil((result.until - Date.now()) / 60_000))} minute or more, then try again.`);
          return setProblem('Please try again.');
        }
      }
      await campusSignIn(named.nickname, password);
      signIn(named.id);
    } catch (error) {
      console.error(error);
      setProblem('This could not be checked. Allow the browser to save data, then try again.');
    } finally {
      setBusy(false);
    }
  }

  async function demo() {
    if (!store || busy) return;
    setBusy(true);
    try {
      await campusSignOut();
      let student = profiles.find(isDemo);
      if (!student) { student = demoProfile(); await save(student); }
      signIn(student.id);
    } catch (error) {
      console.error(error);
      setProblem('The demo could not start. Allow the browser to save data, then try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="door" data-testid="student-login">
      <aside className="door-board">
        <span className="door-logo"><Logo light /></span>
        <p className="door-line">Ask why.<br />Your teacher draws the answer.</p>
        <p className="door-chalk" aria-hidden="true"><span>½ + ¼ = ¾</span><span>E = mc²</span><span>for (i = 0; i &lt; n; i++)</span></p>
        <div className="door-cast" aria-hidden="true">
          {(['momo', 'pip', 'astra'] as const).map((id) => <CharacterFigure key={id} id={id} state={id === 'pip' ? 'happy' : 'idle'} className="h-full w-auto" />)}
        </div>
      </aside>
      <main id="main" className="door-side">
        <div className="door-card">
          <h1>Log in to Nebula</h1>
          <p className="door-sub">One username for your lessons, the Nebula Network and certificates.</p>
          {loading && <p role="alert" className="notice" data-tone="bad">{loading}</p>}
          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            {school !== null && <label className="door-field"><span>School ID</span>
              <input value={school} maxLength={20} placeholder="INS-XXXXXX" autoCapitalize="characters" spellCheck={false} data-testid="school-id" onChange={(e) => setSchool(e.target.value.toUpperCase())} />
            </label>}
            <label className="door-field"><span>{school !== null ? 'Student ID' : 'Username'}</span>
              <input value={username} maxLength={24} autoComplete="username" autoCapitalize="none" spellCheck={false} onChange={(e) => setUsername(e.target.value)} />
            </label>
            <div className="door-field">
              <label htmlFor="door-password">Password</label>
              <div className="relative">
                <input id="door-password" type={shown ? 'text' : 'password'} value={password} maxLength={200} autoComplete="current-password" onChange={(e) => setPassword(e.target.value)} />
                <button type="button" className="door-peek" aria-label={shown ? 'Hide password' : 'Show password'} onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'}</button>
              </div>
            </div>
            {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
            <button type="submit" className="door-go" disabled={busy || !store}>Log in</button>
          </form>
          <p className="mt-3 text-sm"><button type="button" className="link" data-testid="toggle-school" onClick={() => { setProblem(''); setSchool(school === null ? '' : null); }}>{school === null ? 'I have a school ID and student ID' : 'Use my Nebula username instead'}</button></p>
          <p className="door-or"><span>or</span></p>
          <button type="button" className="door-demo" disabled={busy || !store} onClick={() => void demo()}>Continue with demo</button>
          <p className="door-new">New here? <Link href="/onboarding" className="link">Create account</Link></p>
        </div>
        <nav aria-label="Main" className="door-foot">
          <Link href="/parent">Parent area</Link><Link href="/about">About</Link><Link href="/privacy">Privacy</Link>
        </nav>
      </main>
    </div>
  );
}
