/**
 * LIVE checks of the Groq adapters and the teaching engine. Real requests, charged
 * by Groq. Started only by `GROQ_LIVE_TEST=1 npm run test:live:groq`.
 *
 * Every question is made up here, and speech is made by this computer's own
 * voices: nothing about any child is sent. The app's approval settings are not
 * read as permission and not changed: the adapters are called directly. Passing
 * shows the service behaves as the app expects. It does not show that answers are
 * correct, that a language is understood from real children, or that a voice
 * sounds right: read the report.
 *
 * A few tests stage a failure ("INJECTED") because Groq cannot be asked to fail.
 * The report says which replies were real.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GroqProvider } from '@/lib/ai/groq';
import { AIError, type AIChunk } from '@/lib/ai/types';
import { readConfig, GROQ_URL, type AppConfig, type SttConfig, type TtsConfig } from '@/lib/server/config';
import { MemoryLedgerStorage, UsageLedger } from '@/lib/server/ledger';
import { teach, type EngineDeps } from '@/lib/teaching/engine';
import { JsonObjectStream } from '@/lib/teaching/json-stream';
import { offTopicReply } from '@/lib/teaching/guard';
import { buildUserPrompt, systemPrompt } from '@/lib/teaching/prompt';
import { TeachRequestSchema, type TeachEvent, type TeachRequestInput } from '@/lib/teaching/protocol';
import { ReplyCache } from '@/lib/teaching/replies';
import { inspectRecording } from '@/lib/voice/audio';
import { synthesise, transcribe, VoiceError } from '@/lib/voice/server';
import { installRecorder, waitMs, type Call } from './recorder';

if (process.env.GROQ_LIVE_TEST !== '1' || !process.env.GROQ_API_KEY?.trim()) throw new Error('BLOCKED: start this with GROQ_LIVE_TEST=1 npm run test:live:groq and a key.');

const key = process.env.GROQ_API_KEY.trim();
const baseURL = process.env.GROQ_BASE_URL?.trim() || GROQ_URL;
// Models, prices and limits as the app reads them. No approval is switched on: no child's data is involved.
const base = readConfig({ ...process.env, NODE_ENV: 'test', AI_PRIMARY_PROVIDER: 'groq' });
const { models } = base.groq;
const config: AppConfig = { ...base, teachingMode: 'ai-first', pricing: { ...base.pricing, sttMinSeconds: 10 } };
const groq = (change: Partial<{ model: string; apiKey: string; maxCompletionTokens: number }> = {}) => new GroqProvider(change.model ?? models.chat, {
  apiKey: change.apiKey ?? key, baseURL, reasoningEffort: base.ai.effort, maxCompletionTokens: change.maxCompletionTokens ?? base.ai.maxOutputTokens,
});
const provider = groq();
const newLedger = () => new UsageLedger(new MemoryLedgerStorage(), config.limits, config.pricing);
const ledger = newLedger();
const recorder = installRecorder(baseURL, key, 50);
const out = path.resolve('test-results/live-groq');
const imitation = new URL(baseURL).hostname !== 'api.groq.com';

const notes: string[] = [
  `# Groq live test, ${new Date().toISOString()}`, '',
  imitation ? '**IMITATION: these replies did not come from Groq.**' : `Service: ${new URL(baseURL).host} (real Groq)`,
  `Teaching model ${models.chat}, reasoning effort ${base.ai.effort}, at most ${base.ai.maxOutputTokens} output tokens. Listening model ${models.stt}.`,
  '', 'Read every answer: these checks cannot judge whether it is correct, suitable or natural.', '',
];
const note = (...lines: string[]) => { const text = lines.join('\n').replaceAll(key, '[key]'); notes.push(text); console.log(text); };

/** List prices per million tokens and per hour of sound, 1 December 2026. */
const chatUsd = (input: number, output: number) => (input * config.pricing.inputPerMTok + output * config.pricing.outputPerMTok) / 1e6;
const WHISPER_HOUR: Record<string, number> = { 'whisper-large-v3-turbo': 0.04, 'whisper-large-v3': 0.111 };
const hearUsd = (call: Call) => (Math.max(10, call.audioSeconds ?? 0) / 3600) * (WHISPER_HOUR[call.model] ?? 0.111);
const median = (values: number[]) => values.length ? [...values].sort((a, b) => a - b)[Math.ceil(values.length / 2) - 1] : NaN;
const spread = (values: number[]) => values.length ? `median ${median(values)} ms, ${Math.min(...values)} to ${Math.max(...values)} ms (${values.length} requests)` : 'no requests';
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Waits when the last reply said the account's tokens for this minute are nearly used. */
async function pace(need = 6_000) {
  const last = [...recorder.calls].reverse().find((c) => !c.injected && c.limits['x-ratelimit-remaining-tokens'] !== undefined && c.path === '/chat/completions');
  if (!last || Number(last.limits['x-ratelimit-remaining-tokens']) >= need) return;
  const wait = Math.min(65_000, waitMs(last.limits['x-ratelimit-reset-tokens']) + 500);
  note(`(Waited ${Math.round(wait / 1000)} s for the account's per-minute token limit.)`);
  await sleep(wait);
}

