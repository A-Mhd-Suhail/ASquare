import { describe, expect, it, vi } from 'vitest';
import { createTeachStream } from '@/lib/classroom/stream-client';
import { boardAt } from '@/lib/scene/reduce';
import { StepSchema } from '@/lib/scene/schema';
import { pickVoice, SentenceNarrator, speechLanguage, splitSentences, type Engine } from '@/lib/speech/narrators';
import { VadState } from '@/lib/speech/vad';
import { LocalStore } from '@/lib/storage/local';
import { SupabaseStore } from '@/lib/storage/supabase';
import { MAX_SESSIONS, type Profile, type SessionRecord } from '@/lib/storage/types';
import { toLatex } from '@/components/board/latex';
import { STROKES } from '@/components/board/strokes';

class Memory {
  map = new Map<string, string>();
  constructor(private readonly quota = Infinity) {}
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) {
    const size = [...this.map].reduce((s, [key, value]) => s + (key === k ? 0 : value.length), v.length);
    if (size > this.quota) throw new Error('QuotaExceededError');
    this.map.set(k, v);
  }
  removeItem(k: string) { this.map.delete(k); }
}
const profile = (id: string): Profile => ({ id, nickname: id, grade: 'c1', language: 'en', curriculum: 'cbse-ncert', subjects: ['maths'], avatar: 'x', voiceInput: false, createdAt: id });
const record = (profileId: string, id: string, updatedAt: string, filler = ''): SessionRecord => ({ id, profileId, title: id + filler, request: id, grade: 'c1', status: 'in-progress', questions: 0, createdAt: updatedAt, updatedAt, snapshot: { tracks: [], stack: [], interruptions: 0 } });

describe('device storage', () => {
  it('keeps each child completely separate', async () => {
    const store = new LocalStore(new Memory());
    await store.saveProfile(profile('a'));
    await store.saveProfile(profile('b'));
    await store.saveSession(record('a', 's1', '1'));
    await store.recordProgress('a', { key: 't', title: 'T', explored: 1 });
    expect(await store.listSessions('b')).toEqual([]);
    expect(await store.getProgress('b')).toEqual([]);
    expect(await store.getSession('b', 's1')).toBeNull();
    expect((await store.getSession('a', 's1'))?.id).toBe('s1');
  });

  it('adds up progress', async () => {
    const store = new LocalStore(new Memory());
    await store.recordProgress('a', { key: 't', title: 'T', explored: 1 });
    await store.recordProgress('a', { key: 't', title: 'T', checksAsked: 1, checksCorrect: 1, completed: 1 });
    expect(await store.getProgress('a')).toMatchObject([{ explored: 1, completed: 1, checksAsked: 1, checksCorrect: 1 }]);
  });

  it('keeps a limited history and makes room when storage is full', async () => {
    const memory = new Memory();
    const store = new LocalStore(memory);
    for (let i = 0; i < MAX_SESSIONS + 5; i++) await store.saveSession(record('a', `s${i}`, String(1000 + i)));
    expect(await store.listSessions('a')).toHaveLength(MAX_SESSIONS);
    expect(await store.getSession('a', 's0')).toBeNull();

    const small = new LocalStore(new Memory(2_600));
    for (let i = 0; i < 6; i++) await small.saveSession(record('a', `s${i}`, String(1000 + i), 'x'.repeat(300)));
    expect((await small.listSessions('a'))[0].id).toBe('s5');
    expect((await small.listSessions('a')).length).toBeLessThan(6);
  });

  it('deleting a child removes everything about them and nothing else', async () => {
    const memory = new Memory();
    const store = new LocalStore(memory);
    await store.saveProfile(profile('aaa'));
    await store.saveProfile(profile('bbb'));
    await store.saveSession(record('aaa', 's1', '1'));
    await store.recordProgress('aaa', { key: 't', title: 'T' });
    await store.saveSession(record('bbb', 's2', '1'));
    await store.deleteProfile('aaa');
    expect([...memory.map.keys()].filter((k) => k.includes(':aaa'))).toEqual([]);
    expect(await store.listSessions('bbb')).toHaveLength(1);
    expect((await store.listProfiles()).map((p) => p.id)).toEqual(['bbb']);
  });
});

