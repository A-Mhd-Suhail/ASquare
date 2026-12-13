'use client';

import Link from 'next/link';
import { useState } from 'react';
import { hasPin } from '@/lib/client/pin';
import { useLearner } from '@/lib/client/learner';
import { checkStudentPin, hasStudentPin, sameStudent } from '@/lib/client/student-pin';

/**
 * For a parent who opens the area while the student is logged out. Only a typed username is looked
 * for. Before a first PIN is made, the student's password shows that this is their family.
 */
export function FindStudent({ onFound }: { onFound(id: string): void }) {
  const { store, profiles } = useLearner();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const found = sameStudent(profiles, username);
    if (!store || !found) return setProblem('No student on this device has that username.');
    setProblem('');
    try {
      if (!hasPin(found.id) && await hasStudentPin(store, found.id)) {
        if (!asking) return setAsking(true);
        const result = await checkStudentPin(store, found.id, password);
        if (!result.ok) return setProblem(result.reason === 'locked' ? 'Too many wrong tries. Wait a few minutes.' : 'That password is not right.');
      }
      onFound(found.id);
    } catch (error) {
      console.error(error);
      setProblem('This could not be checked. Please try again.');
    }
  }

  return (
    <form onSubmit={submit} className="panel mx-auto max-w-md space-y-4 p-6 sm:p-8">
      <h1 className="text-2xl font-bold">Parent area</h1>
      <p className="text-soft">Type your child’s username. You will see that child only.</p>
      <label className="block font-bold">Child’s username<input className="field mt-1 block w-full" value={username} maxLength={24} autoCapitalize="none" spellCheck={false} autoComplete="off" onChange={(e) => { setUsername(e.target.value); setAsking(false); }} /></label>
      {asking && <label className="block font-bold">Child’s password<input type="password" className="field mt-1 block w-full" value={password} autoComplete="off" onChange={(e) => setPassword(e.target.value)} /></label>}
      {problem && <p role="alert" className="text-danger">{problem}</p>}
      <button type="submit" className="btn btn-primary w-full" disabled={!username.trim()}>Continue</button>
      <p className="text-sm text-soft">New here? <Link href="/onboarding" className="link">Create account</Link></p>
    </form>
  );
}
