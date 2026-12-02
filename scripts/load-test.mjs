/**
 * Ten children learning at once, against the production build of this app and a
 * local IMITATION of Groq's API (or Google's, with --provider gemini). Nothing
 * outside this computer is contacted.
 *
 * What it shows: how the app queues, counts, refuses and records under load, and
 * how much time the app itself adds. What it cannot show: the speed, quality,
 * rate limits or cost of the real service. The imitation's delays are made up.
 *
 * Run: npm run load:test  (optionally: -- --minutes 10 --students 10 --provider gemini)
 * With Groq the planned setup is tested: the teacher is heard through device voices.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createFakeGemini } from '../tests/fakes/gemini-fake.mjs';
import { createFakeGroq } from '../tests/fakes/groq-fake.mjs';
import { MEASURED, SCENARIOS } from './cost-model.mjs';

const option = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? Number(process.argv[i + 1]) : fallback;
};
const STUDENTS = option('students', 10);
const MINUTES = option('minutes', 5);
const PORT = option('port', 3208);
const PROVIDER = process.argv.includes('--provider') ? process.argv[process.argv.indexOf('--provider') + 1] : 'groq';
if (!['groq', 'gemini'].includes(PROVIDER)) throw new Error('--provider is groq or gemini.');
const BASE = `http://127.0.0.1:${PORT}`;
const CODE = 'load-test-family-code';
/** Made-up response times of the imitation, in milliseconds. */
const DELAYS = { firstToken: 900, chunk: 60, stt: 1000, tts: 1200 };

const scenario = SCENARIOS.typical;
const every = {
  question: (30 * 60_000) / scenario.aiCalls,
  sentence: 60_000 / (MEASURED.sentencesPerMinute * scenario.speakingShare),
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];

/** A two second 16 kHz recording of a tone, the shape the browser sends. */
function recording() {
  const data = Buffer.alloc(64_000);
  for (let i = 0; i < 32_000; i++) data.writeInt16LE(Math.round(6_000 * Math.sin(i / 7)), i * 2);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVEfmt ', 8); header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22); header.writeUInt32LE(16000, 24); header.writeUInt32LE(32000, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(data.length, 40);
  return new Blob([header, data], { type: 'audio/wav' });
}

async function timed(phase, kind, work) {
  const started = performance.now();
  const entry = { phase, kind, ok: false, code: 'network' };
  try {
    Object.assign(entry, await work(() => performance.now() - started));
  } catch (error) {
    entry.code = error.name;
  }
  entry.ms = performance.now() - started;
  results.push(entry);
  return entry;
}

function student(n) {
  const studentRef = `load-student-${String(n).padStart(3, '0')}`;
  const sessionRef = `load-session-${String(n).padStart(3, '0')}`;
  let cookie = '';
  let count = 0;
  const post = (url, body, json = true) => fetch(`${BASE}${url}`, {
    method: 'POST', headers: { ...(json ? { 'content-type': 'application/json' } : {}), cookie },
    body: json ? JSON.stringify(body) : body, signal: AbortSignal.timeout(60_000),
  });
  const refusal = async (response) => ({ ok: false, code: (await response.json().catch(() => ({}))).code ?? `HTTP ${response.status}` });

  return {
    async join() {
      const access = await post('/api/access', { code: CODE });
      if (!access.ok) throw new Error(`Unlock failed: ${access.status}`);
      cookie = access.headers.get('set-cookie').split(';')[0];
      const consent = await post('/api/consent', { studentRef, purposes: ['teaching', 'speech_to_text', 'text_to_speech'], relationship: 'parent', adult: true, version: '2026-12-01', code: CODE });
      if (!consent.ok) throw new Error(`Permission failed: ${consent.status} ${await consent.text()}`);
    },
    hear: (phase) => timed(phase, 'stt', async () => {
      const form = new FormData();
      form.append('audio', recording(), 'question.wav');
      for (const [k, v] of Object.entries({ studentRef, sessionRef, seconds: '2', language: 'en' })) form.append(k, v);
      const response = await post('/api/stt', form, false);
      if (!response.ok) return refusal(response);
      await response.json();
      return { ok: true, code: 'ok' };
    }),
    ask: (phase) => timed(phase, 'ai', async (elapsed) => {
      // Fixed before waiting: other requests from this child move the counter on.
      const tag = `question ${n}-${++count}`;
      const response = await post('/api/teach', { grade: 'c3', mode: 'lesson', message: `Why do leaves change colour, ${tag}?`, studentRef, sessionRef });
      if (!response.ok) return refusal(response);
      let text = '';
      let firstStepMs;
      const decoder = new TextDecoder();
      for await (const chunk of response.body) {
        text += decoder.decode(chunk, { stream: true });
        if (firstStepMs === undefined && text.includes('"type":"step"')) firstStepMs = elapsed();
      }
      const events = text.trim().split('\n').map((l) => JSON.parse(l));
      const error = events.find((e) => e.type === 'error');
      // The child must only ever see their own answer.
      const mine = text.includes(tag);
      return error ? { ok: false, code: error.code } : { ok: mine, code: mine ? 'ok' : 'someone-elses-answer', firstStepMs };
    }),
    speak: (phase) => timed(phase, 'tts', async () => {
      const response = await post('/api/tts', { text: `Student ${n}, sentence ${++count}. Leaves hold green colour.`, speed: 0.9, language: 'en', studentRef, sessionRef });
      if (!response.ok) return refusal(response);
      await response.arrayBuffer();
      return { ok: true, code: 'ok' };
    }),
  };
}

