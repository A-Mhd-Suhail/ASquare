'use client';

import { useState } from 'react';
import { useLearner } from '@/lib/client/learner';
import { authHeaders } from '@/lib/client/supabase';
import { RECORD_KINDS, type Profile } from '@/lib/storage/types';
import { supabaseBrowser } from '@/lib/client/supabase';
import { LocalStore } from '@/lib/storage/local';
import { readReports } from '@/lib/storage/reports';

/** The saved words of each of a student's books. A book that cannot be read stops the download. */
async function booksOf(studentRef: string) {
  const headers = await authHeaders();
  const get = async (query: string) => {
    const response = await fetch(`/api/materials?studentRef=${encodeURIComponent(studentRef)}${query}`, { cache: 'no-store', headers });
    if (!response.ok) throw new Error(`Books could not be read (${response.status}).`);
    return response.json() as Promise<{ materials: { id: string }[]; material: unknown }>;
  };
  return Promise.all((await get('')).materials.map(async (m) => (await get(`&id=${encodeURIComponent(m.id)}`)).material));
}

export function Account({ child }: { child: Profile }) {
  const { email, store, refresh, remove } = useLearner();
  const supabase = supabaseBrowser();
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function authenticate(kind: 'in' | 'up') {
    if (!supabase) return;
    setBusy(true);
    const credentials = { email: address.trim(), password };
    const { data, error } = kind === 'in' ? await supabase.auth.signInWithPassword(credentials) : await supabase.auth.signUp(credentials);
    setBusy(false);
    setPassword('');
    setMessage(error ? error.message : !data.session ? 'Check your email to confirm the account, then sign in.' : '');
  }

  /** Copies this child, as saved in this browser, into the signed-in account. */
  async function upload() {
    if (!store || store.kind !== 'cloud') return;
    setBusy(true);
    try {
      const device = new LocalStore(window.localStorage);
      let count = 0;
      for (const p of (await device.listProfiles()).filter((x) => x.id === child.id)) {
        await store.saveProfile(p);
        for (const summary of await device.listSessions(p.id)) {
          const record = await device.getSession(p.id, summary.id);
          if (record) await store.saveSession(record);
        }
        for (const entry of await device.getProgress(p.id)) {
          if (!(await store.getProgress(p.id)).some((e) => e.key === entry.key)) await store.recordProgress(p.id, entry);
        }
        for (const kind of RECORD_KINDS) {
          for (const record of await device.listRecords(p.id, kind)) await store.saveRecord(p.id, kind, record);
        }
        count++;
      }
      await refresh();
      setMessage(count ? `Copied ${child.nickname} to your account.` : `${child.nickname} is not saved on this device.`);
    } catch (error) {
      console.error(error);
      setMessage('Copying failed. Nothing on this device was removed.');
    }
    setBusy(false);
  }

  /** Learners go first, so their permissions and books are cleared; then the account itself. */
  async function deleteAccount() {
    if (!supabase || !store) return;
    setBusy(true);
    try {
      for (const p of await store.listProfiles()) await remove(p.id);
      const response = await fetch('/api/account', { method: 'DELETE', headers: await authHeaders() });
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(body?.error ?? 'The account could not be deleted.');
      await supabase.auth.signOut({ scope: 'local' });
      setConfirming(false);
      setMessage('Your account and its learning data were deleted.');
    } catch (error) {
      console.error(error);
      setMessage(error instanceof Error ? error.message : 'The account could not be deleted.');
    }
    setBusy(false);
  }

  async function exportData() {
    if (!store) return;
    try { await download(); setMessage(''); }
    catch (error) { console.error(error); setMessage('The download failed, so no file was made. Please try again.'); }
  }

  async function download() {
    if (!store) return;
    const learners = await Promise.all((await store.listProfiles()).filter((p) => p.id === child.id).map(async (p) => ({
      profile: p,
      progress: await store.getProgress(p.id),
      lessons: await Promise.all((await store.listSessions(p.id)).map((s) => store.getSession(p.id, s.id))),
      tests: await store.listRecords(p.id, 'test'),
      writtenWork: await store.listRecords(p.id, 'work'),
      books: await booksOf(p.id),
    })));
    const url = URL.createObjectURL(new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), learners, reportedAnswers: readReports().filter((r) => r.profileId === child.id) }, null, 2)], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'ai-visual-teacher-data.json' });
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <section className="panel space-y-3">
        <h2 className="text-xl font-bold">Cloud account</h2>
        {!supabase ? <p>Cloud accounts are not set up on this site. Everything is stored in this browser only.</p>
          : email ? (
            <>
              <p>Signed in as <strong>{email}</strong>. Learning data is saved to your account.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => void upload()}>Copy {child.nickname} to my account</button>
                <button type="button" className="btn btn-quiet" onClick={() => void supabase.auth.signOut()}>Sign out</button>
              </div>
              {confirming ? (
                <div role="alert" className="space-y-2">
                  <p>Delete your account with every learner, lesson, test result and book? This cannot be undone.</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void deleteAccount()}>Yes, delete my account</button>
                    <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
                  </div>
                </div>
              ) : <button type="button" className="link" onClick={() => setConfirming(true)}>Delete my account</button>}
            </>
          ) : (
            <form className="max-w-md space-y-3" onSubmit={(e) => { e.preventDefault(); void authenticate('in'); }}>
              <p className="text-soft">For parents and guardians.</p>
              <label className="block">Email<input type="email" autoComplete="email" required className="field mt-1" value={address} onChange={(e) => setAddress(e.target.value)} /></label>
              <label className="block">Password<input type="password" autoComplete="current-password" required minLength={8} className="field mt-1" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
              <div className="flex gap-2">
                <button type="submit" className="btn btn-primary" disabled={busy}>Sign in</button>
                <button type="button" className="btn btn-quiet" disabled={busy || !address || password.length < 8} onClick={() => void authenticate('up')}>Create account</button>
              </div>
            </form>
          )}
        {message && <p role="status">{message}</p>}
      </section>
      <section className="panel space-y-3">
        <h2 className="text-xl font-bold">Your data</h2>
        <p>This is {child.nickname}’s data only. To delete it, use the buttons under {child.nickname} above.</p>
        <button type="button" className="btn btn-quiet" onClick={() => void exportData()}>Download all learning data</button>
      </section>
    </div>
  );
}