describe('cloud storage adapter (query shape only; not run against Supabase)', () => {
  function fake() {
    const calls: { table: string; op: string; args: unknown[] }[] = [];
    const client = {
      from(table: string) {
        const chain: Record<string, unknown> = {};
        for (const op of ['select', 'eq', 'order', 'limit', 'maybeSingle', 'upsert', 'delete']) {
          chain[op] = (...args: unknown[]) => { calls.push({ table, op, args }); return chain; };
        }
        chain.then = (resolve: (v: unknown) => void) => resolve({ data: [], error: null });
        return chain;
      },
    };
    return { calls, store: new SupabaseStore(client as never) };
  }

  it('writes the lesson, state, questions, explanations and scenes for one student', async () => {
    const { calls, store } = fake();
    const step = StepSchema.parse({ say: 'Hello', actions: [] });
    const entry = record('student', 'session', 'now');
    entry.snapshot.tracks = [{ id: 's1', kind: 'lesson', request: 'Q', title: 'T', steps: [step, step], cursor: 1, stream: 'complete', finished: true, notices: [] }];
    await store.saveSession(entry);
    expect(calls.filter((c) => c.op === 'upsert').map((c) => c.table)).toEqual(['teaching_sessions', 'animation_state', 'student_questions', 'explanations', 'animation_scenes']);
    expect(calls.find((c) => c.table === 'animation_scenes')!.args[0]).toHaveLength(2);
    for (const call of calls.filter((c) => c.op === 'upsert' && c.table !== 'teaching_sessions')) {
      for (const row of [call.args[0]].flat()) expect(row).toMatchObject({ student_id: 'student' });
    }
  });

  it('always filters reads and deletes by student', async () => {
    const { calls, store } = fake();
    await store.listSessions('st');
    await store.getProgress('st');
    await store.clearHistory('st');
    expect(calls.filter((c) => c.op === 'eq').map((c) => c.args)).toEqual([['student_id', 'st'], ['student_id', 'st'], ['student_id', 'st']]);
  });
});

describe('narration', () => {
  it('splits sentences and long text', () => {
    expect(splitSentences('One. Two! Three?')).toEqual(['One.', 'Two!', 'Three?']);
    expect(splitSentences(`${'word, '.repeat(60)}end.`).every((s) => s.length <= 190)).toBe(true);
  });

  it('resumes at the sentence where it was paused', async () => {
    const spoken: string[] = [];
    let end: () => void = () => undefined;
    const engine: Engine = (sentence, events) => { spoken.push(sentence); end = events.end; return { pause: () => { end = () => undefined; }, resume: () => { spoken.push(`again:${sentence}`); end = events.end; }, stop: () => undefined }; };
    const narrator = new SentenceNarrator(engine, { speak: () => { throw new Error('unused'); } }, () => undefined);
    let finished = false;
    const handle = narrator.speak('A. B. C.');
    void handle.done.then(() => { finished = true; });
    end();
    handle.pause();
    expect(spoken).toEqual(['A.', 'B.']);
    handle.resume();
    end();
    end();
    await Promise.resolve();
    expect(spoken).toEqual(['A.', 'B.', 'again:B.', 'C.']);
    expect(finished).toBe(true);
  });

  it('reports sound only while a sentence is really being spoken', () => {
    const on: boolean[] = [];
    let events!: Parameters<Engine>[1];
    const engine: Engine = (_s, e) => { events = e; return { pause() {}, resume() {}, stop() {} }; };
    const handle = new SentenceNarrator(engine, { speak: () => { throw new Error('unused'); } }, () => undefined).speak('A. B.', { onSound: (v) => on.push(v) });
    expect(on).toEqual([]);
    events.start();
    expect(on).toEqual([true]);
    handle.pause();
    expect(on).toEqual([true, false]);
    handle.cancel();
    events.start();
    expect(on.at(-1)).toBe(false);
  });

  it('makes no sound when the voice fails and the words are only shown', async () => {
    const on: boolean[] = [];
    const fallback = vi.fn(() => ({ pause() {}, resume() {}, cancel() {}, done: new Promise<void>(() => undefined), progress: () => 0 }));
    const engine: Engine = (_s, events) => { queueMicrotask(() => { events.start(); events.fail('boom'); }); return { pause() {}, resume() {}, stop() {} }; };
    new SentenceNarrator(engine, { speak: fallback }, () => undefined).speak('A. B.', { onSound: (v) => on.push(v) });
    await Promise.resolve();
    expect(on).toEqual([true, false]);
  });

  it('falls back and reports when the engine fails', () => {
    const failure = vi.fn();
    const fallback = vi.fn(() => ({ pause() {}, resume() {}, cancel() {}, done: new Promise<void>(() => undefined), progress: () => 0 }));
    const engine: Engine = (_s, events) => { queueMicrotask(() => events.fail('boom')); return { pause() {}, resume() {}, stop() {} }; };
    new SentenceNarrator(engine, { speak: fallback }, failure).speak('A. B.');
    return Promise.resolve().then(() => { expect(failure).toHaveBeenCalledWith('boom'); expect(fallback).toHaveBeenCalledWith('A. B.', undefined); });
  });
});

