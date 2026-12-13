/** The try-it-first student: no username or password, and no Campus. */
import { CURRICULUM } from '../curriculum';
import { asBoard } from '../grades';
import type { Profile } from '../storage/types';

export const DEMO_NAME = 'Demo';
export const isDemo = (profile: Profile | null | undefined) => profile?.nickname === DEMO_NAME;

export const demoProfile = (): Profile => ({
  id: crypto.randomUUID(), nickname: DEMO_NAME, grade: 'c6', language: 'en', curriculum: asBoard(undefined),
  subjects: CURRICULUM.c6.subjects.map((s) => s.id), avatar: '🚀', voiceInput: false, teacher: 'pip', createdAt: new Date().toISOString(),
});
