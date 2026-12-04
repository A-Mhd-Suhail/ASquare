'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CharacterFigure } from '@/components/characters/CharacterFigure';
import { asCharacter } from '@/lib/characters/registry';
import { useLearner } from '@/lib/client/learner';
import { checkStudentPin, hasStudentPin, isStudentPin, setStudentPin } from '@/lib/client/student-pin';
import { GRADES } from '@/lib/grades';
import type { Profile } from '@/lib/storage/types';

const digits = (value: string) => value.replace(/\D/g, '').slice(0, 5);

export function PinField({ id, label, value, onChange, describedBy }: { id: string; label: string; value: string; onChange(next: string): void; describedBy?: string }) {
  return (
    <div>
      <label htmlFor={id} className="block font-bold">{label}</label>
      <input id={id} type="password" inputMode="numeric" autoComplete="off" aria-describedby={describedBy} className="field mt-1 max-w-40 !text-2xl tracking-widest" value={value} maxLength={5} onChange={(e) => onChange(digits(e.target.value))} />
    </div>
  );
}

function PinForm({ student }: { student: Profile }) {
  const { store, signIn } = useLearner();
  const [known, setKnown] = useState<boolean | null>(null);
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  /** False once another student is chosen, so a check that finishes late opens nothing. */
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);

  const look = useCallback(async () => {
    if (!store) return;
    try { setKnown(await hasStudentPin(store, student.id)); setProblem(''); } catch (error) { console.error(error); setProblem('The saved PIN could not be read. Check the connection and try again.'); }
  }, [store, student.id]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads whether this student has a PIN yet.
  useEffect(() => { void look(); }, [look]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!store || busy) return;
    if (!isStudentPin(pin)) return setProblem('Type five digits.');
    if (!known && pin !== again) return setProblem('The two PINs are not the same.');
    setBusy(true);
    try {
      if (!known) { await setStudentPin(store, student.id, pin); if (here.current) signIn(student.id); return; }
      const result = await checkStudentPin(store, student.id, pin);
      if (!here.current) return;
      if (result.ok) return signIn(student.id);
      setPin('');
      if (result.reason === 'wrong') setProblem(`That PIN is not right. ${result.left} ${result.left === 1 ? 'try' : 'tries'} left.`);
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
      <h1 className="text-2xl font-bold">{known ? `Hello, ${student.nickname}. Enter your PIN` : `${student.nickname}, choose your PIN`}</h1>
      {!known && <p id="pin-rules" className="text-soft">Five digits you can remember. 12345 is only an example: choose your own.</p>}
      <PinField id="student-pin" label="Your five-digit PIN" value={pin} onChange={setPin} describedBy={known ? undefined : 'pin-rules'} />
      {!known && <PinField id="student-pin-again" label="The same PIN again" value={again} onChange={setAgain} />}
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      <button type="submit" className="btn btn-sun btn-big" disabled={busy}>{known ? 'Log in' : 'Save PIN and start'}</button>
      {known && <p className="text-sm text-soft">Forgot it? A parent can reset it in <Link href="/parent" className="link">Parent area</Link>, under Children.</p>}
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
