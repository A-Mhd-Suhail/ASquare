/**
 * The short LIVE check: one spoken question and one answer in each of English,
 * Tamil and Telugu. Never more than six requests to Groq, one try each, and
 * nothing further once anything fails. Real requests, charged by Groq.
 *
 * Run: GROQ_LIVE_TEST=1 GROQ_LIVE_VERIFY=1 npx vitest run -c vitest.groq.config.ts
 *
 * Questions are made up and spoken by this computer's voices. The app's approval
 * settings are neither used nor changed: the adapters are called directly.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { GroqProvider } from '@/lib/ai/groq';
import { readConfig, GROQ_URL } from '@/lib/server/config';
import { MemoryLedgerStorage, UsageLedger } from '@/lib/server/ledger';
import { teach } from '@/lib/teaching/engine';
import { TeachRequestSchema, type TeachEvent } from '@/lib/teaching/protocol';
import { ReplyCache } from '@/lib/teaching/replies';
import { transcribe } from '@/lib/voice/server';
import { installRecorder } from './recorder';

if (process.env.GROQ_LIVE_TEST !== '1' || !process.env.GROQ_API_KEY?.trim()) throw new Error('BLOCKED: needs GROQ_LIVE_TEST=1 and a key.');

const MOST = 6;
const key = process.env.GROQ_API_KEY.trim();
const baseURL = process.env.GROQ_BASE_URL?.trim() || GROQ_URL;
const config = readConfig({ ...process.env, NODE_ENV: 'test', AI_PRIMARY_PROVIDER: 'groq' });
const recorder = installRecorder(baseURL, key, MOST);
const watched = globalThis.fetch;

/** One request is released at a time, so a retry inside the app cannot reach Groq. */
let released = 0;
let sent = 0;
let stopped = '';
globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
  if (!String(input instanceof Request ? input.url : input).startsWith(baseURL)) return watched(input, init);
  if (stopped || released < 1 || sent >= MOST) throw new Error('Held back by the verification limit.');
  released--;
  sent++;
  const response = await watched(input, init);
  if (!response.ok) stopped = `Groq answered HTTP ${response.status}`;
  return response;
}) as typeof fetch;

const out = path.resolve('test-results/live-groq');
const notes = [`# Groq verification, ${new Date().toISOString()}`, '', new URL(baseURL).hostname === 'api.groq.com' ? 'Service: api.groq.com (real Groq)' : '**IMITATION: not Groq.**'];
const note = (line: string) => { notes.push(line); console.log(line.replaceAll(key, '[key]')); };
afterAll(() => {
  recorder.restore();
  note(`\nRequests sent: ${sent} of at most ${MOST}. ${stopped ? `Stopped: ${stopped}.` : ''}`);
  for (const c of recorder.calls) note(`- ${c.path} ${c.model} HTTP ${c.status ?? c.error}; ${c.totalMs} ms; input ${c.usage?.prompt_tokens ?? '-'}, output ${c.usage?.completion_tokens ?? '-'}${c.audioSeconds ? `, ${c.audioSeconds} s of sound` : ''}`);
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, 'verify.md'), notes.join('\n').replaceAll(key, '[key]'));
});

const CASES = [
  { language: 'en', grade: 'c5', voice: 'Rishi', question: 'How do plants make their food?', script: /[a-z]/i },
  { language: 'ta', grade: 'c1', voice: 'Vani', question: 'ஒரு சிலந்திக்கு எத்தனை கால்கள் உள்ளன?', script: /[஀-௿]/ },
  { language: 'te', grade: 'c3', voice: 'Geeta', question: 'మనకు వర్షం ఎలా వస్తుంది?', script: /[ఀ-౿]/ },
] as const;

describe('one question and one answer in each language', () => {
  it.for(CASES)('$language, $grade', async ({ language, grade, voice, question, script }, context) => {
    if (stopped) return context.skip();
    try {
      mkdirSync(out, { recursive: true });
      const aiff = path.join(out, `verify-${language}.aiff`);
      const wav = path.join(out, `verify-${language}.wav`);
      execFileSync('say', ['-v', voice, '-o', aiff, question]);
      execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16@16000', '-c', '1', aiff, wav]);
      released = 1;
      const heard = await transcribe({ provider: 'groq', baseURL, apiKey: key, model: config.groq.models.stt }, new Blob([readFileSync(wav)], { type: 'audio/wav' }), language, new AbortController().signal);
      note(`\n## ${language}, class ${grade.slice(1)}\nAsked aloud: ${question}\nHeard (${config.groq.models.stt}): ${heard}`);
      expect(heard).toMatch(script);

      released = 1;
      const provider = new GroqProvider(config.groq.models.chat, { apiKey: key, baseURL, reasoningEffort: config.ai.effort, maxCompletionTokens: config.ai.maxOutputTokens });
      const request = TeachRequestSchema.parse({ grade, language, mode: 'lesson', message: heard, studentRef: `verify-student-${language}`, sessionRef: `verify-session-${language}` });
      const events: TeachEvent[] = [];
      for await (const event of teach(request, { config, provider, ledger: new UsageLedger(new MemoryLedgerStorage(), config.limits, config.pricing), replies: new ReplyCache(), signal: new AbortController().signal, sleep: async () => undefined, authorise: async () => true, clientKey: 'verify' })) events.push(event);
      for (const e of events) {
        if (e.type === 'meta') note(`Title: ${e.title} (source ${e.source})`);
        if (e.type === 'step') note(`- ${e.step.say} [${e.step.actions.map((a) => (a.do === 'show' ? a.visual.kind : a.do)).join(', ') || 'no drawing'}]`);
        if (e.type === 'notice' || e.type === 'error') note(`${e.type}: ${e.message}`);
        if (e.type === 'clarify') note(`Asked back: ${e.question}`);
      }
      const steps = events.flatMap((e) => (e.type === 'step' ? [e.step] : []));
      expect(events.filter((e) => e.type === 'error')).toEqual([]);
      expect(steps.length).toBeGreaterThanOrEqual(2);
      expect(steps.some((s) => s.actions.length > 0)).toBe(true);
      expect(steps.map((s) => s.say).join(' ')).toMatch(script);
    } catch (error) {
      stopped ||= `the ${language} check failed`;
      throw error;
    }
  });
});
