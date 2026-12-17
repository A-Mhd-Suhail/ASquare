'use client';

import { useState } from 'react';
import type { ServerStatus, SpeechSetup } from '@/lib/client/status';
import { asLanguage, LANGUAGES } from '@/lib/languages';
import { VENDORS, type Vendor } from '@/lib/providers/policy';
import { GroqSteps } from './GroqSteps';

function Row({ name, ok, children }: { name: string; ok: boolean; children: React.ReactNode }) {
  return (
    <li className="flex flex-wrap gap-x-4 gap-y-1 py-3">
      <span className="w-48 font-bold">{name}</span>
      <span className={`tag h-fit ${ok ? '!bg-green-100 !text-leaf' : '!bg-marigold-soft !text-ink'}`}>{ok ? 'Ready' : 'Not set up'}</span>
      <span className="min-w-0 flex-1 basis-72 text-soft">{children}</span>
    </li>
  );
}

const when = (iso: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

/** Checks the key and model, and lets an administrator end a pause early. */
function AIControls({ status, refresh }: { status: ServerStatus; refresh: () => Promise<void> }) {
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  if (!status.admin.signedIn) return <p className="text-sm text-soft">Sign in under Usage and limits to check the AI connection.</p>;
  const send = async (action: 'check' | 'resume') => {
    setBusy(true);
    const response = await fetch('/api/admin/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action }) }).catch(() => null);
    const body = (await response?.json().catch(() => null)) as { message?: string; error?: string } | null;
    setResult(body?.message ?? body?.error ?? 'The server cannot be reached.');
    await refresh();
    setBusy(false);
  };
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button type="button" className="btn btn-quiet" disabled={busy || !status.ai.configured} onClick={() => void send('check')}>Check AI connection</button>
      {status.ai.paused && <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => void send('resume')}>Try the AI again now</button>}
      {result && <p role="status" className="w-full" data-testid="ai-check">{result}</p>}
    </div>
  );
}

const vendor = (id: string) => (id in VENDORS ? VENDORS[id as Vendor] : null);

/** What the chosen service's terms say about children, with a link to them. */
function Terms({ id }: { id: string }) {
  const policy = vendor(id);
  if (!policy) return null;
  return <span className="mt-1 block">{policy.children}{policy.terms && <> <a className="link" href={policy.terms} target="_blank" rel="noreferrer">Terms</a></>}</span>;
}

function Reasons({ missing, blocked }: { missing: string[]; blocked: string[] }) {
  return (
    <ul className="mt-1 list-disc pl-5">
      {missing.length > 0 && <li>Missing in <code>.env.local</code>: <code>{missing.join(', ')}</code></li>}
      {blocked.map((reason) => <li key={reason}>{reason}</li>)}
    </ul>
  );
}

function Speech({ setup, off, on }: { setup: SpeechSetup; off: string; on: string }) {
  if (setup.requested === 'none') return <>{off}</>;
  const ready = !setup.missing.length && !setup.blocked.length;
  return (
    <>
      {ready ? `${vendor(setup.requested)?.name ?? setup.requested}. ${on}` : <>{vendor(setup.requested)?.name ?? setup.requested} is chosen but switched off.<Reasons missing={setup.missing} blocked={setup.blocked} /></>}
      <Terms id={setup.requested} />
    </>
  );
}

const LANGUAGE_NAMES = (ids: string[]) => ids.map((id) => LANGUAGES[asLanguage(id)].name).join(', ');

/** The planned provider: what has been reviewed, which model does what, and what is not known. */
function Groq({ status }: { status: ServerStatus }) {
  const { childUseApproved, ttsEnabled, models, sttAccuracyLanguages } = status.groq;
  const rows: [string, string][] = [
    ['Teaching', models.chat], ['Speech to text', models.stt],
    ['Accurate speech to text', sttAccuracyLanguages.length ? `${models.sttAccuracy} for ${LANGUAGE_NAMES(sttAccuracyLanguages)}` : `${models.sttAccuracy} (no language chosen)`],
    ['Text to speech', ttsEnabled ? `${models.tts}, English only, experimental` : 'Voices on the device'],
  ];
  return (
    <section role="note" aria-labelledby="groq-approval" className={`panel ${childUseApproved ? '' : '!border-danger bg-red-50'}`} data-testid="groq-terms">
      <h2 id="groq-approval" className="text-xl font-bold">Groq approval</h2>
      <p className="mt-2 font-bold" data-testid="groq-approval">{childUseApproved ? 'Your review of use by children is recorded. The app cannot check it: make sure it is true.' : 'Not reviewed for children. No request is sent to Groq.'}</p>
      <p className="mt-2">Groq’s Services Agreement (22 June 2026) requires the account holder to be 18 or older and makes you solely responsible for every law that applies to an app children use, including parents’ consent. This app records a parent’s statement; it does not verify who they are.</p>
      <p className="mt-2">Groq processes data in the United States. Switch on Zero Data Retention in the Groq console if requests should not be logged.</p>
      <p className="mt-2">Groq publishes no accuracy figure for Tamil, Hindi or Telugu speech. Test each with real speakers before relying on it.</p>
      <dl className="mt-3 grid gap-x-4 gap-y-1 sm:grid-cols-[14rem_1fr]">
        {rows.map(([task, model]) => <div key={task} className="contents"><dt className="font-bold">{task}</dt><dd className="break-words"><code>{model}</code></dd></div>)}
      </dl>
      <a className="link mt-2 inline-block" href="https://console.groq.com/docs/legal/services-agreement" target="_blank" rel="noreferrer">Read Groq’s agreement</a>
    </section>
  );
}