/** One child's session at the real pace of a typical lesson, started at a staggered moment. */
async function session(child, n, until, serverVoice) {
  const speaking = (async () => {
    if (!serverVoice) return;
    await wait((n / STUDENTS) * every.sentence);
    const pending = [];
    while (Date.now() < until) { pending.push(child.speak('steady')); await wait(every.sentence); }
    await Promise.all(pending);
  })();
  const asking = (async () => {
    // Spread first questions through the run, so a short run still has them.
    await wait((n / STUDENTS) * Math.min(every.question, MINUTES * 60_000 * 0.8));
    while (Date.now() < until) {
      await child.hear('steady');
      await child.ask('steady');
      await wait(every.question);
    }
  })();
  await Promise.all([speaking, asking]);
}

const percentile = (values, share) => (values.length ? Math.round(values[Math.max(0, Math.ceil(values.length * share) - 1)]) : null);
function summarise(phase, kind) {
  const all = results.filter((r) => r.phase === phase && r.kind === kind);
  const good = all.filter((r) => r.ok);
  const times = good.map((r) => r.ms).sort((a, b) => a - b);
  const first = good.flatMap((r) => (r.firstStepMs === undefined ? [] : [r.firstStepMs])).sort((a, b) => a - b);
  const failures = {};
  for (const r of all.filter((x) => !x.ok)) failures[r.code] = (failures[r.code] ?? 0) + 1;
  return {
    requests: all.length, ok: good.length, failures,
    typicalMs: percentile(times, 0.5), slowMs: percentile(times, 0.95), worstMs: percentile(times, 1),
    ...(kind === 'ai' ? { firstStepTypicalMs: percentile(first, 0.5), firstStepSlowMs: percentile(first, 0.95) } : {}),
  };
}

