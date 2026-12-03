import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { asCharacter, CHARACTER_IDS, CHARACTERS, DEFAULT_CHARACTER, isCharacterId } from '@/lib/characters/registry';
import { armAngle } from '@/components/characters/CharacterFigure';
import { FIGURES, SHOULDER } from '@/components/characters/figures';
import { onSpeechWord, speechWord } from '@/lib/speech/pulse';
import { asTeacher } from '@/lib/ui-text';
import { SupabaseStore } from '@/lib/storage/supabase';
import type { Profile } from '@/lib/storage/types';

describe('cartoon teachers', () => {
  it('has exactly five, with stable ids, a drawing, a shoulder and a theme each', () => {
    expect(CHARACTER_IDS).toEqual(['pip', 'momo', 'astra', 'fern', 'cosmo']);
    const css = readFileSync('src/app/globals.css', 'utf8');
    const migration = readFileSync('supabase/migrations/20261205000000_teacher_character.sql', 'utf8');
    for (const id of CHARACTER_IDS) {
      expect(CHARACTERS[id].id).toBe(id);
      expect(typeof FIGURES[id]).toBe('function');
      expect(SHOULDER[id]).toHaveLength(2);
      expect(css).toContain(`[data-theme="${id}"]`);
      expect(migration).toContain(`'${id}'`);
    }
    expect(new Set(CHARACTER_IDS.map((id) => CHARACTERS[id].name)).size).toBe(5);
  });

  it('falls back to Pip for students without a choice or with an unknown one', () => {
    expect(asCharacter(undefined)).toBe(DEFAULT_CHARACTER);
    expect(asCharacter('mickey')).toBe('pip');
    expect(asCharacter('fern')).toBe('fern');
    expect(isCharacterId('cosmo')).toBe(true);
    expect(isCharacterId('')).toBe(false);
  });

  it('never points across its own face or below the shoulder', () => {
    expect(armAngle(0)).toBe(-90); // straight right
    expect(armAngle(-90)).toBe(-172); // straight up is clamped just short of vertical
    expect(armAngle(80)).toBe(-28); // far below: kept out to the side
    expect(armAngle(-170)).toBe(-172);
  });

  it('puts the chosen teacher in place of Nebula in every language', () => {
    expect(asTeacher('Nebula is speaking', 'Momo')).toBe('Momo is speaking');
    expect(asTeacher('நெபுலா பேசுகிறது', 'Momo')).toBe('Momo பேசுகிறது');
    expect(asTeacher('నెబ్యులా వింటోంది', 'Fern')).toBe('Fern వింటోంది');
  });

  it('passes word beats from the voice to listeners, and stops when removed', () => {
    const heard = vi.fn();
    const stop = onSpeechWord(heard);
    speechWord();
    stop();
    speechWord();
    expect(heard).toHaveBeenCalledTimes(1);
  });
});

describe('the chosen teacher in cloud storage', () => {
  const profile: Profile = { id: 'a1', nickname: 'Asha', grade: 'c1', language: 'en', curriculum: 'cbse-ncert', subjects: ['maths'], avatar: '🦚', voiceInput: false, teacher: 'astra', createdAt: '2026-12-01T00:00:00Z' };
  const client = (results: { error: { message: string } | null }[], rows: unknown[] = []) => {
    const sent: Record<string, unknown>[] = [];
    return {
      sent,
      from: () => ({
        upsert: async (row: Record<string, unknown>) => { sent.push({ ...row }); return results.shift() ?? { error: null }; },
        select: () => ({ order: async () => ({ data: rows, error: null }) }),
      }),
    };
  };

  it('saves and reads it in its own column', async () => {
    const fake = client([{ error: null }], [{ id: 'a1', nickname: 'Asha', grade: 'c1', language: 'en', subjects: ['maths'], avatar: '🦚', teacher_character: 'astra', created_at: '2026-12-01T00:00:00Z' }]);
    const store = new SupabaseStore(fake as never);
    await store.saveProfile(profile);
    expect(fake.sent[0].teacher_character).toBe('astra');
    expect((await store.listProfiles())[0].teacher).toBe('astra');
  });

  it('still saves everything else on a database without the new column', async () => {
    const memory = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => memory.set(k, v) });
    const fake = client([{ error: { message: "Could not find the 'teacher_character' column of 'students'" } }, { error: null }], [{ id: 'a1', nickname: 'Asha', grade: 'c1', language: 'en', subjects: ['maths'], avatar: '🦚', created_at: '2026-12-01T00:00:00Z' }]);
    const store = new SupabaseStore(fake as never);
    await store.saveProfile(profile);
    expect(fake.sent).toHaveLength(2);
    expect(fake.sent[1]).not.toHaveProperty('teacher_character');
    expect(fake.sent[1].nickname).toBe('Asha');
    expect((await store.listProfiles())[0].teacher).toBe('astra');
    vi.unstubAllGlobals();
  });
});
