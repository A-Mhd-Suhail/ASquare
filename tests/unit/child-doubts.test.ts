/** How a young child really asks: short, vague, pointing at the board, in Tamil, Telugu or English. */
import { describe, expect, it } from 'vitest';
import { classifyIntent, INTENT_GUIDE, INTENTS } from '@/lib/teaching/pedagogy';
import { isVagueDoubt, localClarify } from '@/lib/teaching/intent';
import { buildUserPrompt } from '@/lib/teaching/prompt';
import { TeachRequestSchema } from '@/lib/teaching/protocol';
import { MockProvider } from '@/lib/ai/mock';
import { MemoryLedgerStorage, UsageLedger } from '@/lib/server/ledger';
import { readConfig } from '@/lib/server/config';
import { teach } from '@/lib/teaching/engine';
import { ReplyCache } from '@/lib/teaching/replies';

describe('what a child means, in their own words', () => {
  it.each([
    ['I forgot', 'dont_understand'], ["I don't know", 'dont_understand'], ["It's difficult", 'dont_understand'], ["I can't do this", 'dont_understand'],
    ['எனக்குத் தெரியல', 'dont_understand'], ['இது புரியல', 'dont_understand'], ['ఇది అర్థం కాలేదు', 'dont_understand'], ['నాకు అర్థం కాలేదు', 'dont_understand'],
    ['இந்த sum எனக்கு புரியல', 'dont_understand'], ['ఈ problem నాకు అర్థం కాలేదు', 'dont_understand'],
    ['மறுபடியும் சொல்லு', 'repeat'], ['మళ్ళీ చెప్పండి', 'repeat'],
    ['Tell me slowly', 'slower'], ['too fast', 'slower'], ['மெதுவாக சொல்லு', 'slower'], ['నెమ్మదిగా చెప్పండి', 'slower'],
    ['Show me', 'visual'], ['Can you show me?', 'visual'], ['காட்டுங்கள்', 'visual'], ['చూపించండి', 'visual'],
  ])('"%s" is %s', (message, intent) => { expect(classifyIntent(message, true)).toBe(intent); });

  it('treats a bare "again" or "what?" inside a lesson as "teach it again", but not outside one', () => {
    expect(classifyIntent('Again.', true)).toBe('dont_understand');
    expect(classifyIntent('What?', true)).toBe('dont_understand');
    expect(classifyIntent('Again.', false)).toBe('question');
  });

  it('connects "why that" and "why six" to the step on the board, only while a lesson is open', () => {
    for (const q of ['Why is that five?', 'Why six?', 'Why this came like this?', 'இது ஏன் ஐந்து?', 'ఇది ఎందుకు ఐదు?']) {
      expect(classifyIntent(q, true), q).toBe('why');
      expect(classifyIntent(q, false), q).toBe('question');
    }
  });

  it('leaves real new questions alone, even inside a lesson', () => {
    for (const q of ['Why does it rain?', 'Why do plants need sunlight?', 'What is a noun?', 'Why does ice melt?']) expect(classifyIntent(q, true), q).toBe('question');
  });

  it('knows what every intent means to the teacher', () => {
    for (const i of INTENTS) expect(INTENT_GUIDE[i].length).toBeGreaterThan(20);
    expect(INTENT_GUIDE.slower).toMatch(/slow|small/i);
    expect(INTENT_GUIDE.visual).toMatch(/picture/i);
  });

  it('recognises a vague doubt in Tamil and Telugu with nothing else said', () => {
    for (const q of ['எனக்குப் புரியல', 'புரியவில்லை', 'நாலு புரியல'.slice(0, 0) + 'தெரியல', 'నాకు అర్థం కాలేదు', 'మళ్ళీ చెప్పండి']) expect(isVagueDoubt(q), q).toBe(true);
    expect(isVagueDoubt('பின்னம் என்றால் என்ன?')).toBe(false);
  });
});

describe('the teacher is told where "this" points', () => {
  const base = { grade: 'c2', mode: 'doubt', studentRef: 'student-0001', sessionRef: 'session-0001', message: "I don't understand" };
  const lesson = { title: 'Addition', request: 'Teach me addition', recentNarration: ['We have two apples.'], currentNarration: 'Now add three more.', board: '2 apples + 3 apples = 5 apples' };
  it('says so when a lesson is open, and never asks for the subject', () => {
    const prompt = buildUserPrompt(TeachRequestSchema.parse({ ...base, lesson, teaching: { intent: 'dont_understand', attempt: 1, tried: [{ name: 'apples', method: 'objects', visuals: ['objects'] }] } }), { subjects: [] } as never);
    expect(prompt).toContain('point at the lesson above');
    expect(prompt).toContain('2 apples + 3 apples = 5 apples');
    expect(prompt).toContain('Do not use these again');
  });
  it('does not say it for a new question', () => {
    expect(buildUserPrompt(TeachRequestSchema.parse({ ...base, message: 'What is a noun?', lesson }), { subjects: [] } as never)).not.toContain('point at the lesson above');
  });
});

describe('no lesson is open and the child only says they do not understand', () => {
  const deps = () => ({ config: readConfig({ NODE_ENV: 'test', AI_PRIMARY_PROVIDER: 'mock', AVT_ALLOW_MOCK: '1' } as never), provider: new MockProvider(), ledger: new UsageLedger(new MemoryLedgerStorage(), readConfig({ NODE_ENV: 'test' } as never).limits, readConfig({ NODE_ENV: 'test' } as never).pricing), replies: new ReplyCache(), signal: new AbortController().signal, authorise: async () => true, clientKey: 'x' } as never);
  it.each([['ta', 'எனக்குப் புரியல'], ['te', 'నాకు అర్థం కాలేదు']] as const)('asks which lesson, in %s, and teaches nothing', async (language, message) => {
    const events = [];
    for await (const e of teach(TeachRequestSchema.parse({ grade: 'c2', mode: 'lesson', language, message, studentRef: 'student-0001', sessionRef: 'session-0001' }), deps())) events.push(e);
    const ask = events.find((e) => e.type === 'clarify');
    expect(ask).toMatchObject({ question: localClarify(language, false).question });
    expect(events.some((e) => e.type === 'step')).toBe(false);
  });
});