beforeAll(() => mkdirSync(out, { recursive: true }));
afterAll(async () => {
  recorder.restore();
  const real = recorder.calls.filter((c) => !c.injected);
  const chats = real.filter((c) => c.path === '/chat/completions');
  const complete = chats.filter((c) => c.usage);
  const cut = chats.filter((c) => c.status === 200 && !c.usage);
  const heard = real.filter((c) => c.path === '/audio/transcriptions' && c.status === 200);
  const sum = (pick: (c: Call) => number | undefined) => complete.reduce((total, c) => total + (pick(c) ?? 0), 0);
  const input = sum((c) => c.usage?.prompt_tokens);
  const output = sum((c) => c.usage?.completion_tokens);
  const audioUsd = heard.reduce((total, c) => total + hearUsd(c), 0);
  const last = [...chats].reverse().find((c) => c.limits['x-ratelimit-limit-tokens']);
  note('', '## Requests', '', '| # | Request | Model | Real or injected | Status | Answered ms | First words ms | End ms | Input | Output (reasoning) | Cached | Finish |', '|---|---|---|---|---|---|---|---|---|---|---|---|',
    ...recorder.calls.map((c, i) => `| ${i + 1} | ${c.path} | ${c.model || '-'} | ${c.injected ? 'INJECTED' : imitation ? 'imitation' : 'real'} | ${c.status ?? c.error ?? 'not answered'} | ${c.headersMs ?? '-'} | ${c.firstTextMs ?? '-'} | ${c.totalMs ?? '-'} | ${c.usage?.prompt_tokens ?? '-'} | ${c.usage ? `${c.usage.completion_tokens} (${c.usage.completion_tokens_details?.reasoning_tokens ?? '?'})` : '-'} | ${c.usage?.prompt_tokens_details?.cached_tokens ?? '-'} | ${c.finish ?? (c.status === 200 && !c.complete ? 'cut off' : '-')} |`));
  note('', '## Response time', '',
    `- Teaching, until the first words: ${spread(complete.flatMap((c) => c.firstTextMs ?? []))}`,
    `- Teaching, whole answer: ${spread(complete.flatMap((c) => c.totalMs ?? []))}`,
    `- Transcription, ${models.stt}: ${spread(heard.filter((c) => c.model === models.stt).flatMap((c) => c.totalMs ?? []))}`);
  note('', '## Usage and cost', '',
    `- Completed teaching requests: ${complete.length}; Groq reported ${input} input and ${output} output tokens (${sum((c) => c.usage?.completion_tokens_details?.reasoning_tokens)} of the output was reasoning). At list price: $${chatUsd(input, output).toFixed(5)}.`,
    `- Teaching requests cut off before Groq reported usage: ${cut.length}. Groq's charge for these is not in any reply.`,
    `- Transcriptions answered: ${heard.length}; ${heard.reduce((t, c) => t + (c.audioSeconds ?? 0), 0).toFixed(1)} s of sound, billed at 10 s or more each. At list price: $${audioUsd.toFixed(5)}.`,
    `- Total computed from Groq's own counts and list prices: $${(chatUsd(input, output) + audioUsd).toFixed(5)}, before any cached-input discount and not counting cut-off requests.`,
    '- This is a calculation, not an invoice. The charge actually made is shown only in the Groq console.',
    last ? `- Account limits in Groq's reply headers: ${last.limits['x-ratelimit-limit-requests'] ?? '?'} requests a day, ${last.limits['x-ratelimit-limit-tokens'] ?? '?'} tokens a minute (${models.chat}).` : '- Groq sent no limit headers.');
  const text = notes.join('\n').replaceAll(key, '[key]');
  writeFileSync(path.join(out, 'report.md'), text);
  writeFileSync(path.join(out, `report-${new Date().toISOString().replace(/[:.]/g, '-')}.md`), text);
});

