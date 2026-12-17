import { describe, expect, it } from 'vitest';
import type { AIProvider, AIRequest } from '@/lib/ai/types';
import { readConfig } from '@/lib/server/config';
import { MemoryLedgerStorage, UsageLedger } from '@/lib/server/ledger';
import { teach, type EngineDeps } from '@/lib/teaching/engine';
import { buildUserPrompt, SYSTEM_PROMPT } from '@/lib/teaching/prompt';
import { TeachRequestSchema, type TeachEvent, type TeachRequestInput } from '@/lib/teaching/protocol';
import { ReplyCache } from '@/lib/teaching/replies';
import { asStyle, isSilent, shapeStep, styleLine } from '@/lib/teaching/style';
import { StepSchema } from '@/lib/scene/schema';
import { Director } from '@/lib/classroom/director';

const request = (message: string, extra: Partial<TeachRequestInput> = {}) => TeachRequestSchema.parse({ grade: 'c3', mode: 'lesson', message, studentRef: 'student-12345678', sessionRef: 'session-12345678', ...extra });

const drawn = '{"title":"Ice"}\n{"say":"Ice is frozen water. It melts when it gets warm.","actions":[{"do":"show","id":"ice","visual":{"kind":"icon_row","items":[{"icon":"ice","label":"ice"}]}},{"do":"show","id":"eq","visual":{"kind":"equation","expression":"2 + 3 = 5"}}]}\n';
function scripted(reply: string) {
  const prompts: string[] = [];
  const provider: AIProvider = {
    id: 'mock', model: 'scripted',
    async *stream({ prompt }: AIRequest) {
      prompts.push(prompt);
      yield { type: 'usage', inputTokens: 100, outputTokens: 0 } as const;
      yield { type: 'text', text: reply } as const;
      yield { type: 'usage', inputTokens: 100, outputTokens: 50 } as const;
    },
  };
  return { provider, prompts };
}
async function run(style: TeachRequestInput['style'], language: 'en' | 'ta' | 'te' = 'en', message = 'Why does ice melt?') {
  const ai = scripted(drawn);
  const config = readConfig({ NODE_ENV: 'test' });
  const deps: EngineDeps = { config, provider: ai.provider, ledger: new UsageLedger(new MemoryLedgerStorage(), config.limits, { inputPerMTok: 4, outputPerMTok: 20, sttPerMinute: 0.006, ttsPerMChar: 15, known: true }), replies: new ReplyCache(), sleep: async () => undefined, signal: new AbortController().signal, authorise: async () => true, clientKey: 'k' };
  const events: TeachEvent[] = [];
  for await (const event of teach(request(message, { style, language }), deps)) events.push(event);
  return { events, prompts: ai.prompts };
}
const steps = (events: TeachEvent[]) => events.flatMap((e) => (e.type === 'step' ? [e.step] : []));
const kinds = (events: TeachEvent[]) => steps(events).flatMap((s) => s.actions.flatMap((a) => (a.do === 'show' ? [a.visual.kind] : [a.do])));

