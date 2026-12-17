import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { StorageUnavailable, SupabaseDocuments } from './documents';
import { hostOf, isPrivateHost } from '../providers/policy';

/**
 * A parent's or guardian's agreement to send one child's words or voice to a
 * named provider, and the log of when it was used. No question text, answer or
 * recording is ever written here.
 *
 * This records a declaration by someone who knows the family code or is signed
 * in. It does not check identity or age, so on its own it is not the verifiable
 * consent that India's Digital Personal Data Protection Rules ask for.
 */
export const PURPOSES = ['teaching', 'speech_to_text', 'text_to_speech', 'tests', 'materials', 'written_work'] as const;
export type Purpose = (typeof PURPOSES)[number];

/** Change this when what is sent, or to whom, is described differently: agreement is then asked again. */
export const NOTICE_VERSION = '2026-12-01';

/** The 2025 Rules ask for processing logs to be kept for at least a year. */
export const MIN_RETENTION_DAYS = 365;

/** Whether using this provider moves a child's data off the operator's own machines. */
export function needsConsent(vendor: string, baseURL?: string): boolean {
  if (vendor === 'mock') return false;
  if (vendor === 'openai-compatible') return !isPrivateHost(hostOf(baseURL));
  return true;
}

export interface ConsentRecord {
  studentRef: string;
  /** The provider agreed to for each purpose; two are joined by "+" when there is a backup. */
  purposes: Partial<Record<Purpose, string>>;
  relationship: 'parent' | 'guardian';
  method: 'account' | 'access-code' | 'local-development';
  noticeVersion: string;
  grantedAt: string;
  /** The signed-in parent, so another account cannot rely on or replace this agreement. */
  owner?: string;
}

export interface ConsentEvent {
  at: string;
  event: 'granted' | 'withdrawn' | 'used';
  studentRef: string;
  purpose?: Purpose;
  vendor?: string;
  purposes?: ConsentRecord['purposes'];
  /** Uses are counted per child, purpose, provider and day. */
  count?: number;
}

interface Data { records: Record<string, ConsentRecord>; events: ConsentEvent[] }

export class ConsentStore {
  private queue: Promise<unknown> = Promise.resolve();
  private readonly days: number;

  /** With a database, records are kept there (many server instances, no durable disk); otherwise in a file in the data folder. */
  constructor(private readonly directory: string, retentionDays = MIN_RETENTION_DAYS, private readonly now: () => Date = () => new Date(), private readonly database?: SupabaseDocuments | { unavailable: string }) {
    this.days = Math.max(MIN_RETENTION_DAYS, retentionDays);
  }

  private get file() { return path.join(this.directory, 'consent.json'); }

  private async load(): Promise<Data> {
    try {
      return JSON.parse(await readFile(/* turbopackIgnore: true */ this.file, 'utf8')) as Data;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { records: {}, events: [] };
      // Without readable records, nothing may be assumed to have been agreed.
      throw new Error(`Consent records at ${this.file} could not be read.`);
    }
  }

  private locked<T>(work: (data: Data) => T, write: boolean): Promise<T> {
    const run = this.queue.then(async () => {
      if (this.database && 'unavailable' in this.database) throw new StorageUnavailable(undefined, this.database.unavailable);
      if (this.database) {
        return this.database.transact<Data, T>('consent', 'records', () => ({ records: {}, events: [] }), (data) => {
          const result = work(data);
          if (write) { const oldest = new Date(this.now().getTime() - this.days * 86_400_000).toISOString(); data.events = data.events.filter((e) => e.at >= oldest); }
          return result;
        }, write);
      }
      const data = await this.load();
      const result = work(data);
      if (write) {
        const oldest = new Date(this.now().getTime() - this.days * 86_400_000).toISOString();
        data.events = data.events.filter((e) => e.at >= oldest);
        await mkdir(/* turbopackIgnore: true */ this.directory, { recursive: true });
        const temporary = `${this.file}.${process.pid}.tmp`;
        await writeFile(temporary, JSON.stringify(data), { encoding: 'utf8', mode: 0o600 });
        await rename(temporary, this.file);
      }
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  get(studentRef: string): Promise<ConsentRecord | null> {
    return this.locked((data) => data.records[studentRef] ?? null, false);
  }

  grant(input: Omit<ConsentRecord, 'grantedAt' | 'noticeVersion'>): Promise<ConsentRecord> {
    return this.locked((data) => {
      const at = this.now().toISOString();
      const record = { ...input, noticeVersion: NOTICE_VERSION, grantedAt: at };
      data.records[input.studentRef] = record;
      data.events.push({ at, event: 'granted', studentRef: input.studentRef, purposes: input.purposes });
      return record;
    }, true);
  }

  withdraw(studentRef: string): Promise<boolean> {
    return this.locked((data) => {
      if (!data.records[studentRef]) return false;
      delete data.records[studentRef];
      data.events.push({ at: this.now().toISOString(), event: 'withdrawn', studentRef });
      return true;
    }, true);
  }

  /** Whether an already-read record covers this use: lets a caller check many uses with one read. */
  covers(record: ConsentRecord | null | undefined, purpose: Purpose, vendor: string, owner?: string): boolean {
    if (!record || record.noticeVersion !== NOTICE_VERSION) return false;
    if (record.owner && record.owner !== owner) return false;
    return record.purposes[purpose]?.split('+').includes(vendor) ?? false;
  }

  allows(studentRef: string, purpose: Purpose, vendor: string, owner?: string): Promise<boolean> {
    return this.locked((data) => this.covers(data.records[studentRef], purpose, vendor, owner), false);
  }

  /** Notes that something was sent, for the processing log. */
  used(studentRef: string, purpose: Purpose, vendor: string): Promise<void> {
    return this.locked((data) => {
      const at = this.now().toISOString();
      const today = data.events.find((e) => e.event === 'used' && e.studentRef === studentRef && e.purpose === purpose && e.vendor === vendor && e.at.slice(0, 10) === at.slice(0, 10));
      if (today) today.count = (today.count ?? 1) + 1;
      else data.events.push({ at, event: 'used', studentRef, purpose, vendor, count: 1 });
    }, true);
  }

  /** How many children have agreed to each provider for one purpose, for the administrator. Names no child. */
  countFor(purpose: Purpose): Promise<Record<string, number>> {
    return this.locked((data) => {
      const counts: Record<string, number> = {};
      for (const record of Object.values(data.records)) {
        if (record.noticeVersion !== NOTICE_VERSION) continue;
        for (const vendor of record.purposes[purpose]?.split('+') ?? []) counts[vendor] = (counts[vendor] ?? 0) + 1;
      }
      return counts;
    }, false);
  }

  events(): Promise<ConsentEvent[]> {
    return this.locked((data) => data.events, false);
  }
}
