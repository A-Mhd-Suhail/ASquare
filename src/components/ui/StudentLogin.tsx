'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CharacterFigure } from '@/components/characters/CharacterFigure';
import { asCharacter } from '@/lib/characters/registry';
import { useLearner } from '@/lib/client/learner';
import { checkStudentPin, hasStudentPin, isStudentPin, sameStudent, setStudentPin } from '@/lib/client/student-pin';
import { GRADES } from '@/lib/grades';
import type { Profile } from '@/lib/storage/types';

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

function PinForm({ student }: { student: Profile }) {
  const { store, signIn } = useLearner();
  const [known, setKnown] = useState<boolean | null>(null);
  const [username, setUsername] = useState(student.nickname);
  const { profiles, select } = useLearner();
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  /** False once another student is chosen, so a check that finishes late opens nothing. */
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);

  const look = useCallback(async () => {
    if (!store) return;
    try { setKnown(await hasStudentPin(store, student.id)); setProblem(''); } catch (error) { console.error(error); setProblem('The saved password could not be read. Check the connection and try again.'); }
  }, [store, student.id]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads whether this student has a PIN yet.
  useEffect(() => { void look(); }, [look]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!store || busy) return;
    const named = sameStudent(profiles, username);
    if (!named) return setProblem('No student here has that username.');
    if (named.id !== student.id) { select(named.id); return setProblem(''); }
    if (!isStudentPin(pin)) return setProblem('Type your password.');
    if (!known && pin !== again) return setProblem('The two passwords are not the same.');
    setBusy(true);
    try {
      if (!known) { await setStudentPin(store, student.id, pin); if (here.current) signIn(student.id); return; }
      const result = await checkStudentPin(store, student.id, pin);
      if (!here.current) return;
      if (result.ok) return signIn(student.id);
      setPin('');
      if (result.reason === 'wrong') setProblem(`That password is not right. ${result.left} ${result.left === 1 ? 'try' : 'tries'} left.`);
      else if (result.reason === 'locked') setProblem(`Too many wrong tries. Wait ${Math.max(1, Math.ceil((result.until - Date.now()) / 60_000))} minute or more, then try again.`);
      else await look();
    } catch (error) {
      console.error(error);
      setProblem('This could not be saved. Check that the browser allows saving data, then try again.');
    } finally {
      setBusy(false);
    }
  }

  if (known === null) return problem ? <p role="alert" className="text-danger">{problem} <button type="button" className="link" onClick={() => void look()}>Try again</button></p> : <p role="status">Loading…</p>;
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex justify-center" aria-hidden="true"><CharacterFigure id={asCharacter(student.teacher)} state="happy" className="h-36 w-auto" /></div>
      <h1 className="text-2xl font-bold">{known ? `Hello, ${student.nickname}. Log in` : `${student.nickname}, choose your password`}</h1>
      {!known && <p id="pin-rules" className="text-soft">Any password you like and can remember.</p>}
      <div>
        <label htmlFor="student-username" className="block font-bold">Username</label>
        <input id="student-username" className="field mt-1 block w-full max-w-72 !text-lg" autoComplete="off" value={username} maxLength={24} onChange={(e) => setUsername(e.target.value)} />
      </div>
      <PinField id="student-pin" label="Password" value={pin} onChange={setPin} describedBy={known ? undefined : 'pin-rules'} />
      {!known && <PinField id="student-pin-again" label="The same password again" value={again} onChange={setAgain} />}
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      <button type="submit" className="btn btn-sun btn-big" disabled={busy}>{known ? 'Log in' : 'Save password and start'}</button>
      {known && <p className="text-sm text-soft">Forgot it? A parent can reset your password in <Link href="/parent" className="link">Parent area</Link>, under Children.</p>}
    </form>
  );
}

/** Asks which student is here and for their PIN, before any lesson of theirs is shown. */
export function StudentLogin() {
  const { profiles, profile, select } = useLearner();
  if (!profile) return null;
  return (
    <div className="mx-auto max-w-xl space-y-5" data-testid="student-login">
      <div className="panel p-6 sm:p-8"><PinForm key={profile.id} student={profile} /></div>
      <div className="panel space-y-3">
        <h2 className="text-lg font-bold">Who is learning?</h2>
        <ul className="flex flex-wrap gap-2">
          {profiles.map((p) => (
            <li key={p.id}><button type="button" aria-pressed={p.id === profile.id} className="btn btn-quiet aria-pressed:!border-pen aria-pressed:!bg-marigold-soft" onClick={() => select(p.id)}><span aria-hidden="true">{p.avatar}</span> {p.nickname}, {GRADES[p.grade].label}</button></li>
          ))}
        </ul>
        <Link href="/onboarding" className="link inline-block">I am a new student</Link>
      </div>
    </div>
  );
}
