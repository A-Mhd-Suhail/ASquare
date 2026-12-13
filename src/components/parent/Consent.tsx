'use client';

import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import { asClass, GRADES } from '@/lib/grades';
import { useLearner } from '@/lib/client/learner';
import { readSettings, writeSettings } from '@/lib/client/settings';
import { authHeaders } from '@/lib/client/supabase';
import type { Profile } from '@/lib/storage/types';
import { readReports, removeReport } from '@/lib/storage/reports';
import { reliableFetch, useNotice } from '@/lib/client/permissions';
import { itemState, overallState } from '@/lib/client/permission-view';
import { ItemBadge, OverallBadge } from './PermissionBadge';

/** What may leave this site for one child, and the parent's yes or no. */
function Permission({ child, back }: { child: Profile; back: boolean }) {
  const router = useRouter();
  const { notice, failed, reason, load } = useNotice(child.id);
  // The ticks the parent is editing. Null means "show exactly what is saved".
  const [edits, setEdits] = useState<string[] | null>(null);
  const [relationship, setRelationship] = useState('parent');
  const [adult, setAdult] = useState(false);
  const [code, setCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState('');

  const draft = edits ?? notice?.granted ?? [];
  const changed = Boolean(notice) && notice!.items.some((i) => notice!.granted.includes(i.purpose) !== draft.includes(i.purpose));

  async function send(url: string, init: RequestInit, success: string) {
    setSaving(true);
    setProblem('');
    setDone('');
    // Giving permission is safe to repeat, so a slow or waking server is retried once before an error is shown.
    const response = await reliableFetch(url, { ...init, headers: { 'content-type': 'application/json', ...(await authHeaders()) } }, 40_000).catch(() => null);
    if (!response?.ok) {
      const body = (await response?.json().catch(() => null)) as { error?: string } | null;
      setProblem(body?.error ?? 'The server cannot be reached. Nothing was changed.');
      setSaving(false);
      return;
    }
    // The ticks come back from what was saved, not from what was clicked.
    if (await load()) { setEdits(null); setCode(''); setAdult(false); setDone(success); }
    else setProblem('Saved, but it could not be read back. Press “Check again”.');
    setSaving(false);
  }

  return (
    <section className="panel space-y-3" data-testid="consent" aria-label={`Permission for ${child.nickname}`} id={`permission-${child.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-bold"><span aria-hidden="true">{child.avatar} </span>{child.nickname}</h3>
        {notice && <OverallBadge state={overallState(notice.items.map((i) => i.purpose), notice)} />}
        {!notice && <ItemBadge state={failed ? 'error' : 'pending'} purpose="all" />}
      </div>
      {!notice ? (failed
        ? <p role="alert" className="text-danger">{reason || 'Permissions could not be loaded (the server was slow or unreachable).'} <button type="button" className="btn btn-quiet ml-2" onClick={() => void load()}>Check again</button></p>
        : <p role="status" className="animate-pulse">Checking the saved permissions…</p>
      ) : notice.items.length === 0 ? (
        <p>No outside AI or speech service is switched on, so nothing about {child.nickname} is sent to one.</p>
      ) : (
        <>
          <p>{notice.granted.length
            ? `Permission given${notice.grantedAt ? ` on ${new Date(notice.grantedAt).toLocaleDateString('en-IN')}` : ''} for: ${notice.items.filter((i) => notice.granted.includes(i.purpose)).map((i) => i.title).join(', ')}.`
            : 'No permission given. Nothing is sent to these services.'}</p>
          {notice.teachers.length > 1 && (
            <label className="block">AI teacher for {child.nickname}
              <select className="field ml-2 mt-1 w-auto" value={notice.teacher ?? ''} disabled={saving} data-testid="teacher-choice"
                onChange={(e) => { setEdits(null); setDone(''); setProblem(''); void load(e.target.value); }}>
                {notice.teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <span className="block text-sm text-soft">Questions, tests and uploaded books go to this one. Choose, tick what may be sent, then press Give permission. Nothing changes until you do.</span>
            </label>
          )}
          {notice.granted.length > 0 && notice.codeRequired && <p role="status" className="rounded-xl bg-marigold-soft p-3">Permission is saved, but the AI is not unlocked on this device yet. Confirm below with the family access code, then press Give permission once.</p>}
          {notice.stale.length > 0 && <p className="rounded-xl bg-marigold-soft p-3">Permission was given before, but the service or what is sent has changed since. Tick it and give permission again.</p>}
          <form className="space-y-3" onSubmit={(e) => {
            e.preventDefault();
            void send('/api/consent', { method: 'POST', body: JSON.stringify({ studentRef: child.id, purposes: draft, relationship, adult, version: notice.version, code: code || undefined, teacher: notice.teacher ?? undefined }) }, 'Permission saved.');
          }}>
            <fieldset className="space-y-2" disabled={saving}>
              <legend className="font-bold">Choose what may be sent</legend>
              <div className="text-right">
                <button type="button" className="btn btn-quiet !min-h-9 text-sm" onClick={() => { setDone(''); setProblem(''); setEdits(draft.length === notice.items.length ? [] : notice.items.map((i) => i.purpose)); }}>{draft.length === notice.items.length ? 'Clear all' : 'Tick all'}</button>
              </div>
              {notice.items.map((item) => (
                <div key={item.purpose} className="rounded-xl bg-paper p-3">
                  <div className="flex items-center gap-3">
                    <label className="flex min-w-0 flex-1 items-center gap-3">
                      <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--pen)]" checked={draft.includes(item.purpose)}
                        onChange={(e) => { setDone(''); setProblem(''); setEdits(e.target.checked ? [...draft, item.purpose] : draft.filter((p) => p !== item.purpose)); }} />
                      <strong className="min-w-0">{item.title}: {item.provider}</strong>
                    </label>
                    <ItemBadge purpose={item.purpose} state={itemState(item.purpose, { saved: notice, draft, saving, failed: Boolean(problem) })} />
                  </div>
                  <details className="ml-8 mt-1 text-sm">
                    <summary className="cursor-pointer text-soft">What is sent</summary>
                    <p className="mt-1">{item.data}</p>
                    {item.terms.map((url) => <a key={url} className="link" href={url} target="_blank" rel="noreferrer">Provider’s terms</a>)}
                  </details>
                </div>
              ))}
            </fieldset>
            <details className="text-sm text-soft">
              <summary className="cursor-pointer">Your rights</summary>
              <p className="mt-1">The provider may keep what it receives under its own terms. You can withdraw permission here at any time. You may also complain to the Data Protection Board of India. The microphone and camera pop-ups from your browser are separate: allowing them there gives no permission here.</p>
            </details>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <label>I am the child’s
                <select className="field ml-2 w-auto" value={relationship} onChange={(e) => setRelationship(e.target.value)}><option value="parent">parent</option><option value="guardian">legal guardian</option></select>
              </label>
              {notice.codeRequired && <label>Family access code<input type="password" autoComplete="off" className="field ml-2 w-40" value={code} onChange={(e) => setCode(e.target.value)} /></label>}
            </div>
            <label className="flex items-center gap-3"><input type="checkbox" className="h-5 w-5 accent-[var(--pen)]" checked={adult} onChange={(e) => setAdult(e.target.checked)} />I am 18 or older and I agree to what I have ticked above.</label>
            {!notice.canGrant && <p role="alert" className="text-danger">This site cannot check who is a parent. The person running it must set up an access code or sign-in first.</p>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn btn-primary" disabled={saving || !changed && notice.granted.length > 0 && !notice.codeRequired || !notice.canGrant || !adult || !draft.length || (notice.codeRequired && !code)}>{saving ? 'Saving…' : 'Give permission'}</button>
              {notice.grantedAt && <button type="button" className="btn btn-quiet" disabled={saving} onClick={() => void send(`/api/consent?studentRef=${encodeURIComponent(child.id)}`, { method: 'DELETE' }, 'Permission withdrawn. Nothing more will be sent.')}>Withdraw permission</button>}
            </div>
          </form>
          {!saving && !problem && !done && notice.canGrant && (!draft.length || !adult || (notice.codeRequired && !code)) && <p className="text-sm text-soft">To continue: {[!draft.length && 'tick at least one item', !adult && 'confirm you are 18 or older', notice.codeRequired && !code && 'enter the family access code'].filter(Boolean).join(', ')}.</p>}
          {problem && <p role="alert" className="font-bold text-danger">Not saved. {problem}</p>}
          {done && <p role="status" className="font-bold">{done}</p>}
          {back && notice.granted.length > 0 && <button type="button" className="btn btn-sun" onClick={() => router.back()}>Go back to the lesson</button>}
        </>
      )}
    </section>
  );
}

const never = () => () => undefined;

export function Consent({ chosen, onChoose, back }: { chosen: string | null; onChoose(id: string): void; back: boolean }) {
  const { profiles, profile, refresh } = useLearner();
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const [days, setDays] = useState<number | null>(null);
  const [version, setVersion] = useState(0);
  if (!mounted) return null;
  // One child at a time: another child's ticks and reports are never on screen with them.
  const child = profiles.find((p) => p.id === chosen) ?? profile;
  const reports = readReports().filter((r) => r.profileId === child?.id);
  const history = days ?? readSettings().historyDays;
  return (
    <div className="space-y-6" data-version={version}>
      <section className="panel space-y-2">
        <h2 className="text-xl font-bold">Permission to use outside services</h2>
        <p>Built-in lessons work without any permission. An AI teacher or cloud voice is used for a child only after you agree here.</p>
        <p className="text-sm text-soft">This records your statement. It does not check your identity or age, so it is not the “verifiable parental consent” that Indian data protection rules will require from May 2027.</p>
      </section>
      {profiles.length === 0 && <p className="panel">Add a learner first, under Children.</p>}
      {profiles.length > 1 && (
        <div role="group" aria-label="Child" className="flex flex-wrap gap-2">
          {profiles.map((p) => <button key={p.id} type="button" aria-pressed={p.id === child?.id} className="btn btn-quiet aria-pressed:!bg-marigold-soft" onClick={() => onChoose(p.id)}><span aria-hidden="true">{p.avatar} </span>{p.nickname}, {GRADES[asClass(p.grade)].label}</button>)}
        </div>
      )}
      {child && <Permission key={child.id} child={child} back={back} />}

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
        {reports.length === 0 ? <p className="text-soft">Nothing has been reported for this child on this device.</p> : (
          <>
            <p>Read these with your child. Tell the person running this site about anything wrong or worrying.</p>
            <ul className="space-y-3">
              {reports.map((r) => (
                <li key={r.id} className="rounded-xl bg-paper p-3">
                  <p className="font-bold">{child?.nickname}: {r.title}</p>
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
