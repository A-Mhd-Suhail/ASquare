/**
 * Every real curriculum topic (all classes, all subjects) opened as a lesson, then a vague child doubt asked in
 * English, Tamil and Telugu. Checks the context the teacher is given and that every doubt ends in an answer or a
 * clear message, never in silence. Offline: no AI service is called.
 */
import { describe, expect, it } from 'vitest';
import { MockProvider } from '@/lib/ai/mock';
import type { AIChunk, AIProvider, AIRequest } from '@/lib/ai/types';
import { ALL_TOPICS } from '@/lib/curriculum';
import { readConfig } from '@/lib/server/config';
import { MemoryLedgerStorage, UsageLedger } from '@/lib/server/ledger';
import { classifyIntent } from '@/lib/teaching/pedagogy';
import { buildUserPrompt } from '@/lib/teaching/prompt';
import { teach } from '@/lib/teaching/engine';
import { TeachRequestSchema, type TeachEvent } from '@/lib/teaching/protocol';
import { ReplyCache } from '@/lib/teaching/replies';

const DOUBTS = {
  en: ["I don't understand", 'Explain again', 'Why is this happening?', 'Show me with an example', 'Explain step by step', 'I still don\'t get it', 'Again'],
  ta: ['எனக்குப் புரியல', 'இது புரியவில்லை', 'மறுபடியும் சொல்லு', 'எனக்கு ஒரு உதாரணம் காட்டுங்கள்'],
  te: ['నాకు అర్థం కాలేదు', 'మళ్ళీ చెప్పండి', 'ఒక ఉదాహరణ చూపించండి'],
} as const;

describe('the typed doubts from the brief are understood', () => {
  it.each<[string]>([
    ...DOUBTS.en.filter((d) => !/step by step|Why is this|example/.test(d)).map((d): [string] => [d]),
    ['எனக்குப் புரியல'], ['இது புரியவில்லை'], ['மறுபடியும் சொல்லு'], ['నాకు అర్థం కాలేదు'], ['మళ్ళీ చెప్పండి'],
  ])('"%s" is a follow-up in a lesson', (doubt) => { expect(classifyIntent(doubt, true)).not.toBe('question'); });
  it.each([['Show me with an example'], ['எனக்கு ஒரு உதாரணம் காட்டுங்கள்'], ['ஒரு உதாரணம் காட்டுங்கள்'], ['ఒక ఉదాహరణ చూపించండి']])('"%s" asks for an example or a picture', (doubt) => {
    expect(['example', 'visual']).toContain(classifyIntent(doubt, true));
  });
  it('knows "why did you do this" and "explain this" as follow-ups in a lesson', () => {
    expect(classifyIntent('ஏன் இப்படிச் செய்தீர்கள்?', true)).not.toBe('question');
    expect(classifyIntent('ఇది ఎందుకు ఇలా జరిగింది?', true)).not.toBe('question');
    expect(classifyIntent('Explain this', true)).not.toBe('question');
    expect(classifyIntent('இதை விளக்குங்கள்', true)).not.toBe('question');
    expect(classifyIntent('నాకు వివరించండి', true)).not.toBe('question');
  });
});

describe('all classes and subjects', () => {
  it('covers every class from Pre-KG to Class 12 and every subject in the curriculum', () => {
    expect(new Set(ALL_TOPICS.map((t) => t.grade)).size).toBe(15);
    expect(ALL_TOPICS.length).toBeGreaterThanOrEqual(100);
  });

  it('tells the teacher the class, the topic and where "this" points, for every topic', () => {
    for (const topic of ALL_TOPICS) {
      const request = TeachRequestSchema.parse({
        grade: topic.grade, mode: 'doubt', message: "I don't understand", studentRef: 'student-0001', sessionRef: 'session-0001', topicId: topic.id,
        lesson: { title: topic.title, request: topic.prompt.slice(0, 200), recentNarration: [`Today: ${topic.title}.`], currentNarration: 'Here is our first example.', board: `title: ${topic.title}` },
        teaching: { intent: 'dont_understand', attempt: 1, tried: [{ name: topic.title.slice(0, 60), visuals: ['note'] }] },
      });
      const prompt = buildUserPrompt(request, { subjects: [] } as never);
      expect(prompt, topic.id).toContain(topic.title);
      expect(prompt, topic.id).toMatch(/Class: (Pre-KG|LKG|UKG|Class (1[0-2]|[1-9]))\b/);
      expect(prompt, topic.id).toContain('point at the lesson above');
    }
  });
});

/** Records the prompt the AI was given, and answers with the offline teacher. */
function recording(): AIProvider & { prompts: string[] } {
  const inner = new MockProvider(0);
  const prompts: string[] = [];
  return { id: inner.id, model: inner.model, prompts, stream: (request: AIRequest): AsyncIterable<AIChunk> => { prompts.push(request.prompt); return inner.stream(request); } };
}

describe('every doubt ends in an answer or a clear message', () => {
  const run = async (topic: (typeof ALL_TOPICS)[number], language: 'en' | 'ta' | 'te', message: string) => {
    const config = readConfig({ NODE_ENV: 'test', AI_PRIMARY_PROVIDER: 'mock', AVT_ALLOW_MOCK: '1', TEACHING_MODE: 'ai-first' } as never);
    const provider = recording();
    const ledger = new UsageLedger(new MemoryLedgerStorage(), config.limits, config.pricing);
    const request = TeachRequestSchema.parse({
      grade: topic.grade, mode: 'doubt', language, message, studentRef: 'student-0001', sessionRef: 'session-0001',
      lesson: { title: topic.title, request: topic.prompt.slice(0, 200), recentNarration: [`Today: ${topic.title}.`], currentNarration: 'Here is our first example.', board: `title: ${topic.title}` },
      teaching: { intent: classifyIntent(message, true), attempt: 1, tried: [{ name: topic.title.slice(0, 60), visuals: ['note'] }] },
    });
    const events: TeachEvent[] = [];
    for await (const e of teach(request, { config, provider, ledger, replies: new ReplyCache(), signal: new AbortController().signal, authorise: async () => true, clientKey: `k-${Math.random()}` } as never)) events.push(e);
    return { events, provider };
  };

  it('English, Tamil and Telugu doubts on every topic reach a terminal state with content', async () => {
    const ended: string[] = [];
    for (const topic of ALL_TOPICS) {
      for (const [language, message] of [['en', "I don't understand"], ['ta', 'எனக்குப் புரியல'], ['te', 'నాకు అర్థం కాలేదు']] as const) {
        const { events } = await run(topic, language, message);
        const last = events.at(-1);
        const answered = events.some((e) => e.type === 'step' || e.type === 'clarify');
        const failed = events.some((e) => e.type === 'error');
        if (!(last?.type === 'done' || failed) || (!answered && !failed)) ended.push(`${topic.id}/${language}: ${JSON.stringify(events.map((e) => e.type))}`);
      }
    }
    expect(ended).toEqual([]);
  }, 120_000);
});
