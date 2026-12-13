'use client';

import { useState } from 'react';
import { isDemo } from '@/lib/client/demo';
import { formatWhen } from '@/lib/client/useLearningData';
import { useLearner } from '@/lib/client/learner';
import { INTERESTS, type GuardianView } from '@/lib/talent';

/** Whether recruiters may see one child's work, and what they have sent. */
function Child({ username }: { username: string }) {
  const [password, setPassword] = useState('');
  const [view, setView] = useState<GuardianView | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  async function ask(body: object) {
    setBusy(true);
    const response = await fetch('/api/club', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password, ...body }) }).catch(() => null);
    const answer = await response?.json().catch(() => null);
    setBusy(false);
    setProblem(response?.ok ? '' : answer?.error ?? 'That did not work. Check the internet connection.');
    if (response?.ok) setView(answer as GuardianView);
  }

  return (
    <section className="panel space-y-3" aria-label={`Recruiters and ${username}`}>
      <h3 className="text-xl font-bold">{username}</h3>
      {!view ? (
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void ask({ action: 'guardian' }); }}>
          <label className="block font-bold">{username}’s password<input type="password" className="field mt-1 block" value={password} autoComplete="off" onChange={(e) => setPassword(e.target.value)} /></label>
          <button type="submit" className="btn btn-primary" disabled={busy || !password}>Open</button>
        </form>
      ) : (
        <>
          <p data-testid="listed-state">{view.listed ? `Approved recruiters can see ${username}’s score, skills, certificates and projects.` : `Recruiters cannot see ${username}.`}</p>
          {view.listed ? <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => void ask({ action: 'list', listed: false, guardian: true })}>Stop showing {username}</button> : (
            <>
              <label className="flex gap-3"><input type="checkbox" className="mt-1 h-5 w-5" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                <span>I am {username}’s parent or guardian. Show their work to approved recruiters.</span></label>
              <button type="button" className="btn btn-primary" disabled={busy || !agreed} onClick={() => void ask({ action: 'list', listed: true, guardian: true })}>Switch on</button>
            </>
          )}
          {view.listed && (view.interests.length ? (
            <ul className="space-y-3">
              {view.interests.map((i) => (
                <li key={i.id} className="rounded-xl bg-paper p-3" data-testid="interest">
                  <p className="font-bold">{INTERESTS[i.kind]} from {i.company}</p>
                  <p className="break-words">{i.message}</p>
                  <p className="break-words text-sm text-soft">{i.person}, {i.email}, {formatWhen(i.at)}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-soft">No recruiter has written yet.</p>)}
        </>
      )}
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
    </section>
  );
}

export function Recruiters() {
  const { profiles } = useLearner();
  const children = profiles.filter((p) => !isDemo(p));
  return (
    <div className="space-y-5">
      <p className="text-soft">Recruiters in the Nebula Talent Hub cannot see your child unless you switch it on here, and they cannot message your child. Their offers come to you. Check who they are before you reply.</p>
      {children.length ? children.map((p) => <Child key={p.id} username={p.nickname} />) : <p className="panel">No student is set up on this device yet.</p>}
    </div>
  );
}
