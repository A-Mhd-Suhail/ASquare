import { describe, expect, it } from 'vitest';
import { clearDraft, draftKey, loadDraft, saveDraft, type TestDraft } from '@/lib/tests/draft';
import type { Paper } from '@/lib/tests/types';

/** A minimal in-memory Storage, enough for the draft helpers. */
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  const storage = {
    get length() { return items.size; },
    clear: () => items.clear(),
    getItem: (key: string) => items.get(key) ?? null,
    key: (index: number) => [...items.keys()][index] ?? null,
    removeItem: (key: string) => { items.delete(key); },
    setItem: (key: string, value: string) => { items.set(key, String(value)); },
  };
  return storage as unknown as Storage;
}

const paper: Paper = {
  id: 'paper-1',
  title: 'Maths check',
  subject: 'maths',
  grade: 'c2',
  language: 'en',
  source: 'builtin',
  questions: [
    { id: 'q1', topic: 'Addition', type: 'written', prompt: '2 + 2?', answer: '4', explanation: 'Two and two make four.' },
    { id: 'q2', topic: 'Addition', type: 'choice', prompt: '3 + 1?', choices: ['3', '4'], answerIndex: 1, explanation: 'Three and one make four.' },
    { id: 'q3', topic: 'Subtraction', type: 'written', prompt: '5 - 2?', answer: '3', explanation: 'Five take away two is three.' },
  ],
};

const draft = (overrides: Partial<TestDraft> = {}): TestDraft => ({
  version: 1,
  attemptId: 'attempt-1',
  profileId: 'child-a',
  paper,
  index: 2,
  answers: [
    { questionId: 'q1', given: '4', verdict: 'correct' },
    { questionId: 'q2', given: '3', verdict: 'wrong' },
  ],
  savedAt: '2026-12-03T10:00:00.000Z',
  ...overrides,
});

describe('test draft', () => {
  it('round-trips a draft for the same profile', () => {
    const storage = memoryStorage();
    const original = draft({ retryOf: 'attempt-0' });
    saveDraft(original, storage);
    expect(loadDraft('child-a', storage)).toEqual(original);
  });

  it('uses a versioned, per-profile key', () => {
    expect(draftKey('child-a')).toBe('avt:v1:test-draft:child-a');
    const storage = memoryStorage();
    saveDraft(draft(), storage);
    expect(storage.getItem('avt:v1:test-draft:child-a')).not.toBeNull();
  });

  it('returns null when nothing is saved', () => {
    expect(loadDraft('child-a', memoryStorage())).toBeNull();
  });

  it('does not return another profile’s draft', () => {
    const storage = memoryStorage();
    saveDraft(draft({ profileId: 'child-b' }), storage);
    storage.setItem(draftKey('child-a'), JSON.stringify(draft({ profileId: 'child-b' })));
    expect(loadDraft('child-a', storage)).toBeNull();
    expect(loadDraft('child-b', storage)).not.toBeNull();
  });

  it('rejects a wrong version', () => {
    const storage = memoryStorage();
    storage.setItem(draftKey('child-a'), JSON.stringify({ ...draft(), version: 2 }));
    expect(loadDraft('child-a', storage)).toBeNull();
  });

  it('rejects corrupted JSON', () => {
    const storage = memoryStorage();
    storage.setItem(draftKey('child-a'), '{"version":1,"attemptId":');
    expect(loadDraft('child-a', storage)).toBeNull();
  });

  it('rejects an index out of range', () => {
    const storage = memoryStorage();
    storage.setItem(draftKey('child-a'), JSON.stringify(draft({ index: 4 })));
    expect(loadDraft('child-a', storage)).toBeNull();
    storage.setItem(draftKey('child-a'), JSON.stringify(draft({ index: -1, answers: [] })));
    expect(loadDraft('child-a', storage)).toBeNull();
  });

  it('rejects answers whose count does not match the index', () => {
    const storage = memoryStorage();
    storage.setItem(draftKey('child-a'), JSON.stringify(draft({ index: 1 })));
    expect(loadDraft('child-a', storage)).toBeNull();
  });

  it('rejects answers that are out of question order', () => {
    const storage = memoryStorage();
    const swapped = draft({ answers: [{ questionId: 'q2', given: '4', verdict: 'correct' }, { questionId: 'q1', given: '4', verdict: 'correct' }] });
    storage.setItem(draftKey('child-a'), JSON.stringify(swapped));
    expect(loadDraft('child-a', storage)).toBeNull();
  });

  it('clearDraft removes the draft', () => {
    const storage = memoryStorage();
    saveDraft(draft(), storage);
    clearDraft('child-a', storage);
    expect(loadDraft('child-a', storage)).toBeNull();
    expect(storage.getItem(draftKey('child-a'))).toBeNull();
  });

  it('swallows storage errors', () => {
    const broken = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('quota'); },
      removeItem: () => { throw new Error('denied'); },
    } as unknown as Storage;
    expect(() => saveDraft(draft(), broken)).not.toThrow();
    expect(loadDraft('child-a', broken)).toBeNull();
    expect(() => clearDraft('child-a', broken)).not.toThrow();
  });
});