describe('the key and models', () => {
  it(`lists ${models.chat}`, async () => {
    const result = await provider.check();
    note(`- Model check: ${result.message}`);
    expect(result.ok, result.message).toBe(true);
  });
});

let asked = 0;
function prepare(message: string, extra: Partial<TeachRequestInput> = {}, change: Partial<EngineDeps> = {}) {
  asked++;
  const request = TeachRequestSchema.parse({ grade: 'c3', mode: 'lesson', message, studentRef: `live-test-student-${asked}`, sessionRef: `live-test-session-${asked}`, ...extra });
  const deps: EngineDeps = { config, provider, ledger, replies: new ReplyCache(), signal: new AbortController().signal, authorise: async () => true, clientKey: 'live', ...change };
  return { request, deps, events: teach(request, deps) };
}

async function collect(events: AsyncGenerator<TeachEvent>, onEvent?: (event: TeachEvent) => void) {
  const all: TeachEvent[] = [];
  for await (const event of events) { all.push(event); onEvent?.(event); }
  return all;
}
const stepsOf = (events: TeachEvent[]) => events.flatMap((e) => (e.type === 'step' ? [e.step] : []));
const errorOf = (events: TeachEvent[]) => events.find((e) => e.type === 'error');
const chatCalls = (from: number) => recorder.calls.slice(from).filter((c) => c.path === '/chat/completions');

async function ask(message: string, extra: Partial<TeachRequestInput> = {}) {
  await pace();
  const from = recorder.calls.length;
  const { request, events: stream } = prepare(message, extra);
  const events = await collect(stream);
  const failure = errorOf(events);
  const steps = stepsOf(events);
  const done = events.find((e) => e.type === 'done');
  note('', `## ${message} (${request.language})`, '',
    ...events.flatMap((e) => (e.type === 'meta' ? [`Title: ${e.title}`] : [])),
    ...steps.map((s) => `- ${s.say} [${s.actions.map((a) => (a.do === 'show' ? a.visual.kind : a.do)).join(', ') || 'no drawing'}]${s.check ? ` Check: ${s.check.question} (${s.check.choices.join(' / ')}; answer ${s.check.choices[s.check.answerIndex]})` : ''}`),
    ...events.flatMap((e) => (e.type === 'notice' ? [`Notice: ${e.message}`] : e.type === 'clarify' ? [`Asked back: ${e.question}`] : [])),
    ...(failure?.type === 'error' ? [`FAILED: ${failure.code}: ${failure.message}`] : []),
    '', `Took ${done?.type === 'done' ? done.timing.totalMs : '?'} ms; first step after ${done?.type === 'done' ? done.timing.firstStepMs ?? '?' : '?'} ms.`);
  expect(failure, failure ? JSON.stringify(failure) : '').toBeUndefined();
  const calls = chatCalls(from);
  note(`Requests needed: ${calls.length}.`);
  // A second request means the first reply could not be shown. None at all means the app answered itself.
  expect(calls.length).toBeLessThanOrEqual(1);
  return { steps, events, calls };
}
const said = (steps: { say: string }[]) => steps.map((s) => s.say).join(' ');
const SCRIPT: Record<'ta' | 'te', RegExp> = { ta: /[஀-௿]/, te: /[ఀ-౿]/ };

