/** What the app offers: English, Tamil and Telugu, Pre-KG to Class 12, with answers heard in the chosen language. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AIProvider } from '@/lib/ai/types';
import { Director } from '@/lib/classroom/director';
import type { PlaybackHandle } from '@/lib/classroom/ports';
import { asClass, CLASS_IDS, GRADES } from '@/lib/grades';
import { asLanguage, LANGUAGE_IDS } from '@/lib/languages';
import { readConfig } from '@/lib/server/config';
import { MemoryLedgerStorage, UsageLedger } from '@/lib/server/ledger';
import { browserNarrator, speechLanguage } from '@/lib/speech/narrators';
import { teach } from '@/lib/teaching/engine';
import { buildUserPrompt } from '@/lib/teaching/prompt';
import { TeachRequestSchema, type TeachEvent, type TeachRequestInput } from '@/lib/teaching/protocol';
import { ReplyCache } from '@/lib/teaching/replies';

afterEach(() => vi.unstubAllGlobals());

const request = (extra: Partial<TeachRequestInput> = {}) => TeachRequestSchema.parse({ grade: 'c3', mode: 'lesson', message: 'Teach me addition', studentRef: 'student-12345678', sessionRef: 'session-12345678', ...extra });

describe('three languages', () => {
  it('offers English, Tamil and Telugu only', () => {
    expect(LANGUAGE_IDS).toEqual(['en', 'ta', 'te']);
    expect(asLanguage('hi')).toBe('en');
    expect(TeachRequestSchema.safeParse({ ...request(), language: 'hi' }).success).toBe(false);
  });

  it('asks for the reply in the chosen language and no other', () => {
    expect(buildUserPrompt(request({ language: 'ta' }))).toContain('Reply only in Tamil');
    expect(buildUserPrompt(request({ language: 'te' }))).toContain('Reply only in Telugu');
    expect(buildUserPrompt(request())).toContain('Reply only in English');
  });
});

describe('Pre-KG to Class 12', () => {
  it('offers fifteen classes, keeps each as itself, and treats anything else as Class 1', () => {
    expect(CLASS_IDS).toEqual(['prek', 'lkg', 'ukg', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12']);
    expect([asClass('prek'), asClass('ukg'), asClass('c4'), asClass('nonsense')]).toEqual(['prek', 'ukg', 'c4', 'c1']);
    expect(request({ grade: 'lkg' }).grade).toBe('lkg');
  });

  it.each(CLASS_IDS)('tells the teacher the level of %s', (grade) => {
    expect(buildUserPrompt(request({ grade }))).toContain(`Class: ${GRADES[grade].label} (age ${GRADES[grade].typicalAge})`);
  });
});

describe('answering in the chosen language', () => {
  async function run(extra: Partial<TeachRequestInput>, withAI: boolean) {
    const config = readConfig({ NODE_ENV: 'test' });
    let calls = 0;
    const provider: AIProvider = { id: 'mock', model: 'm', async *stream() { calls++; yield { type: 'text', text: '{"say":"வணக்கம்.","actions":[]}\n' }; } };
    const events: TeachEvent[] = [];
    const deps = { config, provider: withAI ? provider : null, ledger: new UsageLedger(new MemoryLedgerStorage(), config.limits, config.pricing), replies: new ReplyCache(), signal: new AbortController().signal, authorise: async () => true, clientKey: 'k' };
    for await (const event of teach(request(extra), deps)) events.push(event);
    return { events, calls };
  }

  it.each(['ta', 'te'] as const)('sends a %s question to the AI teacher rather than an English built-in lesson', async (language) => {
    const { events, calls } = await run({ language }, true);
    expect(calls).toBe(1);
    expect(events[0]).toMatchObject({ source: 'ai' });
  });

  it('keeps English built-in lessons free of any AI request', async () => {
    const { events, calls } = await run({}, true);
    expect(calls).toBe(0);
    expect(events[0]).toMatchObject({ source: 'builtin' });
  });

  it.each([['ta', 'ஆங்கிலத்தில்'], ['te', 'ఇంగ్లీష్‌లో']] as const)('says so when only an English lesson can be shown to a %s learner', async (language, word) => {
    const { events } = await run({ language }, false);
    expect(events[0]).toMatchObject({ type: 'notice', message: expect.stringContaining(word) });
    expect(events.some((e) => e.type === 'step')).toBe(true);
  });
});

describe('device voices', () => {
  it('reads figures with the learner’s voice, and each script with its own', () => {
    expect(speechLanguage('478 + 256 = 734.', 'ta')).toBe('ta-IN');
    expect(speechLanguage('478.', 'te')).toBe('te-IN');
    expect(speechLanguage('Water.', 'ta')).toBe('en-IN');
  });

  it.each([[false], [true]])('never speaks Tamil with another language’s voice (remote voices allowed: %s)', async (allowRemote) => {
    const spoken: unknown[] = [];
    const english = { name: 'Aman', lang: 'en-IN', localService: true } as SpeechSynthesisVoice;
    for (const list of [[english], []]) {
      const speech = { getVoices: () => list, speak: (u: unknown) => spoken.push(u), cancel: () => undefined, addEventListener: (_: string, ready: () => void) => queueMicrotask(ready), removeEventListener: () => undefined };
      class Utterance { constructor(public text: string) {} }
      vi.stubGlobal('window', { speechSynthesis: speech, SpeechSynthesisUtterance: Utterance });
      vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
      const problems: [string, string | undefined][] = [];
      const handle = browserNarrator(1, (reason, language) => problems.push([reason, language]), { language: 'ta', allowRemote }).speak('வணக்கம்.');
      await new Promise((r) => setTimeout(r, 20));
      handle.cancel();
      expect(problems).toEqual([['no-voice', 'ta-IN']]);
    }
    expect(spoken).toHaveLength(0);
  });
});

describe('the teacher’s own words', () => {
  const heard: string[] = [];
  const handle = (): PlaybackHandle => ({ done: Promise.resolve(), pause() {}, resume() {}, cancel() {}, progress: () => 1 });

  it.each([['ta', /[஀-௿]/], ['te', /[ఀ-౿]/]] as const)('returns to the lesson in %s', async (language, script) => {
    heard.length = 0;
    const director = new Director({
      grade: 'c2', studentRef: 'student-aaaaaaa', sessionRef: 'session-aaaaaaa', stepGapMs: 1,
      animator: { play: handle }, narrator: { speak: (text, options) => { options?.onStart?.(); heard.push(text); return { ...handle(), done: new Promise<void>((r) => setTimeout(r, 15)) }; } },
      async *stream(r) { yield { type: 'meta', source: 'ai', title: r.message }; for (const say of ['one', 'two']) yield { type: 'step', step: { say: `${r.message} ${say}`, actions: [] } }; yield { type: 'done', timing: { totalMs: 1 } }; },
    });
    director.setLanguage(language);
    director.startLesson('lesson');
    await new Promise((r) => setTimeout(r, 5));
    director.ask('doubt');
    await new Promise((r) => setTimeout(r, 200));
    const back = heard[heard.indexOf('doubt two') + 1];
    expect(back).toMatch(script);
    director.dispose();
  });
});

describe('language rules in the prompt', () => {
  const base = { message: 'x', grade: 'c3', mode: 'lesson', history: [], studentRef: 's' } as never;
  it('keeps the saved language for mixed or transliterated questions and keeps taught English in English', async () => {
    const { buildUserPrompt } = await import('@/lib/teaching/prompt');
    for (const language of ['en', 'ta', 'te'] as const) {
      const prompt = buildUserPrompt({ ...(base as object), language } as never);
      expect(prompt).toContain('do not switch language because of a few words');
      expect(prompt).toContain('teach that exact English item');
      expect(prompt).toContain('plainly asks for this answer in a named language');
    }
  });
  it('gives Tamil and Telugu the same school words every time, and English none', async () => {
    const { buildUserPrompt } = await import('@/lib/teaching/prompt');
    expect(buildUserPrompt({ ...(base as object), language: 'ta' } as never)).toContain('addition = கூட்டல்');
    expect(buildUserPrompt({ ...(base as object), language: 'te' } as never)).toContain('addition = కూడిక');
    expect(buildUserPrompt({ ...(base as object), language: 'en' } as never)).not.toContain('Use these school words');
  });
});
