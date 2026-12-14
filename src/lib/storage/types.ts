import type { BoardId } from '../grades';
import type { GradeId } from '../grades';
import type { SubjectId } from '../curriculum/types';
import type { Snapshot } from '../classroom/types';
import type { LanguageId } from '../languages';

/** Deliberately small: a nickname and a class are all the service needs. */
export interface Profile {
  id: string;
  nickname: string;
  grade: GradeId;
  language: LanguageId;
  curriculum: BoardId;
  subjects: SubjectId[];
  avatar: string;
  /** A parent or guardian allowed the microphone for this child. */
  voiceInput: boolean;
  /** A parent or guardian allowed the camera, for checking written work and for hand control. */
  camera?: boolean;
  /** Which of the teacher's three voices this student chose. Automatic when absent. */
  voice?: 'female_a' | 'female_b' | 'male_a';
  /** The cartoon teacher this student chose. Absent for students set up before teachers could be chosen: they are asked once. */
  teacher?: 'pip' | 'momo' | 'astra' | 'fern' | 'cosmo';
  createdAt: string;
}

export interface SessionSummary {
  id: string;
  profileId: string;
  title: string;
  request: string;
  topicId?: string;
  grade: GradeId;
  status: 'in-progress' | 'completed';
  questions: number;
  createdAt: string;
  updatedAt: string;
}

export interface SessionRecord extends SessionSummary { snapshot: Snapshot }

export interface ProgressEntry {
  key: string;
  title: string;
  topicId?: string;
  subject?: SubjectId;
  explored: number;
  completed: number;
  checksAsked: number;
  checksCorrect: number;
  lastAt: string;
}

export type ProgressUpdate = Pick<ProgressEntry, 'key' | 'title' | 'topicId' | 'subject'> &
  Partial<Pick<ProgressEntry, 'explored' | 'completed' | 'checksAsked' | 'checksCorrect'>>;

/** Other things kept about one student. A "pin" record holds a hash, never the PIN. */
export const RECORD_KINDS = ['pin', 'test', 'work'] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];
export interface LearnerRecord { id: string; at: string }
/** How many of each are kept per student; the oldest make room. */
export const MAX_RECORDS: Record<RecordKind, number> = { pin: 1, test: 100, work: 50 };

export interface LearnerStore {
  readonly kind: 'device' | 'cloud';
  listProfiles(): Promise<Profile[]>;
  saveProfile(profile: Profile): Promise<void>;
  /** Removes the child and everything recorded about them. */
  deleteProfile(profileId: string): Promise<void>;
  listSessions(profileId: string): Promise<SessionSummary[]>;
  getSession(profileId: string, sessionId: string): Promise<SessionRecord | null>;
  saveSession(record: SessionRecord): Promise<void>;
  clearHistory(profileId: string): Promise<void>;
  /** Removes lessons last changed before the given moment. */
  pruneHistory(profileId: string, before: string): Promise<void>;
  getProgress(profileId: string): Promise<ProgressEntry[]>;
  recordProgress(profileId: string, update: ProgressUpdate): Promise<void>;
  /** Newest first. */
  listRecords<T extends LearnerRecord>(profileId: string, kind: RecordKind): Promise<T[]>;
  /** Adds the record, or replaces the one with the same id. */
  saveRecord(profileId: string, kind: RecordKind, record: LearnerRecord): Promise<void>;
  deleteRecord(profileId: string, kind: RecordKind, id: string): Promise<void>;
}

export const MAX_SESSIONS = 30;

export function mergeProgress(existing: ProgressEntry | undefined, update: ProgressUpdate, now: string): ProgressEntry {
  return {
    key: update.key,
    title: update.title,
    topicId: update.topicId ?? existing?.topicId,
    subject: update.subject ?? existing?.subject,
    explored: (existing?.explored ?? 0) + (update.explored ?? 0),
    completed: (existing?.completed ?? 0) + (update.completed ?? 0),
    checksAsked: (existing?.checksAsked ?? 0) + (update.checksAsked ?? 0),
    checksCorrect: (existing?.checksCorrect ?? 0) + (update.checksCorrect ?? 0),
    lastAt: now,
  };
}
