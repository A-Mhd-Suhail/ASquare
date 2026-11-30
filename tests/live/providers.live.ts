/**
 * LIVE checks of whichever providers are configured AND approved in .env.local.
 * A role that is not approved is skipped, so nothing is sent without approval.
 * They send made-up questions, never a child's, and are charged by the provider.
 * Run: npm run test:live:providers
 *
 * Listening is tested with speech made on this Mac by its own `say` voices, so
 * it shows the service can be reached and reads clear synthetic speech. It does
 * not show how well it understands real children.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { LANGUAGE_IDS, type LanguageId } from '@/lib/languages';
import { createProvider, readConfig } from '@/lib/server/config';
import { MemoryLedgerStorage, UsageLedger } from '@/lib/server/ledger';
import { teach } from '@/lib/teaching/engine';
import { TeachRequestSchema, type TeachEvent, type TeachRequestInput } from '@/lib/teaching/protocol';
import { ReplyCache } from '@/lib/teaching/replies';
import { synthesise, transcribe } from '@/lib/voice/server';

const config = readConfig({ ...process.env, NODE_ENV: 'test' });
const provider = createProvider(config);
const out = path.resolve('test-results/live-providers');
const notes: string[] = ['# Live provider run', '', 'Read every answer and listen to every clip: these checks cannot judge whether they are correct or natural.', ''];
const ledger = new UsageLedger(new MemoryLedgerStorage(), config.limits, config.pricing);

afterAll(async () => {
  const { usage } = await ledger.report();
  notes.push('## Usage', '', `Teaching: ${usage.aiRequests} questions, ${usage.inputTokens} input and ${usage.outputTokens} output tokens, estimated $${usage.costUsd.toFixed(4)}.`);
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, 'report.md'), notes.join('\n'));
});

describe.skipIf(!provider)(`teaching with ${config.ai.provider ?? 'no approved provider'}`, () => {
  async function ask(message: string, extra: Partial<TeachRequestInput> = {}) {
    const request = TeachRequestSchema.parse({ grade: 'c3', mode: 'lesson', message, studentRef: 'live-test-student', sessionRef: 'live-test-session', ...extra });
    const events: TeachEvent[] = [];
    const started = Date.now();
    for await (const event of teach(request, { config, provider, ledger, replies: new ReplyCache(), signal: new AbortController().signal, authorise: async () => true, clientKey: 'live' })) events.push(event);
    const failure = events.find((e) => e.type === 'error');
    expect(failure, failure ? JSON.stringify(failure) : '').toBeUndefined();
    const steps = events.flatMap((e) => (e.type === 'step' ? [e.step] : []));
    const timing = events.find((e) => e.type === 'done');
    notes.push(`## ${message} (${request.language})`, '', ...steps.map((s) => `- ${s.say} [${s.actions.map((a) => (a.do === 'show' ? a.visual.kind : a.do)).join(', ') || 'no drawing'}]`),
      ...events.flatMap((e) => (e.type === 'notice' ? [`Notice: ${e.message}`] : [])),
      '', `Took ${Date.now() - started} ms; first step ${timing?.type === 'done' ? timing.timing.firstStepMs : '?'} ms.`, '');
    return steps;
  }

  it('teaches a lesson with drawings', async () => {
    const steps = await ask('Why do plants need sunlight?');
    expect(steps.length).toBeGreaterThan(2);
    expect(steps.some((s) => s.actions.length > 0)).toBe(true);
  });

  it('answers a doubt in Tamil', async () => {
    const steps = await ask('But why are leaves green?', {
      mode: 'doubt', language: 'ta', lesson: { title: 'Plants and sunlight', request: 'Why do plants need sunlight?', recentNarration: [], currentNarration: 'The leaf makes food using sunlight.' },
    });
    expect(steps.map((s) => s.say).join('')).toMatch(/[஀-௿]/);
  });
});

const PHRASES: Record<LanguageId, string> = {
  en: 'Why does ice melt?', hi: 'बर्फ क्यों पिघलती है?', ta: 'பனி ஏன் உருகுகிறது?', te: 'మంచు ఎందుకు కరుగుతుంది?', kn: 'ಮಂಜುಗಡ್ಡೆ ಏಕೆ ಕರಗುತ್ತದೆ?',
  ml: 'ഐസ് എന്തുകൊണ്ടാണ് ഉരുകുന്നത്?', mr: 'बर्फ का वितळतो?', bn: 'বরফ কেন গলে?', gu: 'બરફ કેમ પીગળે છે?', pa: 'ਬਰਫ਼ ਕਿਉਂ ਪਿਘਲਦੀ ਹੈ?', or: 'ବରଫ କାହିଁକି ତରଳେ?',
};
/** Voices macOS ships for Indian languages. */
const MAC_VOICES: Partial<Record<LanguageId, string>> = { en: 'Aman', hi: 'Lekha', ta: 'Vani', te: 'Geeta', kn: 'Soumya', bn: 'Piya' };

describe.skipIf(!config.tts)(`speaking with ${config.tts?.provider ?? 'no approved provider'}`, () => {
  it.each(LANGUAGE_IDS)('speaks %s', async (language) => {
    const started = Date.now();
    const speech = await synthesise(config.tts!, PHRASES[language], 0.9, language, new AbortController().signal);
    const bytes = new Uint8Array(await new Response(speech.body as BodyInit).arrayBuffer());
    expect(bytes.length).toBeGreaterThan(1_000);
    mkdirSync(out, { recursive: true });
    const file = path.join(out, `spoken-${language}.${speech.contentType.includes('wav') ? 'wav' : 'mp3'}`);
    writeFileSync(file, bytes);
    notes.push(`- Spoke ${language} in ${Date.now() - started} ms: ${path.basename(file)}, ${bytes.length} bytes`);
  });
});

describe.skipIf(!config.stt || process.platform !== 'darwin')(`listening with ${config.stt?.provider ?? 'no approved provider'}`, () => {
  it.each(Object.entries(MAC_VOICES) as [LanguageId, string][])('hears %s', async (language, voice) => {
    mkdirSync(out, { recursive: true });
    const aiff = path.join(out, `question-${language}.aiff`);
    const wav = path.join(out, `question-${language}.wav`);
    execFileSync('say', ['-v', voice, '-o', aiff, PHRASES[language]]);
    execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16@16000', '-c', '1', aiff, wav]);
    const started = Date.now();
    const heard = await transcribe(config.stt!, new Blob([readFileSync(wav)], { type: 'audio/wav' }), language, new AbortController().signal);
    notes.push(`- Heard ${language} in ${Date.now() - started} ms. Said: "${PHRASES[language]}" Transcribed: "${heard}"`);
    expect(heard.length).toBeGreaterThan(0);
  });
});
