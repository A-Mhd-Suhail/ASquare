/** The teacher's three voices are matched to the voices a device really has, and the match is honest. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browserNarrator } from '@/lib/speech/narrators';
import { genderOf, resolveTeacherVoices, TEACHER_VOICES } from '@/lib/speech/voices';

const voice = (name: string, lang = 'en-IN', localService = true) => ({ name, lang, localService }) as SpeechSynthesisVoice;
const names = (list: ReturnType<typeof resolveTeacherVoices>) => list.map((r) => [r.choice.id, r.voice?.name, r.exact]);

describe('what a voice name says', () => {
  it.each([['Samantha', 'female'], ['Veena', 'female'], ['Microsoft Neerja Online', 'female'], ['Google UK English Female', 'female'], ['Rishi', 'male'], ['Daniel', 'male'], ['Google UK English Male', 'male'], ['Prabhat', 'male'], ['Vani', 'female'], ['Valluvar', 'male'], ['Fiona', 'female'], ['Test Voice', 'unknown']])('%s is %s', (name, gender) => {
    expect(genderOf({ name })).toBe(gender);
  });
});

describe('matching the three choices to a device', () => {
  it('gives each choice its own voice when the device has two women’s voices and a man’s', () => {
    const list = resolveTeacherVoices([voice('Rishi'), voice('Veena'), voice('Isha'), voice('Alex', 'en-US')], 'en-IN');
    expect(names(list)).toEqual([['female_a', 'Isha', true], ['female_b', 'Veena', true], ['male_a', 'Rishi', true]]);
    expect(list.every((r) => !r.note)).toBe(true);
  });

  it('says so when there is one woman’s voice and no man’s, and borrows only for what is missing', () => {
    const [a, b, m] = resolveTeacherVoices([voice('Veena')], 'en-IN');
    expect([a.voice?.name, b.voice?.name, m.voice?.name]).toEqual(['Veena', 'Veena', 'Veena']);
    expect([a.exact, b.exact, m.exact]).toEqual([true, false, false]);
    expect(b.note).toContain('only one');
    expect(m.note).toContain('no man’s voice');
    expect(m.choice.pitch).toBeLessThan(a.choice.pitch);
  });

  it('does not pretend: voices of unknown kind are said to be unknown', () => {
    const [a, , m] = resolveTeacherVoices([voice('Test Voice')], 'en-IN');
    expect(a.exact).toBe(false);
    expect(a.note).toContain('No voice here says it is a woman’s');
    expect(m.exact).toBe(false);
  });

  it('uses only voices for the language, preferring ones on the device, and never novelty voices', () => {
    const list = resolveTeacherVoices([voice('Zarvox'), voice('Samantha', 'en-US', false), voice('Fiona', 'en-GB'), voice('Vani', 'ta-IN'), voice('Lekha', 'hi-IN')], 'en-IN');
    expect(names(list).map((n) => n[1])).not.toContain('Zarvox');
    expect(names(list).map((n) => n[1])).not.toContain('Vani');
    expect(list[0].voice?.name).toBe('Fiona');
    expect(resolveTeacherVoices([voice('Vani', 'ta-IN'), voice('Valluvar', 'ta-IN')], 'ta-IN').map((r) => r.voice?.name)).toEqual(['Vani', 'Vani', 'Valluvar']);
  });

  it('keeps remote voices out unless allowed', () => {
    expect(resolveTeacherVoices([voice('Samantha', 'en-US', false)], 'en-IN', { localOnly: true })[0].voice).toBeNull();
    expect(resolveTeacherVoices([voice('Samantha', 'en-US', false)], 'en-IN', { localOnly: false })[0].voice?.name).toBe('Samantha');
  });

  it('reports that the device has no voice at all for the language', () => {
    for (const r of resolveTeacherVoices([voice('Veena')], 'te-IN')) { expect(r.voice).toBeNull(); expect(r.note).toContain('words are shown'); }
    expect(TEACHER_VOICES.map((v) => v.id)).toEqual(['female_a', 'female_b', 'male_a']);
  });
});

class Utterance {
  voice: unknown; lang = ''; rate = 1; pitch = 1;
  onstart: (() => void) | null = null; onend: (() => void) | null = null; onerror: ((e: { error: string }) => void) | null = null; onboundary: (() => void) | null = null;
  constructor(readonly text: string) {}
}
let spoken: Utterance[] = [];
beforeEach(() => {
  spoken = [];
  const synth = { getVoices: () => [voice('Rishi'), voice('Veena'), voice('Isha')], speak: (u: Utterance) => { spoken.push(u); u.onstart?.(); }, cancel: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined };
  vi.stubGlobal('window', { speechSynthesis: synth, SpeechSynthesisUtterance: Utterance });
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
});
afterEach(() => vi.unstubAllGlobals());

describe('what is actually spoken', () => {
  const say = (teacherVoice?: 'female_a' | 'female_b' | 'male_a') => { spoken = []; browserNarrator(1, () => undefined, { language: 'en', teacherVoice }).speak('Hello there.'); return spoken[0]; };
  it('uses the chosen voice, tone and pace for every sentence', () => {
    expect([(say('female_a').voice as SpeechSynthesisVoice).name, say('female_a').pitch, say('female_a').rate]).toEqual(['Isha', 1.05, 0.95]);
    expect([(say('female_b').voice as SpeechSynthesisVoice).name, say('female_b').pitch, say('female_b').rate]).toEqual(['Veena', 1.25, 1.08]);
    expect([(say('male_a').voice as SpeechSynthesisVoice).name, say('male_a').pitch, say('male_a').rate]).toEqual(['Rishi', 0.8, 0.95]);
  });
  it('is unchanged when no choice has been made', () => {
    const utterance = say(undefined);
    expect([utterance.pitch, utterance.rate]).toEqual([1.05, 1]);
  });
});

describe('on a Mac like this one (voices actually listed by its browser)', () => {
  const mac = [voice('Rishi'), voice('Samantha', 'en-US'), voice('Daniel', 'en-GB'), voice('Karen', 'en-AU'), voice('Moira', 'en-IE'), voice('Tessa', 'en-ZA'), voice('Fred', 'en-US'), voice('Ralph', 'en-US'), voice('Vani', 'ta-IN'), voice('Geeta', 'te-IN')];
  it('matches English to Samantha, Karen and Rishi, skipping novelty voices', () => {
    expect(names(resolveTeacherVoices(mac, 'en-IN'))).toEqual([['female_a', 'Samantha', true], ['female_b', 'Karen', true], ['male_a', 'Rishi', true]]);
  });
  it('says plainly that Tamil and Telugu have one woman’s voice and no man’s', () => {
    for (const [tag, name] of [['ta-IN', 'Vani'], ['te-IN', 'Geeta']]) {
      const [a, b, m] = resolveTeacherVoices(mac, tag);
      expect([a.voice?.name, b.voice?.name, m.voice?.name, a.exact, b.exact, m.exact]).toEqual([name, name, name, true, false, false]);
    }
  });
});
