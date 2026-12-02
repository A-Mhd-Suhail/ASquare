/**
 * Which AI teacher answers one student. The parent chooses it with the student's permission:
 * the vendor saved there is the one used, and only if it is set up and approved. Anything
 * else falls back to the server's main teacher, whose own permission check then applies.
 */
import type { AIProvider } from '../ai/types';
import { createBackupProvider, createProvider, createTeacher, type AppConfig } from './config';
import { supabaseUserId } from './auth';
import { runtime } from './runtime';

export const TEACHERS = ['groq', 'gemini'] as const;
export type TeacherId = (typeof TEACHERS)[number];

/** The teachers a parent can choose between right now. */
export const availableTeachers = (config: AppConfig): TeacherId[] => TEACHERS.filter((id) => config.teachers[id].provider !== null);

export interface Teacher { config: AppConfig; provider: AIProvider | null; backup: AIProvider | null }

export async function teacherFor(request: Request, studentRef: string): Promise<Teacher> {
  const { config, consents } = runtime();
  const record = await consents.get(studentRef);
  const owner = (await supabaseUserId(config, request)) ?? undefined;
  const saved = record && (!record.owner || record.owner === owner) ? record.purposes.teaching?.split('+') : undefined;
  const chosen = TEACHERS.find((id) => saved?.includes(id) && config.teachers[id].provider !== null);
  if (!chosen || chosen === config.ai.provider) return { config, provider: createProvider(config), backup: createBackupProvider(config) };
  const own = { ...config, ai: config.teachers[chosen] };
  return { config: own, provider: createTeacher(config, chosen), backup: createBackupProvider(own) };
}