describe('learning style', () => {
  it('knows three styles and falls back to animation', () => {
    expect(asStyle('writing')).toBe('writing');
    expect(asStyle('podcast')).toBe('animation');
    expect(asStyle(undefined)).toBe('animation');
    expect(isSilent('writing')).toBe(true);
    expect(isSilent('audio')).toBe(false);
    expect(isSilent('animation')).toBe(false);
  });

  it('is part of the request and rejects unknown styles', () => {
    expect(request('hi', { style: 'audio' }).style).toBe('audio');
    expect(() => request('hi', { style: 'video' as never })).toThrow();
  });

  it('adds one short line to the per-request prompt only, never to the system prompt', () => {
    expect(buildUserPrompt(request('Why does ice melt?'))).not.toContain('Style:');
    expect(buildUserPrompt(request('Why does ice melt?', { style: 'animation' }))).not.toContain('Style:');
    const writing = buildUserPrompt(request('Why does ice melt?', { style: 'writing' }));
    const audio = buildUserPrompt(request('Why does ice melt?', { style: 'audio' }));
    expect(writing).toContain('Style: written only');
    expect(audio).toContain('Style: audio podcast');
    expect(styleLine('writing')!.length).toBeLessThan(260);
    expect(styleLine('audio')!.length).toBeLessThan(260);
    expect(SYSTEM_PROMPT).not.toMatch(/podcast|written only/);
  });

  it('animation keeps drawings and the model’s steps untouched', async () => {
    const { events, prompts } = await run('animation');
    expect(kinds(events)).toEqual(['icon_row', 'equation']);
    expect(prompts[0]).not.toContain('Style:');
  });

  it('writing only: no drawings, the explanation is written on the board, no speech', async () => {
    const { events, prompts } = await run('writing');
    const shown = kinds(events);
    expect(shown).toContain('equation');
    expect(shown).toContain('note');
    expect(shown).not.toContain('icon_row');
    const notes = steps(events)[0].actions.flatMap((a) => (a.do === 'show' && a.visual.kind === 'note' ? [a.visual.text] : []));
    expect(notes.join(' ')).toContain('Ice is frozen water.');
    for (const step of steps(events)) expect(StepSchema.safeParse(step).success).toBe(true);
    expect(prompts[0]).toContain('Style: written only');
    expect(isSilent('writing')).toBe(true);
  });

  it('audio: spoken only, nothing but one heading on the board, podcast wording asked for', async () => {
    const { events, prompts } = await run('audio');
    const list = steps(events);
    expect(list[0].actions).toHaveLength(1);
    expect(kinds(events)).toEqual(['note']);
    expect(list[0].say).toContain('Ice is frozen water.');
    expect(prompts[0]).toContain('Style: audio podcast');
    expect(prompts[0]).toContain('conversational');
  });

  it('works in Tamil and Telugu too, and a cached answer is not shared between styles', async () => {
    for (const language of ['ta', 'te'] as const) {
      const writing = await run('writing', language, 'ஏன் பனி உருகுகிறது? why does ice melt');
      expect(kinds(writing.events)).not.toContain('icon_row');
      expect(writing.prompts.join(' ')).toContain('Style: written only');
    }
    const ai = scripted(drawn);
    const config = readConfig({ NODE_ENV: 'test' });
    const shared = new ReplyCache();
    const deps: EngineDeps = { config, provider: ai.provider, ledger: new UsageLedger(new MemoryLedgerStorage(), config.limits, { inputPerMTok: 4, outputPerMTok: 20, sttPerMinute: 0.006, ttsPerMChar: 15, known: true }), replies: shared, sleep: async () => undefined, signal: new AbortController().signal, authorise: async () => true, clientKey: 'k' };
    const all = async (style: TeachRequestInput['style']) => { const e: TeachEvent[] = []; for await (const x of teach(request('Why does ice melt?', { style }), deps)) e.push(x); return e; };
    await all('animation');
    const second = await all('audio');
    expect(kinds(second)).toEqual(['note']);
    expect(ai.prompts).toHaveLength(2);
  });

  it('shapes a doubt answer the same way', () => {
    const step = StepSchema.parse({ say: 'Because heat moves the tiny parts. They spread out.', actions: [{ do: 'show', id: 'x', visual: { kind: 'icon_row', items: [{ icon: 'ice', label: 'ice' }] } }, { do: 'highlight', target: 'x' }] });
    expect(shapeStep(step, 'writing', 't').actions.every((a) => a.do === 'show' && a.visual.kind === 'note')).toBe(true);
    expect(shapeStep(step, 'audio', 't').actions).toHaveLength(0);
    expect(shapeStep(step, 'animation', 't')).toBe(step);
  });

  it('a lesson saved in one style is resumed in the style chosen now, and doubts carry the style', () => {
    const sent: unknown[] = [];
    const director = new Director({
      grade: 'c3', language: 'en', studentRef: 'student-12345678', sessionRef: 'session-12345678', style: 'writing',
      animator: { play: () => ({ done: Promise.resolve(), cancel() {}, pause() {}, resume() {} }), forget() {} } as never,
      narrator: { speak: () => ({ done: Promise.resolve(), cancel() {}, pause() {}, resume() {} }) } as never,
      stream: (req: unknown) => { sent.push(req); return (async function* () { /* nothing */ })(); },
    });
    const step = StepSchema.parse({ say: 'Ice is frozen water.', actions: [{ do: 'show', id: 'ice', visual: { kind: 'icon_row', items: [{ icon: 'ice', label: 'ice' }] } }] });
    director.restore({ stack: ['t1'], interruptions: 0, tracks: [{ id: 't1', kind: 'lesson', title: 'Ice', request: 'ice', steps: [step], cursor: 0, stream: 'complete', notices: [], waiting: false, finished: false } as never] } as never);
    const shown = director.getState().tracks[0].steps[0].actions;
    expect(shown.every((a) => a.do === 'show' && a.visual.kind === 'note')).toBe(true);
    director.ask('why?');
    expect((sent[0] as { style?: string }).style).toBe('writing');
  });
});
