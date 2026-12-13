'use client';

import { useCallback, useEffect, useState } from 'react';
import { SiteHeader } from '@/components/ui/SiteHeader';
import type { AdminOverview } from '@/lib/admin';

type State = { kind: 'loading' } | { kind: 'out' } | { kind: 'off'; message: string } | { kind: 'in'; overview: AdminOverview };

export default function AdminPage() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState('');
  const [code, setCode] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/campus-admin');
      if (response.ok) return setState({ kind: 'in', overview: await response.json() as AdminOverview });
      if (response.status === 401) return setState({ kind: 'out' });
      setState({ kind: 'off', message: (await response.json().catch(() => null))?.error ?? 'The server cannot be reached.' });
    } catch {
      setState({ kind: 'off', message: 'No internet connection.' });
    }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the admin page from the server after mounting.
  useEffect(() => { void load(); }, [load]);

  async function send(body: object) {
    const response = await fetch('/api/campus-admin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    setProblem(response?.ok ? '' : ((await response?.json().catch(() => null))?.error ?? 'That did not work.'));
    if (response?.ok) await load();
  }

  return (
    <>
      <SiteHeader plain title="Admin" />
      <main id="main" className="page max-w-3xl space-y-5">
        <h1 className="text-3xl font-bold">Admin access</h1>
        {state.kind === 'loading' && <p role="status">Loading…</p>}
        {state.kind === 'off' && <p role="alert" className="notice">{state.message}</p>}
        {state.kind === 'out' && (
          <form className="panel max-w-sm space-y-3" onSubmit={(e) => { e.preventDefault(); void send({ action: 'login', password }); }}>
            <label className="block font-bold">Admin password<input type="password" className="field mt-1 block w-full" value={password} autoComplete="current-password" onChange={(e) => setPassword(e.target.value)} /></label>
            <button type="submit" className="btn btn-primary w-full" disabled={!password}>Log in</button>
          </form>
        )}
        {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
        {state.kind === 'in' && (
          <>
            <div className="fill-row [--min:10rem]">
              {([['Members', state.overview.members.length], ['Chats', state.overview.chats], ['Reports', state.overview.reports.length]] as const).map(([label, n]) => <div key={label} className="panel text-center"><p className="font-display text-4xl font-bold tnum">{n}</p><p className="text-soft">{label}</p></div>)}
            </div>
            <section aria-labelledby="reports">
              <h2 id="reports" className="text-xl font-bold">Reported by students</h2>
              {state.overview.reports.length ? (
                <ul className="mt-3 space-y-3">
                  {state.overview.reports.map((r) => (
                    <li key={r.id} className="panel space-y-2" data-testid="admin-report">
                      <p className="text-sm text-soft">{r.kind} by <strong>{r.username}</strong>, reported {r.reports} time{r.reports > 1 ? 's' : ''}{r.hidden ? ', hidden' : ''}</p>
                      <p className="break-words">{r.text}</p>
                      {r.kind === 'post' && <button type="button" className="btn btn-quiet" onClick={() => void send({ action: 'hide', username: r.username, id: r.id, hidden: !r.hidden })}>{r.hidden ? 'Show again' : 'Hide from everyone'}</button>}
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-soft">Nothing has been reported.</p>}
            </section>
            <section aria-labelledby="members">
              <h2 id="members" className="text-xl font-bold">Members</h2>
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {state.overview.members.map((m) => (
                  <li key={m.username} className="flex min-h-14 flex-wrap items-center gap-3 py-2" data-testid="admin-member">
                    <span className="min-w-0 flex-1"><strong>{m.username}</strong><span className="block text-sm text-soft tnum">Score {m.score}, {m.posts} posts{m.suspended ? ', paused' : ''}</span></span>
                    <button type="button" className="btn btn-quiet" onClick={() => void send({ action: 'suspend', username: m.username, suspended: !m.suspended })}>{m.suspended ? 'Let back in' : 'Pause'}</button>
                  </li>
                ))}
              </ul>
            </section>
            <section aria-labelledby="scouts">
              <h2 id="scouts" className="text-xl font-bold">Recruiters</h2>
              <p className="mt-1 text-sm text-soft">Approve only people and companies you have checked yourself. They see the work of students whose parents switched it on.</p>
              {!state.overview.canApprove && <p className="notice mt-2">To approve recruiters, set RECRUITER_APPROVAL_CODE (8 letters or more) on the server.</p>}
              {state.overview.scouts.length > 0 && state.overview.canApprove && <label className="mt-3 block max-w-sm font-bold">Approval code<input type="password" className="field mt-1 block w-full" value={code} autoComplete="off" onChange={(e) => setCode(e.target.value)} /></label>}
              {state.overview.scouts.length ? (
                <ul className="mt-3 divide-y divide-line border-y border-line">
                  {state.overview.scouts.map((s) => (
                    <li key={s.id} className="flex min-h-14 flex-wrap items-center gap-3 py-2" data-testid="admin-scout">
                      <span className="min-w-0 flex-1 break-words"><strong>{s.company}</strong><span className="block text-sm text-soft">{s.person}, {s.email}. {s.approved ? 'Approved' : 'Waiting'}</span></span>
                      <button type="button" className="btn btn-quiet" disabled={!s.approved && !state.overview.canApprove} onClick={() => void send({ action: 'scout', id: s.id, approved: !s.approved, code })}>{s.approved ? 'Remove access' : 'Approve'}</button>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-soft">No recruiter has applied.</p>}
            </section>
            <button type="button" className="btn btn-quiet" onClick={() => void send({ action: 'logout' })}>Log out</button>
          </>
        )}
      </main>
    </>
  );
}
