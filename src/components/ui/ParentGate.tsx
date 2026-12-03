'use client';

import { useState, useSyncExternalStore } from 'react';
import { checkPin, hasPin, isUnlocked, resetDevice, setPin } from '@/lib/client/pin';

const subscribe = () => () => undefined;

export function ParentGate({ children, onlyIfPinSet = false }: { children: React.ReactNode; onlyIfPinSet?: boolean }) {
  // Read browser storage only after hydration.
  const initial = useSyncExternalStore(subscribe, () => (isUnlocked() ? 'open' : hasPin() ? 'enter' : 'create'), () => 'loading');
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
      await setPin(pin);
    } else if (!(await checkPin(pin))) return setProblem('That PIN is not right.');
    setUnlocked(true);
  }

  return (
    <form onSubmit={submit} className="panel mx-auto max-w-md space-y-4 p-6 sm:p-8">
      <h1 className="text-2xl font-bold">{creating ? 'Create a parent PIN' : 'Parent area'}</h1>
      <p className="text-soft">{creating ? 'Choose a PIN your child does not know. It protects settings on this device.' : 'Enter your parent PIN.'}</p>
      <div><label htmlFor="pin" className="font-bold">PIN</label><input id="pin" type="password" inputMode="numeric" autoComplete="off" className="field mt-1" value={pin} maxLength={8} onChange={(e) => setValue(e.target.value)} /></div>
      {creating && <div><label htmlFor="pin-again" className="font-bold">PIN again</label><input id="pin-again" type="password" inputMode="numeric" autoComplete="off" className="field mt-1" value={again} maxLength={8} onChange={(e) => setAgain(e.target.value)} /></div>}
      {problem && <p role="alert" className="text-danger">{problem}</p>}
      <button type="submit" className="btn btn-primary w-full">{creating ? 'Create PIN' : 'Open'}</button>
      {!creating && (confirmReset
        ? <div className="rounded-xl bg-red-50 p-3"><p>This deletes every learner, lesson and setting saved on this device.</p><div className="mt-2 flex gap-2"><button type="button" className="btn btn-danger" onClick={() => { resetDevice(); window.location.reload(); }}>Delete and reset</button><button type="button" className="btn btn-quiet" onClick={() => setConfirmReset(false)}>Cancel</button></div></div>
        : <button type="button" className="link block text-sm" onClick={() => setConfirmReset(true)}>I forgot the PIN</button>)}
    </form>
  );
}
