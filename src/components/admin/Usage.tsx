'use client';

import { Bars, COLOURS, Pie, Ring, type Point } from '@/components/parent/Charts';
import { ReportsInbox } from './ReportsInbox';
import { useCallback, useEffect, useState } from 'react';
import type { ServerStatus } from '@/lib/client/status';
import type { Limits, Pricing } from '@/lib/server/config';
import type { Allowance } from '@/lib/ai/types';
import type { zeroBillingStatus } from '@/lib/providers/zero-billing';
import type { DayUsage, Latency, Pause, ProviderDay, ServiceKind, UsageRecord } from '@/lib/server/ledger';

interface Report {
  today: string;
  usage: Omit<DayUsage, 'bySession'>;
  monthCostUsd: number;
  history: (Omit<DayUsage, 'bySession' | 'byStudent' | 'requests'> & { date: string })[];
  recent: UsageRecord[];
  limits: Limits;
  pricing: Pricing;
  provider: ProviderDay & { day: string };
  latency: Record<ServiceKind, Latency | null>;
  pause: Pick<Pause, 'until' | 'reason'> | null;
  zeroBilling?: ReturnType<typeof zeroBillingStatus>;
  allowances?: Record<string, Allowance & { at: string }>;
}

const FIELDS: [keyof Limits, string, string][] = [
  ['dailyUsd', 'Spending per day (US dollars)', '0.01'], ['monthlyUsd', 'Spending per month (US dollars)', '0.01'],
  ['dailyRequests', 'AI questions per day, everyone', '1'], ['perStudentDaily', 'AI questions per child per day', '1'],
  ['perSessionRequests', 'AI questions per lesson', '1'], ['perMinute', 'AI questions per minute', '1'],
  ['dailySttMinutes', 'Server voice recognition minutes per day', '1'], ['dailyTtsChars', 'Server speech characters per day', '1000'],
];

const SERVICES: [ServiceKind, string][] = [['ai', 'AI teacher'], ['stt', 'Speech to text'], ['tts', 'Text to speech']];
const ms = (value?: number) => (value === undefined ? '–' : `${Math.round(value).toLocaleString('en-IN')} ms`);
const usd = (value: number) => `$${value.toFixed(value < 1 ? 4 : 2)}`;