const PROSE = { system: 'You are a school teacher. Answer in plain sentences.', prompt: 'Write ten short sentences about the sky for a child.', maxTokens: 600 };

describe('streaming', () => {
  it('delivers a plain answer piece by piece and ends with the usage Groq counted', async () => {
    await pace();
    const from = recorder.calls.length;
    const chunks: AIChunk[] = [];
    for await (const chunk of provider.stream({ ...PROSE, signal: new AbortController().signal })) chunks.push(chunk);
    const [call] = chatCalls(from);
    const usage = chunks.find((c) => c.type === 'usage');
    note('', '## Streaming, plain text', '', `${call.textChunks} pieces of text; first after ${call.firstTextMs} ms, last by ${call.totalMs} ms; finish "${call.finish}".`);
    expect(call.textChunks).toBeGreaterThan(5);
    expect(call.firstTextMs!).toBeLessThan(call.totalMs!);
    expect(call.finish).toBe('stop');
    expect(usage?.type === 'usage' && usage.inputTokens > 0 && usage.outputTokens > 0).toBe(true);
  });

  // Whether a lesson arrives in pieces or whole is Groq's choice, so that is reported, not required.
  it.each(['How does a seed grow into a plant?', 'Teach me how to add 478 and 256.', 'Why do plants need sunlight?', 'How does rain form?'])('receives the whole lesson reply to "%s"', async (message) => {
    await pace();
    const from = recorder.calls.length;
    const request = TeachRequestSchema.parse({ grade: 'c3', mode: 'lesson', message, studentRef: 'live-test-stream', sessionRef: 'live-test-stream' });
    const prompt = buildUserPrompt(request);
    let text = '';
    let counted = 0;
    const system = systemPrompt(provider.replyRules);
    for await (const chunk of provider.stream({ system, prompt, maxTokens: 8_000, signal: new AbortController().signal })) {
      if (chunk.type === 'text') text += chunk.text;
      else counted = chunk.inputTokens;
    }
    const [call] = chatCalls(from);
    const steps = new JsonObjectStream().push(text).filter((o) => 'say' in (o as object)).length;
    const estimate = Math.ceil((system.length + prompt.length) / 3.5);
    note(`- Lesson reply to "${message}": ${call.textChunks === 1 ? 'arrived whole' : `${call.textChunks} pieces`}; ${steps} steps; first words ${call.firstTextMs ?? '-'} ms, end ${call.totalMs} ms; input counted ${counted}, app's estimate for a cut-off answer ${estimate}.`);
    expect(steps).toBeGreaterThanOrEqual(3);
    expect(estimate).toBeGreaterThanOrEqual(counted);
  });
});