/** A provider that needs a record of Google’s permission before any child may use it. */
function Gemini({ status }: { status: ServerStatus }) {
  const { childUseApproved, models } = status.gemini;
  const rows: [string, string][] = [
    ['Teaching', models.teaching], ['Speech to text', models.stt], ['Text to speech', models.tts],
    ['Live speech to text', `${models.sttLive} (not used by this app)`],
  ];
  return (
    <section role="note" aria-labelledby="gemini-approval" className={`panel ${childUseApproved ? '' : '!border-danger bg-red-50'}`} data-testid="gemini-terms">
      <h2 id="gemini-approval" className="text-xl font-bold">Google Gemini approval</h2>
      <p className="mt-2 font-bold" data-testid="gemini-approval">{childUseApproved ? 'Recorded as permitted for children. The app cannot check the record: make sure it is true.' : 'Not approved for children. No request is sent to Gemini.'}</p>
      <p className="mt-2">Google’s Gemini API terms (effective 23 March 2026) do not allow using it in a website or app that is directed towards, or likely to be used by, anyone under 18. This app is made for young children, so Gemini stays off until Google’s written permission, or changed terms, are recorded.</p>
      <p className="mt-2">Without billing turned on, Google may also use questions and answers to improve its products, and people may read them.</p>
      <p className="mt-2">Tamil was not in Google’s published language list for speech to text. Test it before offering Tamil voice questions.</p>
      <dl className="mt-3 grid gap-x-4 gap-y-1 sm:grid-cols-[12rem_1fr]">
        {rows.map(([task, model]) => <div key={task} className="contents"><dt className="font-bold">{task}</dt><dd className="break-words"><code>{model}</code></dd></div>)}
      </dl>
      <a className="link mt-2 inline-block" href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">Read Google’s terms</a>
    </section>
  );
}

const STATE_TEXT = { ready: 'Ready', off: 'Off', used_up: 'Used up today', paused: 'Paused' } as const;

/** Each AI provider in the order the app tries it: whether it can answer now, and why not. */
function Chain({ status }: { status: ServerStatus }) {
  const { order, ignored } = status.chain;
  return (
    <section className="panel" data-testid="provider-chain" aria-labelledby="chain-title">
      <h2 id="chain-title" className="text-xl font-bold">AI providers, in order</h2>
      <p className="mt-2">The first one that can answer does. If it hits a minute limit, a used-up day or an outage, the next one answers, and a used-up one is skipped until it resets. A provider is used for a child only with its key, your approval and the parent’s permission for it. Order: <code>AI_FALLBACK_CHAIN</code>.</p>
      <ol className="mt-3 divide-y divide-line">
        {order.map((row) => (
          <li key={row.id} className="flex flex-wrap gap-x-4 gap-y-1 py-3" data-testid={`chain-${row.id}`}>
            <span className="w-48 font-bold">{row.order}. {row.name}</span>
            <span className={`tag h-fit ${row.state === 'ready' ? '!bg-green-100 !text-leaf' : '!bg-marigold-soft !text-ink'}`} data-testid={`chain-state-${row.id}`}>{STATE_TEXT[row.state]}</span>
            <span className="min-w-0 flex-1 basis-72 text-soft">
              Key: {row.keyPresent ? 'present' : 'missing'}. Approvals: {row.approved ? 'done' : 'not done'}.
              {row.consents !== null && <> Parents who agreed: {row.consents}.</>} Calls today: {row.callsToday}.
              {row.model && <> Model <code>{row.model}</code>{row.standbyModel && <>, then <code>{row.standbyModel}</code></>}.</>}
              {row.until && <strong className="block text-danger">{row.state === 'used_up' ? 'Used up' : 'Paused'} until {when(row.until)}.</strong>}
              {row.needs.length > 0 && <ul className="mt-1 list-disc pl-5">{row.needs.map((n) => <li key={n}>{n}</li>)}</ul>}
              <Terms id={row.id} />
            </span>
          </li>
        ))}
      </ol>
      {ignored.length > 0 && <p className="mt-2 text-danger" role="alert">AI_FALLBACK_CHAIN has names that are not providers and were ignored: {ignored.join(', ')}.</p>}
    </section>
  );
}

