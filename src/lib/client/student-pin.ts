/**
 * A student's five digit PIN, so brothers and sisters sharing a device open their
 * own lessons. Only a salted hash is kept, with the count of wrong tries, in the
 * same place as the student's lessons. Like the parent PIN it keeps children out of
 * each other's work; it is not protection from someone using developer tools.
 */
import type { LearnerRecord, LearnerStore, Profile } from '../storage/types';
import { derive } from './pin';

/** A student's password: whatever they like. It only has to be there. */
export const isStudentPin = (password: string) => password.length >= 1 && password.length <= 200;

interface PinRecord extends LearnerRecord { salt: number[]; hash: string; fails: number; lockouts: number; lockedUntil: number }

const TRIES = 5;
const FIRST_WAIT_MS = 60_000;
const LONGEST_WAIT_MS = 15 * 60_000;

const read = async (store: LearnerStore, profileId: string) => (await store.listRecords<PinRecord>(profileId, 'pin'))[0];

export const hasStudentPin = async (store: LearnerStore, profileId: string) => Boolean(await read(store, profileId));

export async function setStudentPin(store: LearnerStore, profileId: string, pin: string) {
  if (!isStudentPin(pin)) throw new Error('A student password cannot be empty.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const record: PinRecord = { id: 'pin', at: new Date().toISOString(), salt: Array.from(salt), hash: await derive(pin, salt), fails: 0, lockouts: 0, lockedUntil: 0 };
  await store.saveRecord(profileId, 'pin', record);
}

export const resetStudentPin = (store: LearnerStore, profileId: string) => store.deleteRecord(profileId, 'pin', 'pin');

export type PinCheck =
  | { ok: true }
  | { ok: false; reason: 'unset' }
  | { ok: false; reason: 'wrong'; left: number }
  | { ok: false; reason: 'locked'; until: number };

export async function checkStudentPin(store: LearnerStore, profileId: string, pin: string, now = new Date()): Promise<PinCheck> {
  const saved = await read(store, profileId);
  if (!saved) return { ok: false, reason: 'unset' };
  if (saved.lockedUntil > now.getTime()) return { ok: false, reason: 'locked', until: saved.lockedUntil };
  if ((await derive(pin, new Uint8Array(saved.salt))) === saved.hash) {
    if (saved.fails || saved.lockouts) await store.saveRecord(profileId, 'pin', { ...saved, fails: 0, lockouts: 0, lockedUntil: 0 } as PinRecord);
    return { ok: true };
  }
  const fails = saved.fails + 1;
  if (fails < TRIES) {
    await store.saveRecord(profileId, 'pin', { ...saved, fails, lockedUntil: 0 } as PinRecord);
    return { ok: false, reason: 'wrong', left: TRIES - fails };
  }
  const until = now.getTime() + Math.min(LONGEST_WAIT_MS, FIRST_WAIT_MS * 2 ** saved.lockouts);
  await store.saveRecord(profileId, 'pin', { ...saved, fails: 0, lockouts: saved.lockouts + 1, lockedUntil: until } as PinRecord);
  return { ok: false, reason: 'locked', until };
}

/** A student already set up under this name, so a second profile is not made for them. */
export function sameStudent(profiles: Profile[], nickname: string, ignoreId?: string): Profile | undefined {
  const tidy = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();
  return profiles.find((p) => p.id !== ignoreId && tidy(p.nickname) === tidy(nickname));
}