async function main() {
  const fake = (PROVIDER === 'groq' ? createFakeGroq : createFakeGemini)({ delays: DELAYS });
  await new Promise((r) => fake.server.listen(0, '127.0.0.1', r));
  const fakeURL = `http://127.0.0.1:${fake.server.address().port}`;
  const data = await mkdtemp(path.join(os.tmpdir(), 'avt-load-'));

  const provider = PROVIDER === 'groq' ? {
    AI_PRIMARY_PROVIDER: 'groq', STT_PROVIDER: 'groq', TTS_PROVIDER: 'none', GROQ_BASE_URL: `${fakeURL}/openai/v1`, GROQ_API_KEY: 'load-test-not-a-key',
    GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: 'load run against a local imitation, not Groq', GROQ_TTS_ENABLED: 'false',
    PRIVACY_APPROVED_PROVIDERS: 'groq', PAID_APPROVED_PROVIDERS: 'groq',
  } : {
    AI_PRIMARY_PROVIDER: 'gemini', STT_PROVIDER: 'gemini', TTS_PROVIDER: 'gemini', GEMINI_BASE_URL: fakeURL, GEMINI_API_KEY: 'load-test-not-a-key',
    GEMINI_CHILD_APP_APPROVED: 'true', GEMINI_FREE_PLAN: 'false', GEMINI_CHILD_USE_PERMISSION: 'load run against a local imitation, not Google',
    PRIVACY_APPROVED_PROVIDERS: 'gemini', PAID_APPROVED_PROVIDERS: 'gemini',
  };

  // Every service is pointed at the imitation or switched off. These override .env.local.
  const env = {
    ...process.env, NODE_ENV: 'production', AVT_DIST_DIR: process.env.AVT_DIST_DIR || '.next-load', AVT_DATA_DIR: data,
    ...provider,
    AI_BACKUP_ENABLED: 'false', ANTHROPIC_ENABLED: 'false', AZURE_SPEECH_ENABLED: 'false', TEACHING_MODE: '',
    APP_ACCESS_CODE: CODE, ADMIN_PASSCODE: 'load-test-admin', APP_SECRET: 'load-test-secret', NEXT_PUBLIC_SUPABASE_URL: '',
    // The shipped counting limits are kept. The money limits are raised, as pretend money is being spent.
    LIMIT_DAILY_USD: '1000', LIMIT_MONTHLY_USD: '1000',
  };
  const app = spawn(path.resolve('node_modules/.bin/next'), ['start', '-p', String(PORT), '-H', '127.0.0.1'], { env, stdio: ['ignore', 'ignore', 'inherit'] });
  try {
    for (let i = 0; ; i++) {
      if (app.exitCode !== null || i > 120) throw new Error('The app did not start. Build it first: npm run load:test');
      if (await fetch(`${BASE}/api/status`).then((r) => r.ok, () => false)) break;
      await wait(500);
    }
    const status = await (await fetch(`${BASE}/api/status`)).json();
    const serverVoice = status.voice.serverTts;
    if (!status.voice.serverStt || serverVoice !== (PROVIDER === 'gemini') || status.ai.provider !== PROVIDER) throw new Error('The app did not take the test settings.');

    const children = Array.from({ length: STUDENTS }, (_, i) => student(i + 1));
    await Promise.all(children.map((c) => c.join()));

    console.log(`Burst: ${STUDENTS} children record and ask at the same moment, against an imitation of ${PROVIDER}…`);
    await Promise.all(children.map(async (c) => { await c.hear('burst'); await Promise.all([c.ask('burst'), serverVoice ? c.speak('burst') : null]); }));

    console.log(`Steady: ${STUDENTS} children for ${MINUTES} minutes at the pace of a typical lesson…`);
    // A new minute starts the per-child counts afresh.
    await wait(1_000);
    const until = Date.now() + MINUTES * 60_000;
    await Promise.all(children.map((c, i) => session(c, i, until, serverVoice)));

    const login = await fetch(`${BASE}/api/admin/session`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ passcode: 'load-test-admin' }) });
    const usage = await (await fetch(`${BASE}/api/admin/usage`, { headers: { cookie: login.headers.get('set-cookie').split(';')[0] } })).json();

    const report = {
      measured: new Date().toISOString(),
      note: `Simulated: the production build against a local imitation of ${PROVIDER === 'groq' ? 'Groq' : 'Google'}. Delays, tokens and costs from it are not real.`,
      provider: PROVIDER, students: STUDENTS, minutes: MINUTES, imitationDelaysMs: DELAYS,
      pace: { secondsBetweenSentences: +(every.sentence / 1000).toFixed(1), secondsBetweenQuestions: every.question / 1000 },
      burst: { stt: summarise('burst', 'stt'), ai: summarise('burst', 'ai'), tts: summarise('burst', 'tts') },
      steady: { stt: summarise('steady', 'stt'), ai: summarise('steady', 'ai'), tts: summarise('steady', 'tts') },
      recordedByApp: {
        latency: usage.latency, turnedAway: usage.usage.turnedAway ?? {}, aiRequests: usage.usage.aiRequests,
        inputTokens: usage.usage.inputTokens, outputTokens: usage.usage.outputTokens,
        voiceInputTokens: usage.usage.voiceInputTokens, voiceOutputTokens: usage.usage.voiceOutputTokens,
        sttSeconds: usage.usage.sttSeconds, ttsChars: usage.usage.ttsChars,
      },
    };
    await writeFile('docs/load-test.json', `${JSON.stringify(report, null, 2)}\n`);
    console.log(JSON.stringify(report, null, 2));
    if (results.some((r) => r.code === 'someone-elses-answer')) process.exitCode = 1;
  } finally {
    app.kill();
    fake.server.closeAllConnections();
    fake.server.close();
    await rm(data, { recursive: true, force: true });
  }
}

await main();