export function Usage({ status, refreshStatus }: { status: ServerStatus; refreshStatus: () => Promise<void> }) {
  const [passcode, setPasscode] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [message, setMessage] = useState('');
  const [draft, setDraft] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const response = await fetch('/api/admin/usage', { cache: 'no-store' }).catch(() => null);
    if (!response?.ok) return setMessage(response?.status === 401 ? '' : 'Usage could not be loaded.');
    const body = (await response.json()) as Report;
    setReport(body);
    setDraft(Object.fromEntries(Object.entries(body.limits).map(([k, v]) => [k, String(v)])));
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the report once signed in.
  useEffect(() => { if (status.admin.signedIn) void load(); }, [status.admin.signedIn, load]);

  if (!status.admin.configured) return <div className="panel"><h2 className="text-xl font-bold">Administrator tools are not set up</h2><p className="mt-2">Add <code>ADMIN_PASSCODE</code> to the server’s environment settings and restart it. Spending limits already apply with their default values.</p></div>;

  if (!report) {
    return (
      <form className="panel max-w-md space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        const response = await fetch('/api/admin/session', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ passcode }) }).catch(() => null);
        if (!response?.ok) return setMessage(((await response?.json().catch(() => null)) as { error?: string } | null)?.error ?? 'The server cannot be reached.');
        setPasscode(''); setMessage(''); await refreshStatus(); await load();
      }}>
        <h2 className="text-xl font-bold">Administrator sign in</h2>
        <label htmlFor="admin-pass" className="font-bold">Administrator passcode</label>
        <input id="admin-pass" type="password" autoComplete="current-password" className="field" value={passcode} onChange={(e) => setPasscode(e.target.value)} />
        {message && <p role="alert" className="text-danger">{message}</p>}
        <button type="submit" className="btn btn-primary" disabled={!passcode}>Sign in</button>
      </form>
    );
  }

  const u = report.usage;
  const stats = [
    ['Spent today', `${usd(u.costUsd)} of ${usd(report.limits.dailyUsd)}`], ['Spent this month', `${usd(report.monthCostUsd)} of ${usd(report.limits.monthlyUsd)}`],
    ['Cost today by service', SERVICES.map(([kind, name]) => `${name} ${usd(u.costs?.[kind] ?? 0)}`).join(', ')],
    ['AI questions today', String(u.aiRequests)], ['Built-in lessons today', String(u.builtinRequests)],
    ['AI tokens today', `${u.inputTokens.toLocaleString('en-IN')} in, ${u.outputTokens.toLocaleString('en-IN')} out`], ['Server voice today', `${(u.sttSeconds / 60).toFixed(1)} min heard, ${u.ttsChars.toLocaleString('en-IN')} characters spoken`],
    ['Learners active today', String(Object.keys(u.byStudent).length)], ['Failed requests today', String(u.errors)],
    ['AI service calls since the daily reset', String(report.provider.calls)],
    ['AI tokens since the daily reset', `${report.provider.inputTokens.toLocaleString('en-IN')} in, ${report.provider.outputTokens.toLocaleString('en-IN')} out`],
    ['Refused by the AI service', `${report.provider.rateLimited} too fast, ${report.provider.quotaExhausted} quota used up`],
    ['Answers reused without a new call', String(report.provider.cacheHits)],
    ['AI paused until', report.pause ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(report.pause.until)) : 'Not paused'],
    ['Speech tokens today', `${(u.voiceInputTokens ?? 0).toLocaleString('en-IN')} in, ${(u.voiceOutputTokens ?? 0).toLocaleString('en-IN')} out`],
    ['Turned away today, all turns taken', SERVICES.map(([kind, name]) => `${name} ${u.turnedAway?.[kind] ?? 0}`).join(', ')],
  ];

  const when = (iso: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
  const short = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const groq = Object.entries(report.allowances ?? {});
  // Always a fortnight, so one busy day is one bar and not the whole chart.
  const days: Point[] = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(Date.parse(`${report.today}T12:00:00Z`) - (13 - i) * 86_400_000).toISOString().slice(0, 10);
    const asked = report.history.find((d) => d.date === date)?.aiRequests ?? 0;
    return { label: short(date), value: asked, tip: `${short(date)}: ${asked} questions` };
  });
  const answered: Point[] = [
    { label: 'AI teacher', value: u.aiRequests, tip: `AI teacher: ${u.aiRequests}`, colour: COLOURS[0] },
    { label: 'Built-in lessons', value: u.builtinRequests, tip: `Built-in lessons: ${u.builtinRequests}`, colour: COLOURS[2] },
    { label: 'Failed', value: u.errors, tip: `Failed: ${u.errors}`, colour: COLOURS[7] },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-quiet" onClick={() => void load()}>Refresh</button>
        <button type="button" className="btn btn-quiet" onClick={async () => { await fetch('/api/admin/session', { method: 'DELETE' }); setReport(null); await refreshStatus(); }}>Sign out</button>
      </div>
      {!report.pricing.known && <p className="rounded-xl bg-marigold-soft p-3">This AI model has no known price, so a high estimate is used. Set PRICE_INPUT_PER_MTOK and PRICE_OUTPUT_PER_MTOK.</p>}
      <section className="space-y-3" aria-labelledby="groq-title" data-testid="groq-allowance">
        <h2 id="groq-title" className="text-xl font-bold">Groq free plan</h2>
        <p className="text-sm text-soft">Groq’s own count for your API key, as sent with its latest answer. It is shared by every student.</p>
        {groq.length === 0 && <p className="panel">Nothing yet. Groq sends its count with each answer: ask the teacher one question, then press Refresh.</p>}
        {groq.map(([model, a]) => (
          <div key={model} className="space-y-2">
            <h3 className="font-bold">{model} <span className="text-sm font-normal text-soft">seen {when(a.at)}</span></h3>
            <div className="ring-grid">
              <Ring label="Requests in Groq’s day" used={Math.max(0, a.requestsPerDay - a.requestsLeft)} limit={a.requestsPerDay} unit="requests" colour={COLOURS[1]} />
              <Ring label="Tokens in that minute" used={Math.max(0, a.tokensPerMinute - a.tokensLeft)} limit={a.tokensPerMinute} unit="tokens" colour={COLOURS[4]} note="Fills up again every minute" />
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-3" aria-labelledby="today-title">
        <h2 id="today-title" className="text-xl font-bold">The app’s limits today</h2>
        <div className="ring-grid">
          <Ring label="AI questions, everyone" used={u.aiRequests} limit={report.limits.dailyRequests} unit="questions" />
          <Ring label="Voice listening" used={Math.round(u.sttSeconds / 6) / 10} limit={report.limits.dailySttMinutes} unit="minutes" colour={COLOURS[2]} />
          <Ring label="Estimated cost today" used={u.costUsd} limit={report.limits.dailyUsd} unit="US dollars" colour={COLOURS[6]} />
          <Ring label="Estimated cost this month" used={report.monthCostUsd} limit={report.limits.monthlyUsd} unit="US dollars" colour={COLOURS[5]} />
        </div>
        <div className="chart-grid">
          <Bars title="AI questions each day" note="Last 14 days" points={days} unit="Questions" empty="No questions yet." />
          <Pie title="Today’s answers" points={answered} unit="Count" empty="Nothing asked yet today." />
        </div>
      </section>

      <div data-testid="usage-stats">
        <details className="panel">
          <summary className="cursor-pointer font-bold">All the numbers</summary>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{stats.map(([k, v]) => <div key={k}><dt className="text-sm text-soft">{k}</dt><dd className="font-display text-lg font-bold">{v}</dd></div>)}</dl>
        </details>
      </div>
      <p className="text-sm text-soft">Service counts restart at midnight Pacific time, early afternoon in India. They are this server’s own; your exact limits and remaining quota are shown by your provider.</p>
      <p className="text-sm text-soft">Costs are estimates from token counts at {usd(report.pricing.inputPerMTok)} input and {usd(report.pricing.outputPerMTok)} output per million tokens. Your provider’s invoice is the authority.</p>
      <p className="text-sm text-soft">Speech is estimated at {usd(report.pricing.sttPerMinute * 60)} per hour heard and {usd(report.pricing.ttsPerMChar)} per million characters spoken.{(report.pricing.sttMinSeconds ?? 0) > 0 && ` Each recording is counted as at least ${report.pricing.sttMinSeconds} seconds.`}</p>

      {report.zeroBilling && (
        <section className="panel space-y-3 overflow-x-auto" data-testid="free-tier">
          <h2 className="text-xl font-bold">Free-tier status</h2>
          <p>{report.zeroBilling.on ? 'Zero-billing mode is on: only services shown to be free can be used, and anything unknown stays off.' : 'Zero-billing mode is off. Services need your spending approvals to run.'}</p>
          <p className="rounded-xl bg-marigold-soft p-3" data-testid="billing-unverified">{report.zeroBilling.billingNote}</p>
          <table className="w-full min-w-[46rem] text-left text-sm">
            <thead><tr className="text-soft"><th className="py-1 font-normal">Service</th><th className="font-normal">Models allowed</th><th className="font-normal">Status</th><th className="font-normal">Known allowance (from the provider’s page)</th><th className="font-normal">Resets</th></tr></thead>
            <tbody>{report.zeroBilling.services.map((s) => <tr key={s.service} className="border-t border-line align-top"><td className="py-1">{s.service}</td><td>{s.models}</td><td>{s.status}</td><td>{s.quota} <a className="link" href={s.source} target="_blank" rel="noreferrer">Source, read {s.verified}</a></td><td>{s.resets}</td></tr>)}</tbody>
          </table>
          {report.zeroBilling.blockedNow.length > 0 && <details><summary>Why some things are off</summary><ul className="mt-2 list-disc pl-5 text-sm">{report.zeroBilling.blockedNow.map((b) => <li key={b}>{b}</li>)}</ul></details>}
          <h3 className="font-bold">Services the app runs on</h3>
          <ul className="space-y-2 text-sm">{report.zeroBilling.platform.map((p) => <li key={p.name}><strong>{p.name}</strong> for {p.usedFor}. {p.limits} {p.overage} <a className="link" href={p.source} target="_blank" rel="noreferrer">Source, read {p.verified}</a></li>)}</ul>
          <p className="text-sm text-soft">Remaining quota is not shown because these providers do not report it to this app; the usage numbers above are this server’s own count. Your provider’s dashboard is the authority.</p>
        </section>
      )}

      <form className="panel space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        const body = Object.fromEntries(FIELDS.map(([k]) => [k, Number(draft[k])]));
        const response = await fetch('/api/admin/limits', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
        setMessage(response?.ok ? 'Limits saved.' : ((await response?.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Limits could not be saved.');
        if (response?.ok) await load();
      }}>
        <h2 className="text-xl font-bold">Limits</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {FIELDS.map(([key, label, step]) => <label key={key} className="block">{label}<input type="number" min="0" step={step} className="field mt-1" value={draft[key] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))} /></label>)}
        </div>
        <button type="submit" className="btn btn-primary">Save limits</button>
        {message && <p role="status">{message}</p>}
      </form>

      <section className="panel overflow-x-auto" data-testid="latency">
        <h2 className="text-xl font-bold">How long services take</h2>
        <table className="mt-2 w-full min-w-[34rem] text-left text-sm">
          <thead><tr className="text-soft"><th className="py-1 font-normal">Service</th><th className="font-normal">First reply, typical</th><th className="font-normal">Complete, typical</th><th className="font-normal">Complete, slowest 5%</th><th className="font-normal">Calls measured</th></tr></thead>
          <tbody>{SERVICES.map(([kind, name]) => { const t = report.latency[kind]; return <tr key={kind} className="border-t border-line"><td className="py-1">{name}</td><td>{ms(t?.firstTypical)}</td><td>{ms(t?.typical)}</td><td>{ms(t?.slow)}</td><td>{t?.count ?? 0}</td></tr>; })}</tbody>
        </table>
        <p className="mt-2 text-sm text-soft">Measured by this server, from successful calls. How soon drawings and sound start on a child’s device is shown in the Parent area, under Sound and voice.</p>
      </section>

      <section className="panel overflow-x-auto">
        <h2 className="text-xl font-bold">Last 14 days</h2>
        <table className="mt-2 w-full min-w-[46rem] text-left text-sm">
          <thead><tr className="text-soft"><th className="py-1 font-normal">Date</th><th className="font-normal">AI</th><th className="font-normal">Built-in</th><th className="font-normal">Tokens in</th><th className="font-normal">Tokens out</th><th className="font-normal">Failed</th><th className="font-normal">AI cost</th><th className="font-normal">Listening cost</th><th className="font-normal">Speaking cost</th><th className="font-normal">Cost</th></tr></thead>
          <tbody>{report.history.map((d) => <tr key={d.date} className="border-t border-line"><td className="py-1">{d.date}</td><td>{d.aiRequests}</td><td>{d.builtinRequests}</td><td>{d.inputTokens}</td><td>{d.outputTokens}</td><td>{d.errors}</td><td>{usd(d.costs?.ai ?? 0)}</td><td>{usd(d.costs?.stt ?? 0)}</td><td>{usd(d.costs?.tts ?? 0)}</td><td>{usd(d.costUsd)}</td></tr>)}</tbody>
        </table>
      </section>

      <ReportsInbox />
    </div>
  );
}
