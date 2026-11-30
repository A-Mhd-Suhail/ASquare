'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { useLearner } from '@/lib/client/learner';
import { readSettings, writeSettings } from '@/lib/client/settings';
import { authHeaders } from '@/lib/client/supabase';
import type { Profile } from '@/lib/storage/types';
import { readReports, removeReport } from '@/lib/storage/reports';

interface Notice {
  version: string;
  items: { purpose: string; title: string; provider: string; data: string; terms: string[] }[];
  granted: string[];
  grantedAt: string | null;
  codeRequired: boolean;
  canGrant: boolean;
}

/** What may leave this site for one child, and the parent's yes or no. */
function Permission({ child }: { child: Profile }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [relationship, setRelationship] = useState('parent');
  const [adult, setAdult] = useState(false);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/consent?studentRef=${encodeURIComponent(child.id)}`, { cache: 'no-store', headers: await authHeaders() });
      if (!response.ok) throw new Error(String(response.status));
      setNotice((await response.json()) as Notice);
    } catch {
      setMessage('Permissions could not be loaded. Check the connection and try again.');
    }
  }, [child.id]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load from the server.
  useEffect(() => { void load(); }, [load]);

  async function send(url: string, init: RequestInit, done: string) {
    const response = await fetch(url, { ...init, headers: { 'content-type': 'application/json', ...(await authHeaders()) } }).catch(() => null);
    const body = (await response?.json().catch(() => null)) as { error?: string } | null;
    setMessage(response?.ok ? done : body?.error ?? 'The server cannot be reached.');
    if (response?.ok) { setCode(''); setAdult(false); setChosen([]); }
    await load();
  }

  return (
    <section className="panel space-y-3" data-testid="consent" aria-label={`Permission for ${child.nickname}`}>
      <h3 className="text-lg font-bold">{child.nickname}</h3>
      {!notice ? <p role="status">{message || 'Loading…'}</p> : notice.items.length === 0 ? (
        <p>No outside AI or speech service is switched on, so nothing about {child.nickname} is sent to one.</p>
      ) : (
        <>
          <p>{notice.granted.length
            ? `Permission given${notice.grantedAt ? ` on ${new Date(notice.grantedAt).toLocaleDateString('en-IN')}` : ''} for: ${notice.items.filter((i) => notice.granted.includes(i.purpose)).map((i) => i.title).join(', ')}.`
            : 'No permission given. Nothing is sent to these services.'}</p>
          <form className="space-y-3" onSubmit={(e) => {
            e.preventDefault();
            void send('/api/consent', { method: 'POST', body: JSON.stringify({ studentRef: child.id, purposes: chosen, relationship, adult, version: notice.version, code: code || undefined }) }, 'Permission saved.');
          }}>
            <fieldset className="space-y-2">
              <legend className="font-bold">Choose what may be sent</legend>
              {notice.items.map((item) => (
                <label key={item.purpose} className="flex items-start gap-3 rounded-xl bg-paper p-3">
                  <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[var(--pen)]" checked={chosen.includes(item.purpose)}
                    onChange={(e) => setChosen(e.target.checked ? [...chosen, item.purpose] : chosen.filter((p) => p !== item.purpose))} />
                  <span><strong>{item.title}: {item.provider}</strong><span className="block text-sm">{item.data}</span>
                    {item.terms.map((url) => <a key={url} className="link mr-3 text-sm" href={url} target="_blank" rel="noreferrer">Provider’s terms</a>)}</span>
                </label>
              ))}
            </fieldset>
            <p className="text-sm text-soft">The provider may keep what it receives under its own terms. You can withdraw permission here at any time. You may also complain to the Data Protection Board of India.</p>
            <label className="block">I am the child’s
              <select className="field ml-2 mt-1 w-auto" value={relationship} onChange={(e) => setRelationship(e.target.value)}><option value="parent">parent</option><option value="guardian">legal guardian</option></select>
            </label>
            <label className="flex items-center gap-3"><input type="checkbox" className="h-5 w-5 accent-[var(--pen)]" checked={adult} onChange={(e) => setAdult(e.target.checked)} />I am 18 or older and I agree to what I have ticked above.</label>
            {notice.codeRequired && <label className="block">Family access code<input type="password" autoComplete="off" className="field mt-1 max-w-xs" value={code} onChange={(e) => setCode(e.target.value)} /></label>}
            {!notice.canGrant && <p role="alert" className="text-danger">This site cannot check who is a parent. The person running it must set up an access code or sign-in first.</p>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn btn-primary" disabled={!notice.canGrant || !adult || !chosen.length || (notice.codeRequired && !code)}>Give permission</button>
              {notice.grantedAt && <button type="button" className="btn btn-quiet" onClick={() => void send(`/api/consent?studentRef=${encodeURIComponent(child.id)}`, { method: 'DELETE' }, 'Permission withdrawn. Nothing more will be sent.')}>Withdraw permission</button>}
            </div>
          </form>
          {message && <p role="status">{message}</p>}
        </>
      )}
    </section>
  );
}

const never = () => () => undefined;

export function Consent() {
  const { profiles, refresh } = useLearner();
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const [days, setDays] = useState<number | null>(null);
  const [version, setVersion] = useState(0);
  if (!mounted) return null;
  const reports = readReports();
  const history = days ?? readSettings().historyDays;
  const name = (id: string) => profiles.find((p) => p.id === id)?.nickname ?? 'A learner';
  return (
    <div className="space-y-6" data-version={version}>
      <section className="panel space-y-2">
        <h2 className="text-xl font-bold">Permission to use outside services</h2>
        <p>Built-in lessons work without any permission. An AI teacher or cloud voice is used for a child only after you agree here.</p>
        <p className="text-sm text-soft">This records your statement. It does not check your identity or age, so it is not the “verifiable parental consent” that Indian data protection rules will require from May 2027.</p>
      </section>
      {profiles.length === 0 && <p className="panel">Add a learner first, under Children.</p>}
      {profiles.map((p) => <Permission key={p.id} child={p} />)}

      <section className="panel space-y-3">
        <h2 className="text-xl font-bold">How long lessons are kept</h2>
        <label className="block">Delete saved lessons older than
          <select className="field mt-1 w-auto" value={history} data-testid="history-days" onChange={(e) => {
            const next = Number(e.target.value);
            writeSettings({ ...readSettings(), historyDays: next });
            setDays(next);
            void refresh();
          }}>
            <option value={0}>Keep until I delete them</option>
            <option value={30}>30 days</option>
            <option value={90}>90 days</option>
            <option value={365}>1 year</option>
          </select>
        </label>
        <p className="text-sm text-soft">Applies to lesson history opened on this device. Progress totals stay until the learner is deleted. The server keeps its own log of when outside services were used, without any words or recordings, for at least a year.</p>
      </section>

      <section className="panel space-y-3" data-testid="reports">
        <h2 className="text-xl font-bold">Reported answers</h2>
        {reports.length === 0 ? <p className="text-soft">Nothing has been reported on this device.</p> : (
          <>
            <p>Read these with your child. Tell the person running this site about anything wrong or worrying.</p>
            <ul className="space-y-3">
              {reports.map((r) => (
                <li key={r.id} className="rounded-xl bg-paper p-3">
                  <p className="font-bold">{name(r.profileId)}: {r.title}</p>
                  <p className="text-sm text-soft">{new Date(r.at).toLocaleString('en-IN')}. Asked: {r.question}</p>
                  <p className="mt-1">{r.answer}</p>
                  <button type="button" className="link mt-1 text-sm" onClick={() => { removeReport(r.id); setVersion(version + 1); }}>Remove</button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
