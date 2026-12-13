import { describe, expect, it } from 'vitest';
import { LocalStore } from '@/lib/storage/local';
import { checkStudentPin, hasStudentPin, isStudentPin, resetStudentPin, setStudentPin, sameStudent } from '@/lib/client/student-pin';
import type { Profile } from '@/lib/storage/types';

function memory() {
  const data = new Map<string, string>();
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
}
const child = 'child-000001';
const at = (seconds: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, seconds));

describe('a student PIN', () => {
  it('is exactly five digits', () => {
    for (const good of ['12345', 'a', 'my dog Tiger!', 'தமிழ்']) expect(isStudentPin(good)).toBe(true);
    for (const bad of ['', 'x'.repeat(201)]) expect(isStudentPin(bad)).toBe(false);
  });

  it('is kept only as a salted hash', async () => {
    const storage = memory();
    const store = new LocalStore(storage);
    await setStudentPin(store, child, '48213');
    expect([...storage.data.values()].join(' ')).not.toContain('48213');
    expect(await hasStudentPin(store, child)).toBe(true);
    await setStudentPin(store, 'child-000002', '48213');
    const hashes = [...storage.data.values()].map((v) => (JSON.parse(v) as { hash: string }[])[0].hash);
    expect(new Set(hashes).size).toBe(2);
  });

  it('opens only the student it belongs to', async () => {
    const store = new LocalStore(memory());
    await setStudentPin(store, child, '48213');
    await setStudentPin(store, 'child-000002', '90817');
    expect(await checkStudentPin(store, child, '48213')).toEqual({ ok: true });
    expect(await checkStudentPin(store, child, '90817')).toMatchObject({ ok: false, reason: 'wrong' });
  });

  it('locks after five wrong tries, even for the right PIN, and the lock survives a reload', async () => {
    const storage = memory();
    const store = new LocalStore(storage);
    await setStudentPin(store, child, '48213');
    for (let i = 1; i <= 4; i++) expect(await checkStudentPin(store, child, '00000', at(i))).toEqual({ ok: false, reason: 'wrong', left: 5 - i });
    expect(await checkStudentPin(store, child, '00000', at(5))).toMatchObject({ ok: false, reason: 'locked' });
    const reloaded = new LocalStore(storage);
    expect(await checkStudentPin(reloaded, child, '48213', at(30))).toMatchObject({ ok: false, reason: 'locked' });
    expect(await checkStudentPin(reloaded, child, '48213', at(66))).toEqual({ ok: true });
  });

  it('waits longer after each further round of wrong tries', async () => {
    const store = new LocalStore(memory());
    await setStudentPin(store, child, '48213');
    for (let i = 1; i <= 5; i++) await checkStudentPin(store, child, '00000', at(i));
    let last;
    for (let i = 1; i <= 5; i++) last = await checkStudentPin(store, child, '00000', at(100 + i));
    expect(last).toMatchObject({ ok: false, reason: 'locked' });
    expect((last as { until: number }).until - at(105).getTime()).toBe(120_000);
  });

  it('can be removed by a parent, and goes when the student is deleted', async () => {
    const storage = memory();
    const store = new LocalStore(storage);
    await setStudentPin(store, child, '48213');
    await resetStudentPin(store, child);
    expect(await hasStudentPin(store, child)).toBe(false);
    expect(await checkStudentPin(store, child, '48213')).toEqual({ ok: false, reason: 'unset' });
    await setStudentPin(store, child, '48213');
    await store.deleteProfile(child);
    expect(await hasStudentPin(store, child)).toBe(false);
  });
});

describe('one profile per student', () => {
  const profiles = [{ id: 'a', nickname: 'Asha' }] as Profile[];
  it('finds an existing student by name, however it is typed', () => {
    expect(sameStudent(profiles, '  asha ')?.id).toBe('a');
    expect(sameStudent(profiles, 'Ravi')).toBeUndefined();
    expect(sameStudent(profiles, 'Asha', 'a')).toBeUndefined();
  });
});
