'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Connection } from '@/lib/matching';
import { Face, send, type Run } from './shared';

type Found = Connection & { avatar: string; level: string };
type Data = { me: { open: boolean; interests: string[]; goals: string }; found: Found[] };

/** Nebula Global: find students who share my interests and want to collaborate. Off until the student switches it on. */
export function PeerFinder({ run }: { run: Run }) {
  const [data, setData] = useState<Data | null>(null);
  const [interests, setInterests] = useState('');
  const [goals, setGoals] = useState('');
  const [problem, setProblem] = useState('');
  const apply = (d: Data) => { setData(d); setInterests(d.me.interests.join(', ')); setGoals(d.me.goals); };
  const load = useCallback(async () => { const r = await send<Data>({ action: 'peers' }); if (r.data) apply(r.data); else setProblem(r.problem ?? ''); }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads suggestions after mounting.
  useEffect(() => { void load(); }, [load]);
  async function save(open: boolean) {
    setProblem('');
    const r = await send<Data>({ action: 'collab', open, interests: interests.split(',').map((x) => x.trim()).filter(Boolean), goals });
    if (r.data) apply(r.data); else setProblem(r.problem ?? '');
  }
  if (!data) return problem ? <p role="alert" className="notice">{problem}</p> : null;
  return (
    <section aria-labelledby="peers-title" className="campus-card space-y-3" data-testid="peer-finder">
      <h2 id="peers-title" className="font-bold">Find students like me</h2>
      <p className="campus-small">Tell us what you like and what you want to build. Other students who also want to collaborate can find you. Only your username, picture, level and shared interests are shown. You can switch this off at any time.</p>
      <label className="block font-semibold">What I like (separate with commas)<input className="field mt-1 block w-full" maxLength={200} placeholder="robots, chess, poems" value={interests} onChange={(e) => setInterests(e.target.value)} /></label>
      <label className="block font-semibold">What I want to build or learn<input className="field mt-1 block w-full" maxLength={200} placeholder="A robot for the science fair" value={goals} onChange={(e) => setGoals(e.target.value)} /></label>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="h-5 w-5" checked={data.me.open} data-testid="collab-open" onChange={(e) => void save(e.target.checked)} /><span>I am open to collaborating with other students</span></label>
      <button type="button" className="campus-btn" onClick={() => void save(data.me.open)}>Save</button>
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      {data.me.open && (data.found.length ? (
        <ul className="fill-row [--min:16rem]" data-testid="peer-list">
          {data.found.map((f) => (
            <li key={f.username} className="campus-card campus-person">
              <Face avatar={f.avatar} size="big" /><strong className="mt-2 block truncate text-lg">{f.username}</strong>
              <p className="campus-small">{f.level} · match {f.score}</p>
              {f.reasons.map((r) => <p key={r} className="campus-small">{r}</p>)}
              <button type="button" className="campus-btn mt-3 !min-h-11" onClick={() => void run({ action: 'connect', username: f.username }).then(load)}>Connect</button>
            </li>
          ))}
        </ul>
      ) : <p className="campus-small" role="status">No one matches yet. Add more of what you like, or check again later.</p>)}
    </section>
  );
}