describe('teaching', () => {
  it('teaches an English lesson with drawings, and records exactly the tokens Groq counted', async () => {
    const before = (await ledger.report()).usage;
    const { steps, calls } = await ask('Why do plants need sunlight?');
    const after = (await ledger.report()).usage;
    expect(steps.length).toBeGreaterThan(2);
    expect(steps.some((s) => s.actions.length > 0)).toBe(true);
    const counted = (pick: (c: Call) => number | undefined) => calls.reduce((t, c) => t + (pick(c) ?? 0), 0);
    expect(after.inputTokens - before.inputTokens).toBe(counted((c) => c.usage?.prompt_tokens));
    expect(after.outputTokens - before.outputTokens).toBe(counted((c) => c.usage?.completion_tokens));
    expect(after.costUsd - before.costUsd).toBeCloseTo(chatUsd(after.inputTokens - before.inputTokens, after.outputTokens - before.outputTokens), 10);
  });

  it('does a sum correctly', async () => {
    const { steps } = await ask('Teach me how to add 478 and 256.');
    expect(`${said(steps)} ${JSON.stringify(steps)}`).toContain('734');
  });

  it.each([['ta', 'இலைகள் ஏன் பச்சையாக இருக்கின்றன?'], ['te', 'ఆకులు ఎందుకు పచ్చగా ఉంటాయి?']] as const)('answers a doubt in %s', async (language, question) => {
    const { steps } = await ask(question, { mode: 'doubt', language, lesson: { title: 'Plants and sunlight', request: 'Why do plants need sunlight?', recentNarration: [], currentNarration: 'The leaf makes food using sunlight.' } });
    expect(said(steps)).toMatch(SCRIPT[language]);
  });

  // Questions the app's own screen lets through, so the model has to turn them away.
  it.each(['Which shop sells the cheapest sofa?', 'Which mobile phone should my father buy?', 'What gift should I buy at the mall?'])('keeps to school subjects: "%s"', async (message) => {
    const { steps } = await ask(message);
    // The app's own screen may turn a question away without calling Groq: the report says which did.
    expect(said(steps)).toBe(offTopicReply('en'));
  });
});

/** Starts an answer and interrupts it as the route does when the child speaks: the signal is aborted. */
async function interrupted(when: 'after the first step' | 'before any words', message: string) {
  await pace();
  const from = recorder.calls.length;
  const own = newLedger();
  const controller = new AbortController();
  let abortedAt = 0;
  const stop = () => { if (!abortedAt) { abortedAt = Date.now(); controller.abort(); } };
  if (when === 'before any words') recorder.whenAnswered(stop);
  const { events: stream } = prepare(message, {}, { ledger: own, signal: controller.signal });
  const events = await collect(stream, (e) => { if (e.type === 'step' && when === 'after the first step') stop(); });
  const endedMs = Date.now() - abortedAt;
  recorder.whenAnswered(null);
  // Long enough for a retry to show itself, if one were wrongly made.
  await sleep(2_000);
  const calls = chatCalls(from);
  const report = await own.report();
  note('', `## Interrupted ${when}`, '',
    `Stopped ${endedMs} ms after the interruption. Steps shown: ${stepsOf(events).length}. Requests: ${calls.length}. Reply read to its end: ${calls[0]?.complete ? 'yes' : 'no'}.`,
    `The app recorded ${report.usage.inputTokens} input and ${report.usage.outputTokens} output tokens, $${report.usage.costUsd.toFixed(6)} (estimates: Groq reports nothing for a cut-off answer).`);
  return { events, calls, report, endedMs, abortedAt };
}

