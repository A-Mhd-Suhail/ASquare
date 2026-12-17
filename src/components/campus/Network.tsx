'use client';

import { useState } from 'react';
import type { ClubView } from '@/lib/club';
import { Face, type Run } from './shared';
import { PeerFinder } from './PeerFinder';

export function Network({ view, run, message, open }: { view: ClubView; run: Run; message(username: string): void; open(username: string): void }) {
  const [name, setName] = useState('');
  return (
    <div className="space-y-4">
      <form className="campus-card flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) void run({ action: 'connect', username: name.trim() }).then((ok) => { if (ok) setName(''); }); }}>
        <label className="sr-only" htmlFor="friend">Friend’s username</label>
        <input id="friend" className="field min-w-0 flex-1" placeholder="Friend’s username" value={name} maxLength={20} autoCapitalize="none" spellCheck={false} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="campus-btn">Connect</button>
        <p className="campus-small w-full">Ask a friend for their username. Yours is <strong>{view.me.username}</strong>. You see each other once they accept.</p>
      </form>

      <PeerFinder run={run} />

      {view.requests.length > 0 && (
        <section aria-labelledby="requests" className="campus-card">
          <h2 id="requests" className="font-bold">Wants to connect</h2>
          <ul className="mt-2 space-y-3">
            {view.requests.map((r) => (
              <li key={r.username} className="flex flex-wrap items-center gap-3">
                <Face avatar={r.avatar} /><strong className="min-w-0 flex-1 truncate">{r.username}</strong>
                <button type="button" className="campus-btn !min-h-11" onClick={() => void run({ action: 'connect', username: r.username })}>Accept</button>
                <button type="button" className="campus-btn !min-h-11" data-quiet="true" onClick={() => void run({ action: 'disconnect', username: r.username })}>Ignore</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="connections">
        <h2 id="connections" className="font-bold">Your connections ({view.friends.length})</h2>
        {view.friends.length ? (
          <ul className="fill-row mt-2 [--min:16rem]">
            {view.friends.map((f) => (
              <li key={f.username} className="campus-card campus-person">
                <Face avatar={f.avatar} size="big" />
                <strong className="mt-2 block truncate text-lg">{f.username}</strong>
                <p className="campus-score-chip">Nebula Score <span className="tnum">{f.score}</span></p>
                <p className="campus-small truncate">{f.skills.join(', ') || 'No skills added yet'}</p>
                <div className="mt-3 flex justify-center gap-2">
                  {view.me.canChat && <button type="button" className="campus-btn !min-h-11" onClick={() => message(f.username)}>Message</button>}
                  <button type="button" className="campus-btn !min-h-11" data-quiet="true" onClick={() => open(f.username)}>Profile</button>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="campus-small mt-1">No connections yet.</p>}
      </section>

      {view.sent.length > 0 && (
        <p className="campus-small">Waiting for: {view.sent.map((u) => <button key={u} type="button" className="campus-tiny" onClick={() => void run({ action: 'disconnect', username: u })} aria-label={`Cancel request to ${u}`}>{u} ✕</button>)}</p>
      )}
      {view.blocked.length > 0 && (
        <p className="campus-small">Blocked: {view.blocked.map((u) => <button key={u} type="button" className="campus-tiny" onClick={() => void run({ action: 'unblock', username: u })} aria-label={`Unblock ${u}`}>{u} (unblock)</button>)}</p>
      )}
    </div>
  );
}
