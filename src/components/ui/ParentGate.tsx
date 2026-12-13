'use client';

import { useState, useSyncExternalStore } from 'react';
import { checkPin, forgetPin, hasPin, isUnlocked, setPin } from '@/lib/client/pin';
import { useLearner } from '@/lib/client/learner';

const subscribe = () => () => undefined;

/** The lock on one student's parent area. */
export function ParentGate({ student, children, onlyIfPinSet = false }: { student: { id: string; nickname: string }; children: React.ReactNode; onlyIfPinSet?: boolean }) {
  // Read browser storage only after hydration.
  const initial = useSyncExternalStore(subscribe, () => (isUnlocked(student.id) ? 'open' : hasPin(student.id) ? 'enter' : 'create'), () => 'loading');
  const { remove } = useLearner();
  const [unlocked, setUnlocked] = useState(false);
  const [pin, setValue] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  if (initial === 'loading') return <p role="status">Loading…</p>;
  if (unlocked || initial === 'open' || (onlyIfPinSet && initial === 'create')) return <>{children}</>;
  const creating = initial === 'create';

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!/^\d{4,8}$/.test(pin)) return setProblem('Use 4 to 8 digits.');
    if (creating) {
      if (pin !== again) return setProblem('The two PINs do not match.');
      await setPin(pin, student.id);
    } else if (!(await checkPin(pin, student.id))) return setProblem('That PIN is not right.');
    setUnlocked(true);
  }

  async function reset() {
    try {
      await remove(student.id);
      forgetPin(student.id);
      window.location.reload();
    } catch (error) {
      console.error(error);
      setProblem('It could not be deleted. Check the internet connection and try again.');
    }
  }

  return (
    <form onSubmit={submit} className="panel mx-auto max-w-md space-y-4 p-6 sm:p-8">
      <h1 className="text-2xl font-bold">{creating ? 'Create a parent PIN' : 'Parent area'}</h1>
      <p className="text-soft">{creating ? `Choose a PIN ${student.nickname} does not know. It opens ${student.nickname}’s parent area only.` : `Enter the parent PIN for ${student.nickname}.`}</p>
      <div><label htmlFor="pin" className="font-bold">PIN</label><input id="pin" type="password" inputMode="numeric" autoComplete="off" className="field mt-1" value={pin} maxLength={8} onChange={(e) => setValue(e.target.value)} /></div>
      {creating && <div><label htmlFor="pin-again" className="font-bold">PIN again</label><input id="pin-again" type="password" inputMode="numeric" autoComplete="off" className="field mt-1" value={again} maxLength={8} onChange={(e) => setAgain(e.target.value)} /></div>}
      {problem && <p role="alert" className="text-danger">{problem}</p>}
      <button type="submit" className="btn btn-primary w-full">{creating ? 'Create PIN' : 'Open'}</button>
      {!creating && (confirmReset
        ? <div className="rounded-xl bg-red-50 p-3"><p>This deletes {student.nickname} with all lessons and results saved on this device.</p><div className="mt-2 flex gap-2"><button type="button" className="btn btn-danger" onClick={() => void reset()}>Delete and reset</button><button type="button" className="btn btn-quiet" onClick={() => setConfirmReset(false)}>Cancel</button></div></div>
        : <button type="button" className="link block text-sm" onClick={() => setConfirmReset(true)}>I forgot the PIN</button>)}
    </form>
  );
}