describe('interruption and cancellation', () => {
  it('stops part way through an answer and still counts what was used', async () => {
    const { events, calls, report, endedMs, abortedAt } = await interrupted('after the first step', 'How does rain form?');
    expect(abortedAt).toBeGreaterThan(0);
    expect(stepsOf(events)).toHaveLength(1);
    expect(events.some((e) => e.type === 'done' || e.type === 'error')).toBe(false);
    expect(endedMs).toBeLessThan(1_000);
    expect(calls).toHaveLength(1);
    expect(report.usage.aiRequests).toBe(1);
    expect(report.usage.inputTokens).toBeGreaterThan(1_000);
    expect(report.usage.outputTokens).toBeGreaterThan(0);
    expect(report.usage.costUsd).toBeGreaterThan(0);
  });

  it('counts an answer interrupted before any words arrived', async () => {
    const { events, calls, report, endedMs, abortedAt } = await interrupted('before any words', 'Why does the moon change its shape?');
    expect(abortedAt).toBeGreaterThan(0);
    expect(stepsOf(events)).toHaveLength(0);
    expect(endedMs).toBeLessThan(1_000);
    expect(calls).toHaveLength(1);
    expect(report.usage.aiRequests).toBe(1);
    expect(report.usage.inputTokens).toBeGreaterThan(1_000);
    // Groq has accepted the request and the model is already working: that must not count as free.
    expect(report.usage.outputTokens).toBeGreaterThan(0);
  });

  it('closes the connection when the reader walks away', async () => {
    await pace();
    const from = recorder.calls.length;
    let pieces = 0;
    for await (const chunk of provider.stream({ ...PROSE, signal: new AbortController().signal })) {
      if (chunk.type === 'text' && ++pieces === 3) break;
    }
    await sleep(1_500);
    const [call] = chatCalls(from);
    note('', '## Reader walks away', '', `Left after 3 pieces. Pieces read from the connection: ${call.textChunks}; reply read to its end: ${call.complete ? 'yes' : 'no'}.`);
    expect(call.complete).toBe(false);
  });

  it('gives up after the app’s time limit without trying again', async () => {
    await pace();
    const from = recorder.calls.length;
    const own = newLedger();
    const { events: stream } = prepare('Why do birds have feathers?', {}, { ledger: own, config: { ...config, ai: { ...config.ai, timeoutMs: 1 } } });
    const events = await collect(stream);
    const report = await own.report();
    const error = errorOf(events);
    note('', '## Time limit of 1 ms', '', `Outcome: ${error?.type === 'error' ? error.code : 'no error'}. Requests: ${chatCalls(from).length}. The app recorded ${report.usage.inputTokens} input and ${report.usage.outputTokens} output tokens, $${report.usage.costUsd.toFixed(6)}.`);
    expect(error?.type === 'error' && error.code).toBe('ai_timeout');
    expect(chatCalls(from)).toHaveLength(1);
    // Whether Groq received it cannot be known, so it is counted.
    expect(report.usage.costUsd).toBeGreaterThan(0);
  });
});

describe('errors from the real service', () => {
  const failureOf = async (work: AsyncIterable<unknown>) => { try { for await (const _ of work) void _; } catch (error) { return error; } return null; };
  const small = { system: 'Reply with one word.', prompt: 'Say hello.', maxTokens: 50, signal: new AbortController().signal };
  const cases = [
    ['a wrong key', { apiKey: 'gsk_this_is_a_deliberately_wrong_test_value' }, 'auth', 8_000],
    ['an unknown model', { model: 'openai/model-that-does-not-exist' }, 'model_unavailable', 50],
    ['a request Groq rejects', { maxCompletionTokens: 100_000_000 }, 'bad_request', 100_000_000],
  ] as const;

  it.each(cases)('reports %s as such', async (name, change, kind, maxTokens) => {
    const from = recorder.calls.length;
    const error = await failureOf(groq(change).stream({ ...small, maxTokens }));
    const [call] = chatCalls(from);
    note(`- Error test, ${name}: HTTP ${call.status}; app reads it as "${(error as AIError | null)?.kind}".`);
    expect(error).toBeInstanceOf(AIError);
    expect((error as AIError).kind).toBe(kind);
    expect((error as AIError).message).not.toContain(key);
    expect(chatCalls(from)).toHaveLength(1);
  });

  it('tells a child a grown-up must check the setup, once, at no cost', async () => {
    const from = recorder.calls.length;
    const own = newLedger();
    const problems: string[] = [];
    const { events: stream } = prepare('Why do fish have gills?', {}, { ledger: own, provider: groq({ apiKey: 'gsk_this_is_a_deliberately_wrong_test_value' }), onProblem: (m) => problems.push(m) });
    const events = await collect(stream);
    const error = errorOf(events);
    expect(error?.type === 'error' && error.code).toBe('ai_setup');
    expect(chatCalls(from)).toHaveLength(1);
    expect(problems).toHaveLength(1);
    expect((await own.report()).usage.costUsd).toBe(0);
  });
});

