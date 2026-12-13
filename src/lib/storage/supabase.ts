import { asBoard } from '../grades';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { GradeId } from '../grades';
import type { SubjectId } from '../curriculum/types';
import { asLanguage } from '../languages';
import { isCharacterId } from '../characters/registry';
import { MAX_RECORDS, MAX_SESSIONS, mergeProgress, type LearnerRecord, type LearnerStore, type Profile, type ProgressEntry, type ProgressUpdate, type RecordKind, type SessionRecord, type SessionSummary } from './types';

interface Failure { error: { message: string } | null }
function check<T extends Failure>(result: T): T {
  if (result.error) throw new Error(`Cloud storage: ${result.error.message}`);
  return result;
}

type Row = Record<string, unknown>;

const TEACHER_KEY = 'avt:v1:teacher:';
function rememberTeacher(id: string, teacher: Profile['teacher']) {
  try { if (teacher) localStorage.setItem(TEACHER_KEY + id, teacher); } catch { /* private mode */ }
}
function rememberedTeacher(id: string): Profile['teacher'] {
  try { return (localStorage.getItem(TEACHER_KEY + id) as Profile['teacher']) ?? undefined; } catch { return undefined; }
}

const profileFrom = (row: Row): Profile => ({
  id: row.id as string, nickname: row.nickname as string, grade: row.grade as GradeId, language: asLanguage(row.language), curriculum: asBoard(row.curriculum),
  subjects: (row.subjects as SubjectId[]) ?? [], avatar: row.avatar as string, voiceInput: Boolean(row.voice_input), camera: Boolean(row.camera), voice: (row.teacher_voice as Profile['voice']) ?? undefined, teacher: isCharacterId(row.teacher_character) ? row.teacher_character : rememberedTeacher(row.id as string), createdAt: row.created_at as string,
});

const summaryFrom = (row: Row): SessionSummary => ({
  id: row.id as string, profileId: row.student_id as string, title: row.title as string, request: row.request as string,
  topicId: (row.topic_ref as string) ?? undefined, grade: row.grade as GradeId, status: row.status as SessionSummary['status'],
  questions: row.question_count as number, createdAt: row.created_at as string, updatedAt: row.updated_at as string,
});

const SUMMARY_COLUMNS = 'id,student_id,title,request,topic_ref,grade,status,question_count,created_at,updated_at';

/**
 * Stores learning data in Supabase for a signed-in parent. Row Level Security
 * (see supabase/migrations) is what keeps families apart; these queries never
 * rely on the browser to filter other people's data out.
 */
export class SupabaseStore implements LearnerStore {
  readonly kind = 'cloud' as const;
  constructor(private readonly client: SupabaseClient) {}

  async listProfiles() {
    const { data } = check(await this.client.from('students').select('*').order('created_at'));
    return (data ?? []).map(profileFrom);
  }

  async saveProfile(p: Profile) {
    // guardian_id defaults to the signed-in parent in the database.
    const row: Row = {
      id: p.id, nickname: p.nickname, grade: p.grade, language: p.language, curriculum: p.curriculum,
      subjects: p.subjects, avatar: p.avatar, voice_input: p.voiceInput, camera: Boolean(p.camera), teacher_voice: p.voice ?? null, teacher_character: p.teacher ?? null, created_at: p.createdAt,
    };
    const result = await this.client.from('students').upsert(row);
    // A database that has not had the teacher_character migration yet still saves everything
    // else; the chosen teacher is then kept on this device until the migration is applied.
    if (result.error && /teacher_character/.test(result.error.message)) {
      delete row.teacher_character;
      check(await this.client.from('students').upsert(row));
      rememberTeacher(p.id, p.teacher);
      return;
    }
    check(result);
  }

  async deleteProfile(profileId: string) {
    check(await this.client.from('students').delete().eq('id', profileId));
  }

  async listRecords<T extends LearnerRecord>(profileId: string, kind: RecordKind) {
    const { data } = check(await this.client.from('learner_records').select('data').eq('student_id', profileId).eq('kind', kind).order('recorded_at', { ascending: false }).limit(MAX_RECORDS[kind]));
    return (data ?? []).map((row: Row) => row.data as T);
  }

