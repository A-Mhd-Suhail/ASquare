'use client';

import { useState } from 'react';
import { AVATARS, USERNAME_RULE } from '@/lib/club';
import { send } from './shared';

/** "username" is the student's Nebula username: with it there is no second name to choose. */
export function Door({ username: mine, suggested, done }: { username?: string; suggested: string; done(): void }) {
  const [join, setJoin] = useState(Boolean(mine));
  const [username, setUsername] = useState(mine ?? '');
  const [password, setPassword] = useState('');
  const [avatar, setAvatar] = useState<string>(AVATARS[0]);
  const [parentOk, setParentOk] = useState(false);
  const [chat, setChat] = useState(true);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!username.trim() || !password) return setProblem(mine ? 'Type your password.' : 'Type a username and a password.');
    if (join && !parentOk) return setProblem('Ask a parent, then tick the box.');
    setBusy(true);
    const opening = { action: 'join', username: username.trim(), password, avatar, parentOk, chat };
    let { problem: failed } = await send(join ? opening : { action: 'login', username: username.trim(), password });
    // Already made: the same password opens it.
    if (mine && failed) failed = (await send({ action: 'login', username: mine, password })).problem ? failed : undefined;
    setBusy(false);
    if (failed) setProblem(failed); else done();
  }

  return (
    <div className="campus campus-door">
      <div className="campus-intro">
        <h1>Nebula Network</h1>
        <p className="campus-lead">Your student portfolio. Show what you build, what you learn and what you earn.</p>
        <ul className="campus-points">
          <li><strong>Connect.</strong> Share posts, like, comment and chat with friends.</li>
          <li><strong>Projects.</strong> Upload your code and ideas.</li>
          <li><strong>Certificates.</strong> Pass a course exam to earn one.</li>
          <li><strong>Nebula Score.</strong> It grows as you study.</li>
        </ul>
        <p className="campus-small">Only friends you both accept can see you. No photos, no adverts. Report or block anyone.</p>
      </div>
      <form onSubmit={submit} className="campus-card space-y-4">
        {mine
          ? <p className="font-bold">Your username is <span className="campus-chip">{mine}</span><span className="campus-small block font-normal">The same one you use for Nebula.</span></p>
          : (
            <>
              <div className="campus-tabs" role="group" aria-label="Log in or join">
                <button type="button" aria-pressed={!join} onClick={() => { setJoin(false); setProblem(''); }}>Log in</button>
                <button type="button" aria-pressed={join} onClick={() => { setJoin(true); setProblem(''); }}>Join</button>
              </div>
              <label className="block font-bold">Username
                <input className="field mt-1 block w-full" value={username} maxLength={20} autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder={join ? `e.g. ${suggested}` : ''} onChange={(e) => setUsername(e.target.value)} />
              </label>
              {join && <p className="campus-small -mt-2">{USERNAME_RULE}</p>}
            </>
          )}
        <label className="block font-bold">{mine ? 'Your Nebula password' : 'Password'}
          <input type="password" className="field mt-1 block w-full" value={password} maxLength={200} autoComplete="current-password" onChange={(e) => setPassword(e.target.value)} />
        </label>
        {join && (
          <>
            <fieldset><legend className="font-bold">Your picture</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {AVATARS.map((a) => <button key={a} type="button" className="campus-pick" aria-pressed={avatar === a} aria-label={`Picture ${a}`} onClick={() => setAvatar(a)}>{a}</button>)}
              </div>
            </fieldset>
            <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--campus)]" checked={parentOk} onChange={(e) => setParentOk(e.target.checked)} /><span>My parent or guardian says I may join Nebula Network.</span></label>
            <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--campus)]" checked={chat} onChange={(e) => setChat(e.target.checked)} /><span>Allow chat with connected friends. A parent can untick this.</span></label>
          </>
        )}
        {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
        <button type="submit" className="campus-btn w-full" disabled={busy}>{mine ? 'Open my Network' : join ? 'Create my profile' : 'Log in'}</button>
      </form>
    </div>
  );
}