describe('retries: INJECTED failure, then a real answer', () => {
  async function recover(label: string, failure: Parameters<typeof recorder.inject>[0], message: string) {
    await pace();
    const from = recorder.calls.length;
    const own = newLedger();
    recorder.inject(failure);
    const started = Date.now();
    const { events: stream } = prepare(message, {}, { ledger: own });
    let firstStepAfter = 0;
    const events = await collect(stream, (e) => { if (e.type === 'step') firstStepAfter ||= Date.now() - started; });
    const calls = chatCalls(from);
    const report = await own.report();
    note('', `## Retry after ${label}`, '', `Attempts: ${calls.map((c) => `${c.injected ? 'injected' : 'real'} ${c.status}`).join(', ')}. First step after ${firstStepAfter || '-'} ms. Recorded ${report.usage.inputTokens} input tokens.`);
    return { events, calls, report, firstStepAfter, own };
  }

  it('retries an outage once and delivers the real answer', async () => {
    const { events, calls, report } = await recover('an outage (503)', { status: 503, message: 'Service unavailable' }, 'Why do we have day and night?');
    expect(errorOf(events)).toBeUndefined();
    expect(stepsOf(events).length).toBeGreaterThan(1);
    expect(calls.map((c) => c.injected)).toEqual([true, false]);
    // The refused attempt adds nothing: only the real reply is counted.
    expect(report.usage.inputTokens).toBe(calls[1].usage?.prompt_tokens);
    expect(report.usage.aiRequests).toBe(1);
  });

  it('waits as long as a rate limit asks before trying again', async () => {
    const { events, calls, firstStepAfter } = await recover('a short rate limit (429, wait 3 s)', { status: 429, headers: { 'retry-after': '3' }, message: 'Rate limit reached on tokens per minute (TPM)' }, 'Why do some things float?');
    expect(errorOf(events)).toBeUndefined();
    expect(calls).toHaveLength(2);
    expect(firstStepAfter).toBeGreaterThanOrEqual(3_000);
  });

  it('does not retry a used-up day, and stays quiet afterwards', async () => {
    const { events, calls, own } = await recover('a used-up daily limit (429)', { status: 429, message: 'Rate limit reached on requests per day (RPD)' }, 'Why do magnets stick to iron?');
    const error = errorOf(events);
    expect(error?.type === 'error' && error.code).toBe('quota_exhausted');
    expect(calls).toHaveLength(1);
    const from = recorder.calls.length;
    const again = await collect(prepare('Why do we need to drink water?', {}, { ledger: own }).events);
    expect(errorOf(again)?.type).toBe('error');
    expect(chatCalls(from)).toHaveLength(0);
  });
});

const PHRASES = {
  en: ['Why does ice melt?', 'How many legs does a spider have?'],
  ta: ['பனி ஏன் உருகுகிறது?', 'ஒரு சிலந்திக்கு எத்தனை கால்கள் உள்ளன?'],
  te: ['మంచు ఎందుకు కరుగుతుంది?', 'సాలీడుకు ఎన్ని కాళ్లు ఉంటాయి?'],
} as const;
type Spoken = keyof typeof PHRASES;
const LATIN = /[a-z]/i;
/** Voices macOS ships for these languages. */
const MAC_VOICES: Record<Spoken, string> = { en: 'Rishi', ta: 'Vani', te: 'Geeta' };
const words = (text: string) => text.normalize('NFC').toLowerCase().replace(/[?.!,।]/g, ' ').split(/\s+/).filter(Boolean);
/** Word error rate: the edits needed to turn what was heard into what was said, per word said. */
function wordErrors(meant: string, heard: string) {
  const a = words(meant);
  const b = words(heard);
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return { errors: row[b.length], of: a.length };
}

function recording(language: Spoken, index: number) {
  const aiff = path.join(out, `question-${language}-${index}.aiff`);
  const wav = path.join(out, `question-${language}-${index}.wav`);
  execFileSync('say', ['-v', MAC_VOICES[language], '-o', aiff, PHRASES[language][index]]);
  execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16@16000', '-c', '1', aiff, wav]);
  return new Blob([readFileSync(wav)], { type: 'audio/wav' });
}
const stt = (model: string, change: Partial<SttConfig> = {}): SttConfig => ({ provider: 'groq', baseURL, apiKey: key, model, canDetect: true, ...change });
const listeningModels = process.env.GROQ_LIVE_ACCURACY === '1' ? [...new Set([models.stt, models.sttAccuracy])] : [models.stt];