describe('voices for other languages', () => {
  it('recognises the script being spoken', () => {
    expect(speechLanguage('Why does it rain?')).toBe('en-IN');
    expect(speechLanguage('பனி ஏன் உருகுகிறது?')).toBe('ta-IN');
    expect(speechLanguage('बर्फ क्यों पिघलती है?')).toBe('hi-IN');
  });
  it('picks a voice for that language, or none', () => {
    const voice = (name: string, lang: string) => ({ name, lang, localService: true }) as SpeechSynthesisVoice;
    const voices = [voice('A', 'en-IN'), voice('B', 'hi-IN')];
    expect(pickVoice(voices, 'hi-IN')?.name).toBe('B');
    expect(pickVoice(voices)?.name).toBe('A');
    expect(pickVoice(voices, 'ta-IN')).toBeUndefined();
  });
  it('splits Hindi sentences at the danda', () => {
    expect(splitSentences('पानी जमता है। बर्फ बनती है।')).toHaveLength(2);
  });
});

describe('voice activity detection', () => {
  const feed = (state: VadState, level: number, from: number, ms: number, strict = false) => {
    const events: string[] = [];
    for (let t = from; t < from + ms; t += 30) { const e = state.push(level, t, strict); if (e) events.push(e); }
    return events;
  };
  it('ignores noise and clicks, detects sustained speech and its end', () => {
    const state = new VadState();
    expect(feed(state, 0.008, 0, 1000)).toEqual([]);
    expect(feed(state, 0.3, 1000, 90)).toEqual([]);
    expect(feed(state, 0.008, 1090, 300)).toEqual([]);
    expect(feed(state, 0.2, 1400, 600)).toEqual(['start']);
    expect(feed(state, 0.008, 2000, 900)).toEqual(['end']);
  });
  it('needs a louder voice while the teacher is talking', () => {
    expect(feed(new VadState(), 0.04, 0, 600, true)).toEqual([]);
    expect(feed(new VadState(), 0.04, 0, 600, false)).toEqual(['start']);
  });
});

describe('stream client', () => {
  const response = (chunks: string[], status = 200) => new Response(new ReadableStream({ start(c) { chunks.forEach((s) => c.enqueue(new TextEncoder().encode(s))); c.close(); } }), { status });
  const collect = async (res: Response) => { const out = []; for await (const e of createTeachStream({ fetcher: async () => res })({} as never, new AbortController().signal)) out.push(e); return out; };

  it('reassembles split lines and ignores unknown or broken ones', async () => {
    const events = await collect(response(['{"type":"meta","source":"ai","ti', 'tle":"T"}\nnot json\n{"type":"evil"}\n{"type":"done","timing":{"totalMs":1}}']));
    expect(events.map((e) => e.type)).toEqual(['meta', 'done']);
  });
  it('turns HTTP failures into error events', async () => {
    expect(await collect(response([], 500))).toMatchObject([{ type: 'error', code: 'internal', retryable: true }]);
    expect(await collect(response([], 429))).toMatchObject([{ code: 'rate_limited' }]);
  });
});