  async saveRecord(profileId: string, kind: RecordKind, record: LearnerRecord) {
    check(await this.client.from('learner_records').upsert({ student_id: profileId, kind, id: record.id, recorded_at: record.at, data: record }));
  }

  async deleteRecord(profileId: string, kind: RecordKind, id: string) {
    check(await this.client.from('learner_records').delete().eq('student_id', profileId).eq('kind', kind).eq('id', id));
  }

  async listSessions(profileId: string) {
    const { data } = check(await this.client.from('teaching_sessions').select(SUMMARY_COLUMNS).eq('student_id', profileId).order('updated_at', { ascending: false }).limit(MAX_SESSIONS));
    return (data ?? []).map(summaryFrom);
  }

  async getSession(profileId: string, sessionId: string) {
    const { data } = check(await this.client.from('teaching_sessions').select(`${SUMMARY_COLUMNS},animation_state(snapshot)`).eq('student_id', profileId).eq('id', sessionId).maybeSingle());
    if (!data) return null;
    const row = data as unknown as Row & { animation_state: { snapshot: SessionRecord['snapshot'] } | { snapshot: SessionRecord['snapshot'] }[] | null };
    const state = Array.isArray(row.animation_state) ? row.animation_state[0] : row.animation_state;
    return state ? { ...summaryFrom(row), snapshot: state.snapshot } : null;
  }

  async saveSession(record: SessionRecord) {
    const owner = { session_id: record.id, student_id: record.profileId };
    check(await this.client.from('teaching_sessions').upsert({
      id: record.id, student_id: record.profileId, title: record.title, request: record.request, topic_ref: record.topicId ?? null,
      grade: record.grade, status: record.status, question_count: record.questions, created_at: record.createdAt, updated_at: record.updatedAt,
    }));
    check(await this.client.from('animation_state').upsert({ ...owner, snapshot: record.snapshot, updated_at: record.updatedAt }));
    const tracks = record.snapshot.tracks.filter((t) => t.steps.length > 0);
    if (!tracks.length) return;
    check(await this.client.from('student_questions').upsert(
      tracks.map((t) => ({ ...owner, track_ref: t.id, kind: t.kind, question: t.request })), { onConflict: 'session_id,track_ref' }));
    check(await this.client.from('explanations').upsert(
      tracks.map((t) => ({ ...owner, track_ref: t.id, source: t.source ?? 'ai', title: t.title, narration: t.steps.map((s) => s.say) })), { onConflict: 'session_id,track_ref' }));
    check(await this.client.from('animation_scenes').upsert(
      tracks.flatMap((t) => t.steps.map((s, i) => ({ ...owner, track_ref: t.id, step_index: i, scene: s }))), { onConflict: 'session_id,track_ref,step_index' }));
  }

  async clearHistory(profileId: string) {
    // Questions, explanations, scenes and state are removed by cascading deletes.
    check(await this.client.from('teaching_sessions').delete().eq('student_id', profileId));
  }

  async pruneHistory(profileId: string, before: string) {
    check(await this.client.from('teaching_sessions').delete().eq('student_id', profileId).lt('updated_at', before));
  }

  async getProgress(profileId: string) {
    const { data } = check(await this.client.from('lesson_progress').select('*').eq('student_id', profileId).order('last_at', { ascending: false }));
    return (data ?? []).map((row: Row): ProgressEntry => ({
      key: row.progress_key as string, title: row.title as string, topicId: (row.topic_ref as string) ?? undefined, subject: (row.subject as SubjectId) ?? undefined,
      explored: row.explored as number, completed: row.completed as number, checksAsked: row.checks_asked as number,
      checksCorrect: row.checks_correct as number, lastAt: row.last_at as string,
    }));
  }

  async recordProgress(profileId: string, update: ProgressUpdate) {
    const existing = (await this.getProgress(profileId)).find((e) => e.key === update.key);
    const m = mergeProgress(existing, update, new Date().toISOString());
    check(await this.client.from('lesson_progress').upsert({
      student_id: profileId, progress_key: m.key, title: m.title, topic_ref: m.topicId ?? null, subject: m.subject ?? null,
      explored: m.explored, completed: m.completed, checks_asked: m.checksAsked, checks_correct: m.checksCorrect, last_at: m.lastAt,
    }, { onConflict: 'student_id,progress_key' }));
  }
}