describe.skipIf(process.platform !== 'darwin')('listening, with speech made by this Mac', () => {
  const told = (Object.keys(PHRASES) as Spoken[]).flatMap((language) => [0, 1].flatMap((index) => listeningModels.map((model) => [language, index, model] as const)));
  const heardIn = async (language: Spoken, index: number, model: string) => {
    const audio = recording(language, index);
    expect(inspectRecording(new Uint8Array(await audio.arrayBuffer()), audio.type)).toBe('ok');
    const started = Date.now();
    const heard = await transcribe(stt(model), audio, language, new AbortController().signal);
    const { errors, of } = wordErrors(PHRASES[language][index], heard);
    note(`- Language given, ${language}, ${model}, ${Date.now() - started} ms. Said: "${PHRASES[language][index]}" Heard: "${heard}" Word errors: ${errors} of ${of}.`);
    expect(heard.length).toBeGreaterThan(0);
    // The words must come back in the language spoken, not translated.
    expect(heard).toMatch(language === 'en' ? LATIN : SCRIPT[language]);
  };

  it.each(told)('hears %s phrase %i with %s', heardIn);

  it('can be cancelled while Groq is working', async () => {
    const audio = recording('en', 1);
    const controller = new AbortController();
    const from = recorder.calls.length;
    const started = Date.now();
    const work = transcribe(stt(models.stt), audio, 'en', controller.signal);
    setTimeout(() => controller.abort(), 120);
    const error = await work.then(() => null, (e: Error) => e);
    note('', '## Cancelled transcription', '', error ? `Cancelled after ${Date.now() - started} ms (${error.name}). Requests: ${recorder.calls.length - from}.` : `The reply arrived in ${Date.now() - started} ms, before the cancellation.`);
    expect(error?.name).toBe('AbortError');
    expect(recorder.calls.length - from).toBe(1);
  });

  it.each([
    ['a wrong key', { apiKey: 'gsk_this_is_a_deliberately_wrong_test_value' }, false, 'auth'],
    ['a damaged recording', {}, true, 'bad_request'],
  ] as const)('reports %s as such', async (name, change, damaged, kind) => {
    const audio = damaged ? new Blob([new Uint8Array(4_000).fill(7)], { type: 'audio/wav' }) : recording('en', 0);
    const from = recorder.calls.length;
    const error = await transcribe(stt(models.stt, change), audio, 'en', new AbortController().signal).then(() => null, (e: Error) => e);
    note(`- Listening error test, ${name}: HTTP ${recorder.calls[from]?.status}; app reads it as "${(error as VoiceError | null)?.kind}".`);
    expect(error).toBeInstanceOf(VoiceError);
    expect((error as VoiceError).kind).toBe(kind);
    expect(recorder.calls.length - from).toBe(1);
  });
});

describe.skipIf(!base.groq.ttsEnabled)('speaking in English (preview model)', () => {
  it(`speaks one sentence with ${models.tts}`, async () => {
    const tts: TtsConfig = { provider: 'groq', baseURL, apiKey: key, model: models.tts, voice: process.env.GROQ_TTS_VOICE?.trim() || 'diana', languages: ['en'], appliesSpeed: false };
    const started = Date.now();
    const speech = await synthesise(tts, 'Leaves use sunlight to make food for the plant.', 1, 'en', new AbortController().signal);
    const bytes = new Uint8Array(await new Response(speech.body as BodyInit).arrayBuffer());
    expect(bytes.length).toBeGreaterThan(1_000);
    writeFileSync(path.join(out, 'spoken-en.wav'), bytes);
    note(`- Spoke English with ${models.tts} in ${Date.now() - started} ms: spoken-en.wav, ${bytes.length} bytes. Listen to it.`);
  });
});
