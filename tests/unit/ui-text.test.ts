/** The classroom's own words exist in all three languages, in the right script, and English is unchanged. */
import { describe, expect, it } from 'vitest';
import { LANGUAGE_IDS } from '@/lib/languages';
import { uiText } from '@/lib/ui-text';

const SCRIPT = { ta: /[஀-௿]/, te: /[ఀ-౿]/ } as const;

describe('classroom wording', () => {
  const english = uiText('en');
  it('has every phrase in every language, never left empty or blank', () => {
    for (const id of LANGUAGE_IDS) {
      const text = uiText(id);
      expect(Object.keys(text).sort(), id).toEqual(Object.keys(english).sort());
      for (const [key, value] of Object.entries(text)) expect(JSON.stringify(typeof value === 'function' ? (value as (a: never) => string)('x' as never) : value).length, `${id}.${key}`).toBeGreaterThan(2);
    }
  });
  it('writes Tamil and Telugu in their own script, not English', () => {
    for (const id of ['ta', 'te'] as const) {
      for (const [key, value] of Object.entries(uiText(id))) {
        const words = typeof value === 'function' ? [(value as (a: never) => string)('Asha' as never)] : typeof value === 'object' ? Object.values(value) : [value];
        for (const word of words) expect(word, `${id}.${key}`).toMatch(SCRIPT[id]);
      }
    }
  });
  it('keeps English as the default for anything unknown', () => {
    expect(uiText(undefined)).toBe(english);
    expect(uiText('hi')).toBe(english);
    expect(english.pause).toBe('Pause');
  });
});
