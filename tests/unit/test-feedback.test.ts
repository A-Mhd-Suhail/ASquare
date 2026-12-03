import { describe, expect, it } from 'vitest';
import { CHARACTER_IDS, type CharacterId } from '@/lib/characters/registry';
import { NOT_DEFINED, progressMoment, resultBand, teacherLine, type ResultBand, type TestMoment } from '@/lib/tests/feedback';
import type { LanguageId } from '@/lib/languages';

const LANGS = ['en', 'ta', 'te'] as const satisfies readonly LanguageId[];
const SEEDS = ['attempt-1', 'attempt-2', 'another-seed'];
const ALL_INDEXES = Array.from({ length: 20 }, (_, i) => i);

const line = (moment: TestMoment, extra: Partial<Parameters<typeof teacherLine>[0]> = {}) =>
  teacherLine({ moment, character: 'pip', language: 'en', index: 0, total: 10, seed: 'attempt-1', ...extra });

/** Every line a given moment can produce for a language, across characters, seeds and indexes. */
function linesFor(moment: TestMoment, language: LanguageId, band?: ResultBand): Set<string> {
  const out = new Set<string>();
  for (const character of CHARACTER_IDS) for (const seed of SEEDS) for (const index of ALL_INDEXES) {
    out.add(teacherLine({ moment, character, language, index, total: 30, seed, band }));
  }
  return out;
}

describe('progressMoment', () => {
  it('10 questions: 6-8 almost, 9 final, the rest ready', () => {
    const moments = ALL_INDEXES.slice(0, 10).map((i) => progressMoment(i, 10));
    expect(moments).toEqual(['ready', 'ready', 'ready', 'ready', 'ready', 'ready', 'almost', 'almost', 'almost', 'final']);
  });

  it('3 questions: only the last is final', () => {
    expect([0, 1, 2].map((i) => progressMoment(i, 3))).toEqual(['ready', 'ready', 'final']);
  });

  it('1 question is always ready, never final', () => {
    expect(progressMoment(0, 1)).toBe('ready');
  });

  it('4 questions: index 2 almost, index 3 final', () => {
    expect([0, 1, 2, 3].map((i) => progressMoment(i, 4))).toEqual(['ready', 'ready', 'almost', 'final']);
  });
});

describe('resultBand', () => {
  it('unmarked when nothing could be marked', () => {
    expect(resultBand(0, 0)).toBe('unmarked');
  });

  it('uses the edges of each band', () => {
    expect(resultBand(8, 10)).toBe('high');
    expect(resultBand(7, 10)).toBe('medium');
    expect(resultBand(5, 10)).toBe('medium');
    expect(resultBand(4, 10)).toBe('low');
  });
});

describe('teacherLine', () => {
  it('gives the same output for the same inputs', () => {
    for (const language of LANGS) for (const index of ALL_INDEXES) {
      expect(line('correct', { language, index })).toBe(line('correct', { language, index }));
    }
  });

  it('consecutive questions never get the same correct line in a row', () => {
    for (const language of LANGS) for (const character of CHARACTER_IDS) for (const seed of SEEDS) {
      for (let i = 0; i < 9; i++) {
        const a = teacherLine({ moment: 'correct', character, language, index: i, total: 10, seed });
        const b = teacherLine({ moment: 'correct', character, language, index: i + 1, total: 10, seed });
        expect(a).not.toBe(b);
      }
    }
  });

  it('correct lines never match wrong or skipped lines, and the reverse', () => {
    for (const language of LANGS) {
      const correct = linesFor('correct', language);
      const negative = new Set([...linesFor('wrong', language), ...linesFor('skipped', language)]);
      for (const text of correct) expect(negative.has(text)).toBe(false);
      for (const text of negative) expect(correct.has(text)).toBe(false);
    }
  });

  it('no line contains the {name} placeholder, with or without a name', () => {
    const moments: TestMoment[] = ['intro', 'ready', 'selected', 'checking', 'correct', 'wrong', 'unmarked', 'skipped', 'almost', 'final', 'complete'];
    const bands: ResultBand[] = ['high', 'medium', 'low', 'unmarked'];
    for (const language of LANGS) for (const moment of moments) for (const band of bands) {
      for (const name of [undefined, 'Asha', '  ']) {
        for (const index of ALL_INDEXES) {
          const text = teacherLine({ moment, character: 'momo', language, index, total: 10, seed: 'attempt-1', band, name });
          expect(text).not.toContain('{name}');
          expect(text).not.toMatch(/\s{2}|\s[,!.?]|,\s*[,!.?]|^\s|\s$/);
        }
      }
    }
  });

  it('puts the name into intro and complete lines when one is given', () => {
    const intros = ALL_INDEXES.map((index) => line('intro', { index, name: 'Asha' }));
    expect(intros.some((text) => text.includes('Asha'))).toBe(true);
    const completes = ALL_INDEXES.map((index) => line('complete', { index, name: 'Asha', band: 'high' }));
    expect(completes.some((text) => text.includes('Asha'))).toBe(true);
  });

  it('selected lines never hint right or wrong', () => {
    for (const character of CHARACTER_IDS) for (const index of ALL_INDEXES) {
      const text = line('selected', { character, index });
      expect(text).not.toMatch(/\b(correct|right|wrong|well done|great)\b/i);
    }
  });

  it('every Tamil line contains Tamil script', () => {
    const moments: TestMoment[] = ['intro', 'ready', 'selected', 'checking', 'correct', 'wrong', 'unmarked', 'skipped', 'almost', 'final'];
    for (const moment of moments) for (const text of linesFor(moment, 'ta')) expect(text).toMatch(/[஀-௿]/);
    for (const band of ['high', 'medium', 'low', 'unmarked'] as const) for (const text of linesFor('complete', 'ta', band)) expect(text).toMatch(/[஀-௿]/);
  });

  it('every Telugu line contains Telugu script', () => {
    const moments: TestMoment[] = ['intro', 'ready', 'selected', 'checking', 'correct', 'wrong', 'unmarked', 'skipped', 'almost', 'final'];
    for (const moment of moments) for (const text of linesFor(moment, 'te')) expect(text).toMatch(/[ఀ-౿]/);
    for (const band of ['high', 'medium', 'low', 'unmarked'] as const) for (const text of linesFor('complete', 'te', band)) expect(text).toMatch(/[ఀ-౿]/);
  });

  it('low-band results never use negative words', () => {
    for (const text of linesFor('complete', 'en', 'low')) expect(text).not.toMatch(/\b(bad|poor|fail|weak)/i);
  });

  it('gives each character its own English correct line', () => {
    const extras = new Set<string>();
    for (const character of CHARACTER_IDS as readonly CharacterId[]) {
      const own = new Set<string>();
      for (const index of ALL_INDEXES) own.add(line('correct', { character, index }));
      expect(own.size).toBeGreaterThan(6);
      for (const text of own) extras.add(text);
    }
    expect(extras.has('Beep beep! Correct!')).toBe(true);
    expect(extras.has('Stellar answer!')).toBe(true);
  });

  it('falls back to English for languages without pools', () => {
    expect(line('correct', { language: 'hi' })).toBe(line('correct', { language: 'en' }));
  });
});

describe('NOT_DEFINED', () => {
  it('has a line for each language, in the right script', () => {
    expect(NOT_DEFINED.en).toMatch(/define your ability/);
    expect(NOT_DEFINED.ta).toMatch(/[஀-௿]/);
    expect(NOT_DEFINED.te).toMatch(/[ఀ-౿]/);
  });
});