describe('board', () => {
  const step = (actions: unknown[]) => StepSchema.parse({ say: 'x', actions });
  const steps = [step([{ do: 'show', id: 'a', visual: { kind: 'objects', object: 'apple', count: 2 } }]), step([{ do: 'add', target: 'a', count: 3 }]), step([{ do: 'highlight', target: 'a' }])];
  it('is derived, so replaying never duplicates content', () => {
    expect(boardAt(steps, 2)).toEqual(boardAt(steps, 2));
    expect(boardAt(steps, 2)[0].additions).toHaveLength(1);
    expect(boardAt(steps, 0)[0].additions).toHaveLength(0);
    expect(boardAt(steps, 1)[0].highlight).toBeNull();
    expect(boardAt(steps, -1)).toEqual([]);
  });
  it('has strokes for every letter and digit', () => {
    for (const char of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789') expect(STROKES[char]?.length, char).toBeGreaterThan(0);
  });
  it('produces safe maths markup', () => {
    expect(toLatex('3 × 4 ÷ 2 = 6')).toContain('\\times');
    expect(toLatex('1/2')).toBe('\\frac{1}{2}');
    expect(toLatex('\\href{x}{y}')).not.toContain('\\href{');
  });
});

describe('keeping history only as long as a parent chooses', () => {
  const lesson = (id: string, updatedAt: string) => ({ id, profileId: 'aaa', title: id, request: 'q', grade: 'c1' as const, status: 'completed' as const, questions: 0, createdAt: updatedAt, updatedAt, snapshot: { tracks: [], stack: [] } as never });

  it('removes lessons older than the cut-off and keeps the rest', async () => {
    const memory = new Memory();
    const store = new LocalStore(memory);
    await store.saveSession(lesson('old', '2026-01-01T00:00:00.000Z'));
    await store.saveSession(lesson('new', '2026-11-20T00:00:00.000Z'));
    await store.pruneHistory('aaa', '2026-06-01T00:00:00.000Z');
    expect((await store.listSessions('aaa')).map((s) => s.id)).toEqual(['new']);
    expect(await store.getSession('aaa', 'old')).toBeNull();
    expect([...memory.map.keys()].some((k) => k.includes('session:old'))).toBe(false);
  });

  it('works out the cut-off from the number of days, and keeps everything when no limit is set', async () => {
    const { historyCutoff } = await import('@/lib/storage/retention');
    expect(historyCutoff(30, new Date('2026-12-01T00:00:00Z'))).toBe('2026-11-01T00:00:00.000Z');
    expect(historyCutoff(0)).toBeNull();
  });
});

describe('reporting an answer', () => {
  it('keeps what was reported for the parent, newest first, with personal details removed', async () => {
    const { addReport, readReports, removeReport } = await import('@/lib/storage/reports');
    const memory = new Memory();
    addReport({ profileId: 'aaa', title: 'Ice', question: 'call 9876543210', answer: 'Ice is cold.' }, memory);
    addReport({ profileId: 'aaa', title: 'Sun', question: 'why', answer: 'x'.repeat(5000) }, memory);
    const [first, second] = readReports(memory);
    expect([first.title, second.title]).toEqual(['Sun', 'Ice']);
    expect(second.question).toBe('call [phone number]');
    expect(first.answer.length).toBeLessThanOrEqual(1500);
    removeReport(first.id, memory);
    expect(readReports(memory)).toHaveLength(1);
    removeReport(undefined, memory, 'aaa');
    expect(readReports(memory)).toEqual([]);
  });
});
