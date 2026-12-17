/**
 * Skill Card: a student's anti-fake résumé. It carries a unique Skill Bank ID. Everything on it was recorded by
 * Nebula itself (server-marked course exams, the Nebula Score, projects the student shared), never typed in by
 * the student. Anyone with the ID can look it up, but only when the student made it public and a parent has
 * switched listing on. The public view has no username, no school and no contact details.
 */
import { randomBytes } from 'node:crypto';
import type { Certificate, Project } from './club';

/** 32 letters and digits with no 0, 1, I, L, O, U: easy to read out and hard to mistype. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ'.slice(0, 30);
export const SKILL_ID = /^SB-[2-9A-HJKMNP-TV-Z]{4}-[2-9A-HJKMNP-TV-Z]{4}$/;

export function makeSkillId(random: (n: number) => Uint8Array = (n) => randomBytes(n)): string {
  const bytes = random(8);
  const chars = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]);
  return `SB-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}`;
}

/** Whatever a person types for an ID, tidied: lower case, spaces and missing dashes allowed. */
export function normaliseSkillId(text: string): string | null {
  const raw = text.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const body = raw.startsWith('SB') ? raw.slice(2) : raw;
  if (body.length !== 8) return null;
  const id = `SB-${body.slice(0, 4)}-${body.slice(4)}`;
  return SKILL_ID.test(id) ? id : null;
}

/** The index key under which an ID is found. Contains no dash, so it is never mistaken for a chat. */
export const skillKey = (id: string) => `skill_${id.replace(/-/g, '').toLowerCase()}`;

export interface SkillCard {
  id: string;
  level: string;
  score: number;
  skills: string[];
  certificates: { id: string; title: string; right: number; total: number; at: string }[];
  projects: { title: string; language: string }[];
  streak: number;
  lessons: number;
  /** Plain words on where the facts come from, so a reader knows what was and was not checked. */
  basis: string;
}

export const SKILL_BASIS = 'Certificates are marked by Nebula’s own server when the student sat the exam; scores and streaks are counted by Nebula. Projects are shared by the student and are not graded.';

export function buildSkillCard(id: string, m: { skills: string[]; certificates: Certificate[]; streak: number; lessons: number }, score: number, level: string, projects: Project[]): SkillCard {
  return {
    id, level, score, skills: m.skills, streak: m.streak, lessons: m.lessons,
    certificates: m.certificates.map((c) => ({ id: c.id, title: c.title, right: c.right, total: c.total, at: c.at })),
    projects: projects.map((p) => ({ title: p.title, language: p.language })), basis: SKILL_BASIS,
  };
}
