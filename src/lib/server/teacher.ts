/**
 * Which AI teacher answers one student. The parent chooses it with the student's permission:
 * the vendor saved there is the one used, and only if it is set up and approved. Anything
 * else falls back to the server's main teacher, whose own permission check then applies.
 */
import type { AIProvider } from '../ai/types';
import { createBackupProvider, createChain, createProvider, createTeacher, type AppConfig, type ChainLink } from './config';
import { supabaseUserId } from './auth';
import { StorageUnavailable } from './documents';
import { runtime } from './runtime';

export const TEACHERS = ['groq', 'gemini'] as const;
export type TeacherId = (typeof TEACHERS)[number];

/** The teachers a parent can choose between right now. */
export const availableTeachers = (config: AppConfig): TeacherId[] => TEACHERS.filter((id) => config.teachers[id].provider !== null);

export interface Teacher {
  config: AppConfig; provider: AIProvider | null; backup: AIProvider | null;
  /** Providers tried, in order, when the one above cannot answer. Each is still checked for the parent's permission before use. */
  chain: ChainLink[];
}

export async function teacherFor(request: Request, studentRef: string): Promise<Teacher> {
  const { config, consents, ledger } = runtime();
  // With the database down nothing is known to be agreed: the main teacher is used, and its own permission check stops it.
  const record = await consents.get(studentRef).catch((error: unknown) => {
    if (error instanceof StorageUnavailable) return null;
    throw error;
  });
  const owner = (await supabaseUserId(config, request)) ?? undefined;
  const saved = record && (!record.owner || record.owner === owner) ? record.purposes.teaching?.split('+') : undefined;
  // The first teacher saved for the student that is set up wins, so "gemini+groq" means Gemini first, Groq as the free fallback.
  let chosen = saved?.find((id): id is TeacherId => (TEACHERS as readonly string[]).includes(id) && config.teachers[id as TeacherId].provider !== null);
  // Gemini's free allowance is used up for today: the same child, if the parent also allowed Groq, goes to Groq.
  const groqAllowed = Boolean(saved?.includes('groq') && config.teachers.groq.provider !== null);
  if (chosen === 'gemini' && groqAllowed && (await ledger.pause(config.teachers.gemini.identity))) chosen = 'groq';
  if (!chosen || chosen === config.ai.provider) return { config, provider: createProvider(config), backup: createBackupProvider(config), chain: createChain(config) };
  const own = { ...config, ai: config.teachers[chosen] };
  // One controlled fallback: a Gemini child who is also allowed Groq falls back to Groq, never to a paid service.
  const backup = chosen === 'gemini' && groqAllowed ? createTeacher(config, 'groq') : createBackupProvider(own);
  return { config: own, provider: createTeacher(config, chosen), backup, chain: createChain(own, backup ? [backup.id] : []) };
}
