import { MAX_RECORDS, MAX_SESSIONS, mergeProgress, RECORD_KINDS, type LearnerRecord, type LearnerStore, type Profile, type ProgressEntry, type ProgressUpdate, type RecordKind, type SessionRecord, type SessionSummary } from './types';

type KeyValue = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const PROFILES = 'avt:v1:profiles';
const indexKey = (profileId: string) => `avt:v1:p:${profileId}:sessions`;
const sessionKey = (profileId: string, id: string) => `avt:v1:p:${profileId}:session:${id}`;
const progressKey = (profileId: string) => `avt:v1:p:${profileId}:progress`;
const recordsKey = (profileId: string, kind: RecordKind) => `avt:v1:p:${profileId}:records:${kind}`;

/**
 * Keeps everything in this browser. Nothing about the child leaves the device
 * except the question being answered. Every key is scoped to one profile, so
 * children sharing a device never see each other's lessons.
 */
export class LocalStore implements LearnerStore {
  readonly kind = 'device' as const;
  constructor(private readonly storage: KeyValue) {}

  private read<T>(key: string, fallback: T): T {
    try {
      const raw = this.storage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  private write(key: string, value: unknown) {
    this.storage.setItem(key, JSON.stringify(value));
  }

  async listProfiles() { return this.read<Profile[]>(PROFILES, []); }

  async saveProfile(profile: Profile) {
    const others = (await this.listProfiles()).filter((p) => p.id !== profile.id);
    this.write(PROFILES, [...others, profile].sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
  }

  async deleteProfile(profileId: string) {
    await this.clearHistory(profileId);
    this.storage.removeItem(progressKey(profileId));
    for (const kind of RECORD_KINDS) this.storage.removeItem(recordsKey(profileId, kind));
    this.write(PROFILES, (await this.listProfiles()).filter((p) => p.id !== profileId));
  }

  async listSessions(profileId: string) { return this.read<SessionSummary[]>(indexKey(profileId), []); }

  async getSession(profileId: string, sessionId: string) {
    const record = this.read<SessionRecord | null>(sessionKey(profileId, sessionId), null);
    return record?.profileId === profileId ? record : null;
  }

  async saveSession(record: SessionRecord) {
    const { snapshot: _snapshot, ...summary } = record;
    void _snapshot;
    let index = [summary, ...(await this.listSessions(record.profileId)).filter((s) => s.id !== record.id)]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const drop = (entries: SessionSummary[]) => entries.forEach((s) => this.storage.removeItem(sessionKey(record.profileId, s.id)));
    drop(index.slice(MAX_SESSIONS));
    index = index.slice(0, MAX_SESSIONS);
    // When the browser's storage is full, the oldest lessons make room.
    for (;;) {
      try {
        this.write(sessionKey(record.profileId, record.id), record);
        this.write(indexKey(record.profileId), index);
        return;
      } catch (error) {
        const oldest = [...index].reverse().find((s) => s.id !== record.id);
        if (!oldest) throw error;
        drop([oldest]);
        index = index.filter((s) => s.id !== oldest.id);
      }
    }
  }

  async clearHistory(profileId: string) {
    for (const session of await this.listSessions(profileId)) this.storage.removeItem(sessionKey(profileId, session.id));
    this.storage.removeItem(indexKey(profileId));
  }

  async pruneHistory(profileId: string, before: string) {
    const sessions = await this.listSessions(profileId);
    const old = sessions.filter((s) => s.updatedAt < before);
    if (!old.length) return;
    for (const session of old) this.storage.removeItem(sessionKey(profileId, session.id));
    this.write(indexKey(profileId), sessions.filter((s) => s.updatedAt >= before));
  }

  async listRecords<T extends LearnerRecord>(profileId: string, kind: RecordKind) { return this.read<T[]>(recordsKey(profileId, kind), []); }

  async saveRecord(profileId: string, kind: RecordKind, record: LearnerRecord) {
    const others = (await this.listRecords(profileId, kind)).filter((r) => r.id !== record.id);
    this.write(recordsKey(profileId, kind), [record, ...others].sort((a, b) => b.at.localeCompare(a.at)).slice(0, MAX_RECORDS[kind]));
  }

  async deleteRecord(profileId: string, kind: RecordKind, id: string) {
    this.write(recordsKey(profileId, kind), (await this.listRecords(profileId, kind)).filter((r) => r.id !== id));
  }

  async getProgress(profileId: string) { return this.read<ProgressEntry[]>(progressKey(profileId), []); }

  async recordProgress(profileId: string, update: ProgressUpdate) {
    const entries = await this.getProgress(profileId);
    const merged = mergeProgress(entries.find((e) => e.key === update.key), update, new Date().toISOString());
    this.write(progressKey(profileId), [merged, ...entries.filter((e) => e.key !== update.key)]);
  }
}