export function Setup({ status, refresh }: { status: ServerStatus; refresh: () => Promise<void> }) {
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  return (
    <div className="space-y-6">
      {status.access.codeRequired && !status.access.codeAccepted && (
        <form className="panel max-w-md space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          const response = await fetch('/api/access', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) }).catch(() => null);
          setMessage(response?.ok ? '' : ((await response?.json().catch(() => null)) as { error?: string } | null)?.error ?? 'The server cannot be reached.');
          if (response?.ok) { setCode(''); await refresh(); }
        }}>
          <h2 className="text-xl font-bold">Unlock the AI teacher on this device</h2>
          <label htmlFor="access" className="font-bold">Family access code</label>
          <input id="access" type="password" autoComplete="off" className="field" value={code} onChange={(e) => setCode(e.target.value)} />
          {message && <p role="alert" className="text-danger">{message}</p>}
          <button type="submit" className="btn btn-primary" disabled={!code}>Unlock</button>
        </form>
      )}
      {status.access.codeAccepted && <p className="panel">The AI teacher is unlocked on this device. <button type="button" className="link" onClick={async () => { await fetch('/api/access', { method: 'DELETE' }); await refresh(); }}>Lock it again</button></p>}

      {status.ai.requested === 'groq' && !status.mock && <GroqSteps status={status} refresh={refresh} />}
      {[status.ai.requested, status.voice.stt.requested, status.voice.tts.requested].includes('groq') && <Groq status={status} />}
      {([status.ai.requested, status.voice.stt.requested, status.voice.tts.requested].includes('gemini') || status.chain.order.some((r) => r.id === 'gemini' && r.keyPresent)) && <Gemini status={status} />}

      <Chain status={status} />

      <section className="panel" data-testid="system-status">
        <h2 className="text-xl font-bold">System status</h2>
        <ul className="divide-y divide-line">
          <Row name="AI teacher" ok={status.ai.configured && !status.mock}>
            {status.mock ? 'Test mode: answers come from a mock, not a real AI.'
              : status.ai.configured ? `Provider ${status.ai.provider}, model ${status.ai.model}. “Ready” means configured and approved, not yet proven to work.`
              : status.ai.requested === 'none' ? <>Switched off. Built-in lessons work and nothing is sent to an AI service. To answer other questions, choose AI_PRIMARY_PROVIDER in <code>.env.local</code> and approve it. See docs/AI-PROVIDERS.md.</>
              : <>Open questions cannot be answered yet, and nothing is sent to an AI service.<Reasons missing={status.ai.missing} blocked={status.ai.blocked} />Change <code>.env.local</code> and restart. See docs/AI-PROVIDERS.md.</>}
            {!status.mock && <Terms id={status.ai.requested} />}
            {status.ai.paused && <strong className="mt-1 block text-danger">Paused until {when(status.ai.paused.until)}: {status.ai.paused.reason === 'quota' ? 'today’s quota is used up.' : 'too many requests.'}</strong>}
            {status.ai.problem && <strong className="mt-1 block text-danger">{status.ai.problem.message}</strong>}
            <AIControls status={status} refresh={refresh} />
          </Row>
          <Row name="Backup AI (Claude)" ok={status.backup.ready}>
            {!status.backup.enabled ? 'Switched off. No Claude calls are made.' : status.backup.ready ? 'On. Claude is used only if the main AI has an outage, never for quota limits. Claude calls are charged.' : `Switched on but not ready: ${status.backup.missing.join(', ')}.`}
          </Row>
          <Row name="Access protection" ok={status.access.codeRequired || status.cloud.configured || !status.access.closedWithoutSetup}>
            {status.access.closedWithoutSetup ? 'The AI is closed to the public until APP_ACCESS_CODE or cloud sign-in is set up.' : status.access.codeRequired ? 'An access code is required.' : status.cloud.configured ? 'Parents must sign in.' : 'Open on this server. Set APP_ACCESS_CODE before sharing it.'}
          </Row>
          <Row name="Cloud accounts" ok={status.cloud.configured}>{status.cloud.configured ? 'Supabase is configured.' : 'Learning data stays in this browser. Add the Supabase settings to sync across devices.'}</Row>
          <Row name="Server voice recognition" ok={status.voice.serverStt}>
            <Speech setup={status.voice.stt} on="Used where the device cannot listen by itself." off="Off. Voice questions work only if this device can recognise speech by itself, which is set up in the Parent area, under Sound and voice. Set STT_PROVIDER to add a service." />
          </Row>
          <Row name="Server speech" ok={status.voice.serverTts}>
            <Speech setup={status.voice.tts} on={status.voice.ttsLanguages ? `Can be selected in the Parent area, under Sound and voice. Speaks ${LANGUAGE_NAMES(status.voice.ttsLanguages)} only; device voices speak other languages.` : 'Can be selected in the Parent area, under Sound and voice.'} off="Off. Voices installed on this device are used. This is the planned setup." />
          </Row>
          <Row name="Browser maker speech" ok={status.voice.browserCloud}>
            {status.voice.browserCloud ? 'Approved. A browser may send a child’s voice or the teacher’s words to its maker’s service.' : 'Off. Only recognition and voices that stay on the device are used. BROWSER_CLOUD_SPEECH_APPROVED=true changes this.'}
          </Row>
          <Row name="Administrator" ok={status.admin.configured}>{status.admin.configured ? 'Usage and limits are available.' : 'Set ADMIN_PASSCODE to view usage and change limits.'}</Row>
        </ul>
      </section>
    </div>
  );
}
