'use client';

import { asBoard, asClass, type GradeId } from '../grades';
import { CURRICULUM } from '../curriculum';
import type { InstitutionView } from '../institution';
import type { LearnerStore, Profile } from '../storage/types';
import { setStudentPin, hasStudentPin } from './student-pin';

/**
 * One login for a school student. The school's session (the server cookie) proves who they are; this joins it to a
 * My Study Room profile on the same device, so the student can move between School and My Study Room without
 * logging in again. The profile only holds learning preferences: the official class stays in the school's record.
 */
const KEY = 'nebula:school-link';
export interface SchoolLink { profileId: string; institution: string; personId: string }

export const readSchoolLink = (): SchoolLink | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } };
const writeSchoolLink = (link: SchoolLink) => { try { localStorage.setItem(KEY, JSON.stringify(link)); } catch { /* private mode */ } };
export const clearSchoolLink = () => { try { localStorage.removeItem(KEY); } catch { /* private mode */ } };

/** "8-A" is Class 8. Anything else becomes the nearest class the Study Room offers. */
export function gradeOfClass(className?: string): GradeId {
  const n = Number(/(\d{1,2})/.exec(className ?? '')?.[1]);
  return asClass(n >= 1 && n <= 12 ? `c${n}` : 'c1');
}

async function idFor(institution: string, personId: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`school|${institution}|${personId}`))).slice(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40; bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** The Study Room profile of this school student on this device, made the first time. Returns its id. */
export async function studyRoomProfile(store: LearnerStore, view: InstitutionView, save: (p: Profile) => Promise<void>): Promise<string> {
  const { me, institution } = view;
  const id = await idFor(institution.code, me.id);
  const grade = gradeOfClass(me.className);
  const existing = (await store.listProfiles()).find((p) => p.id === id);
  // The class always follows the school's record, so a change made by the school administrator is picked up here.
  if (!existing || existing.grade !== grade) {
    await save({
      id, nickname: me.name.split(/\s+/)[0].slice(0, 24) || 'Student', grade, language: existing?.language ?? 'en', curriculum: existing?.curriculum ?? asBoard(undefined),
      subjects: existing && existing.grade === grade ? existing.subjects : CURRICULUM[grade].subjects.map((s) => s.id), avatar: existing?.avatar ?? '🎓', voiceInput: existing?.voiceInput ?? false,
      camera: existing?.camera, voice: existing?.voice, teacher: existing?.teacher ?? 'pip', createdAt: existing?.createdAt ?? new Date().toISOString(),
    });
  }
  // A password nobody knows: the profile is opened through the school login, not by typing its nickname.
  if (!(await hasStudentPin(store, id))) await setStudentPin(store, id, Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join(''));
  writeSchoolLink({ profileId: id, institution: institution.code, personId: me.id });
  return id;
}
