'use client';

import { useState } from 'react';
import { isDemo } from '@/lib/client/demo';
import { formatWhen } from '@/lib/client/useLearningData';
import { offerName, type GuardianView } from '@/lib/talent';
import type { Profile } from '@/lib/storage/types';

function Switch({ on, testId, busy, onText, offText, agree, stop, set }: { on: boolean; testId: string; busy: boolean; name: string; onText: string; offText: string; agree: string; stop: string; set(on: boolean): void }) {
  const [agreed, setAgreed] = useState(false);
  return (
    <div className="space-y-2 border-t border-line pt-3">
      <p data-testid={testId}>{on ? onText : offText}</p>
      {on ? <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => set(false)}>{stop}</button> : (
        <>
          <label className="flex gap-3"><input type="checkbox" className="mt-1 h-5 w-5" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /><span>{agree}</span></label>
          <button type="button" className="btn btn-primary" disabled={busy || !agreed} onClick={() => set(true)}>Switch on</button>
        </>
      )}
    </div>
  );
}

/** Whether recruiters and sponsors may see one child's work, and what they have sent. */
function Child({ username }: { username: string }) {
  const [password, setPassword] = useState('');
  const [view, setView] = useState<GuardianView | null>(null);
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
          <Switch on={view.listed} testId="listed-state" busy={busy} name={username}
            onText={`Approved recruiters can see ${username}’s score, skills, certificates, projects and any posts they choose to share.`} offText={`Recruiters cannot see ${username}.`}
            agree={`I am ${username}’s parent or guardian. Show their work to approved recruiters.`} stop={`Stop showing ${username}`}
            set={(listed) => void ask({ action: 'list', listed, guardian: true, who: 'recruiter' })} />
          <Switch on={view.sponsorable} testId="sponsor-state" busy={busy} name={username}
            onText={`Verified investors can see ${username}’s score, skills, certificates, projects and shared posts, and offer support to you.`} offText={`Investors cannot see ${username}.`}
            agree={`I am ${username}’s parent or guardian. Show their work to verified investors who may offer fees, a device or mentoring.`} stop={`Stop showing ${username} to investors`}
            set={(listed) => void ask({ action: 'list', listed, guardian: true, who: 'sponsor' })} />
          {(view.listed || view.sponsorable) && (view.interests.length ? (
            <ul className="space-y-3">
              {view.interests.map((i) => (
                <li key={i.id} className="rounded-xl bg-paper p-3" data-testid="interest">
                  <p className="font-bold">{offerName(i.kind)} from {i.company}{i.from === 'sponsor' ? ' (investor)' : ''}</p>
                  <p className="break-words">{i.message}</p>
                  <p className="break-words text-sm text-soft">{i.person}, {i.email}, {formatWhen(i.at)}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-soft">No recruiter or investor has written yet.</p>)}
        </>
      )}
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
    </section>
  );
}

export function Recruiters({ child }: { child: Profile }) {
  return (
    <div className="space-y-5">
      <p className="text-soft">Recruiters in the Nebula Talent Hub and investors cannot see your child unless you switch it on here, and they cannot message your child. Their offers come to you. Check who they are before you reply.</p>
      {isDemo(child) ? <p className="panel">The demo student has no Network profile.</p> : <Child username={child.nickname} />}
    </div>
  );
}
