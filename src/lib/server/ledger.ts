import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { SupabaseDocuments } from './documents';
import path from 'node:path';
import type { Limits, Pricing } from './config';
import type { Allowance } from '../ai/types';

export type UsageKind = 'ai' | 'builtin' | 'stt' | 'tts';

export interface DayUsage {
  requests: number;
  aiRequests: number;
  builtinRequests: number;
  inputTokens: number;
  outputTokens: number;
  voiceInputTokens?: number;
  voiceOutputTokens?: number;
  sttSeconds: number;
  ttsChars: number;
  costUsd: number;
  /** Estimated cost of each kind of service. Absent for days recorded by earlier versions. */
  costs?: Partial<Record<ServiceKind, number>>;
  errors: number;
  /** Requests refused because every turn for a service was taken. */
  turnedAway?: Partial<Record<ServiceKind, number>>;
  byStudent: Record<string, number>;
  bySession: Record<string, number>;
}

export type ServiceKind = Exclude<UsageKind, 'builtin'>;

/** How long recent successful calls took, in milliseconds. */
export interface Latency { count: number; typical: number; slow: number; worst: number; firstTypical?: number; firstSlow?: number }

const SAMPLES = 500;

function summariseTimes(samples: { total: number; first?: number }[] | undefined): Latency | null {
  if (!samples?.length) return null;
  const sorted = (values: number[]) => values.sort((a, b) => a - b);
  // Nearest rank: the value that this share of calls were no slower than.
  const at = (values: number[], share: number) => values[Math.max(0, Math.ceil(values.length * share) - 1)];
  const total = sorted(samples.map((s) => s.total));
  const first = sorted(samples.flatMap((s) => (s.first === undefined ? [] : [s.first])));
  return {
    count: total.length, typical: at(total, 0.5), slow: at(total, 0.95), worst: total[total.length - 1],
    ...(first.length ? { firstTypical: at(first, 0.5), firstSlow: at(first, 0.95) } : {}),
  };
}

export interface UsageRecord {
  at: string;
  kind: UsageKind;
  studentRef: string;
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  sttSeconds?: number;
  ttsChars?: number;
  costUsd: number;
  ok: boolean;
  firstTokenMs?: number;
  totalMs?: number;
}

/** Calls to the AI service, grouped by the day on which Google resets quotas (Pacific time). */
export interface ProviderDay {
  calls: number;
  inputTokens: number;
  outputTokens: number;
  rateLimited: number;
  quotaExhausted: number;
  /** Answers reused instead of asking the service again. */
  cacheHits: number;
  /** Calls made to each provider today, by provider id. */
  byProvider?: Record<string, number>;
}

/** While set, no calls are made to the service identified. */
export interface Pause { identity: string; until: string; reason: 'quota' | 'rate_limit' | 'outage' }

export interface LedgerData {
  days: Record<string, DayUsage>;
  recent: UsageRecord[];
  limitOverrides: Partial<Limits>;
  providerDays?: Record<string, ProviderDay>;
  /** The provider's own count of what is left, as last reported, by model. */
  allowances?: Record<string, Allowance & { at: string }>;
  /** A single pause, as saved by earlier versions. */
  pause?: Pause | null;
  /** One pause per service. */
  pauses?: Record<string, Pause>;
  /** Times of recent calls, kept per service so one busy service does not push out another. */
  times?: Partial<Record<ServiceKind, { total: number; first?: number }[]>>;
}

export interface LedgerStorage {
  load(): Promise<LedgerData | null>;
  save(data: LedgerData): Promise<void>;
  /** When present, changes are made through this (safe with many server instances at once) instead of load then save. */
  transact?<R>(work: (data: LedgerData) => R | Promise<R>, write: boolean): Promise<R>;
}

const emptyLedger = (): LedgerData => ({ days: {}, recent: [], limitOverrides: {} });

/** The ledger kept in the database, so spending limits hold across server instances and restarts. */
export class SupabaseLedgerStorage implements LedgerStorage {
  constructor(private readonly documents: SupabaseDocuments) {}
  async load() { return (await this.documents.read<LedgerData>('ledger', 'usage'))?.doc ?? null; }
  async save(data: LedgerData): Promise<void> { await this.documents.transact<LedgerData, void>('ledger', 'usage', emptyLedger, (current) => { Object.assign(current, data); }, true); }
  transact<R>(work: (data: LedgerData) => R | Promise<R>, write: boolean) { return this.documents.transact('ledger', 'usage', emptyLedger, work, write); }
}

/** Stands in when the database is meant to hold the records but is not set up: every use is refused, never silently skipped. */
export class UnavailableLedgerStorage implements LedgerStorage {
  constructor(private readonly reason: string) {}
  async load(): Promise<LedgerData | null> { throw new Error(this.reason); }
  async save(): Promise<void> { throw new Error(this.reason); }
}

export class FileLedgerStorage implements LedgerStorage {
  constructor(private readonly directory: string) {}
  private get file() { return path.join(this.directory, 'usage.json'); }

  async load(): Promise<LedgerData | null> {
    try {
      return JSON.parse(await readFile(/* turbopackIgnore: true */ this.file, 'utf8')) as LedgerData;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      // A corrupt ledger must not silently reset spending limits.
      throw new Error(`Usage ledger at ${this.file} could not be read.`);
    }
  }

  async save(data: LedgerData): Promise<void> {
    await mkdir(/* turbopackIgnore: true */ this.directory, { recursive: true });
    const temporary = `${this.file}.${process.pid}.tmp`;
    await writeFile(temporary, JSON.stringify(data), 'utf8');
    await rename(temporary, this.file);
  }
}

export class MemoryLedgerStorage implements LedgerStorage {
  data: LedgerData | null = null;
  async load() { return this.data ? structuredClone(this.data) : null; }
  async save(data: LedgerData) { this.data = structuredClone(data); }
}

/** Days roll over at midnight in India. */
export function dayKey(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

const pacificDay = (now: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

/** When Google's daily request quota resets. */
export function nextPacificMidnight(now: Date): Date {
  const today = pacificDay(now);
  const hour = 3_600_000;
  // Step to the first whole hour that falls on a new date; offsets are whole hours.
  let candidate = Math.floor(now.getTime() / hour) * hour + hour;
  while (pacificDay(new Date(candidate)) === today) candidate += hour;
  return new Date(candidate);
}

/** When OpenRouter's daily allowance resets. */
export function nextUtcMidnight(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
}

/**
 * When a provider whose daily quota is used up may be tried again: Groq and Gemini reset at midnight Pacific time,
 * OpenRouter at midnight UTC. A time the provider itself sent (retry-after) is used instead when there is one, and a
 * longer wait than a day is never kept. Any other provider rests for an hour and is then tried once.
 */
export function quotaResumeAt(provider: string, retryAfterMs: number | undefined, now: Date): Date {
  if (retryAfterMs !== undefined && provider !== 'gemini') return new Date(now.getTime() + Math.min(24 * 3_600_000, Math.max(60_000, retryAfterMs)));
  if (provider === 'gemini' || provider === 'groq') return nextPacificMidnight(now);
  if (provider === 'openrouter') return nextUtcMidnight(now);
  return new Date(now.getTime() + Math.min(24 * 3_600_000, Math.max(60_000, retryAfterMs ?? 3_600_000)));
}

const emptyProviderDay = (): ProviderDay => ({ calls: 0, inputTokens: 0, outputTokens: 0, rateLimited: 0, quotaExhausted: 0, cacheHits: 0 });

const emptyDay = (): DayUsage => ({
  requests: 0, aiRequests: 0, builtinRequests: 0, inputTokens: 0, outputTokens: 0,
  sttSeconds: 0, ttsChars: 0, costUsd: 0, errors: 0, byStudent: {}, bySession: {},
});

export type LimitVerdict =
  | { ok: true; reservation: Reservation }
  | { ok: false; code: 'rate_limited' | 'budget_reached'; message: string };

export interface Reservation { id: number; kind: ServiceKind; studentRef: string; estimateUsd: number }

export interface ReserveInput {
  kind: Exclude<UsageKind, 'builtin'>;
  studentRef: string;
  sessionRef: string;
  clientKey: string;
  sttSeconds?: number;
  ttsChars?: number;
  /** The price of the speech model chosen for this recording, when it is not the usual one. */
  sttPerMinute?: number;
}

export class UsageLedger {
  private queue: Promise<unknown> = Promise.resolve();
  private readonly inFlight = new Map<number, number>();
  private readonly minute = new Map<string, number[]>();
  private nextId = 1;
  private callTimes: number[] = [];

  constructor(
    private readonly storage: LedgerStorage,
    private readonly defaults: Limits,
    private readonly pricing: Pricing,
    private readonly now: () => Date = () => new Date(),
    private readonly mirror?: (record: UsageRecord) => Promise<void>,
  ) {}

  /** Serialises read-modify-write cycles so concurrent requests cannot lose counts. */
  private locked<T>(work: (data: LedgerData) => T | Promise<T>, write: boolean): Promise<T> {
    const run = this.queue.then(async () => {
      if (this.storage.transact) return this.storage.transact(work, write);
      const data = (await this.storage.load()) ?? emptyLedger();
      const result = await work(data);
      if (write) await this.storage.save(data);
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  private monthCost(data: LedgerData, today: string): number {
    const month = today.slice(0, 7);
    return Object.entries(data.days).filter(([key]) => key.startsWith(month)).reduce((sum, [, day]) => sum + day.costUsd, 0);
  }

  private estimate(input: ReserveInput): number {
    if (input.kind === 'ai') return (4_000 * this.pricing.inputPerMTok + 2_500 * this.pricing.outputPerMTok) / 1e6;
    if (input.kind === 'stt') return (Math.max(input.sttSeconds ?? 0, this.pricing.sttMinSeconds ?? 0) / 60) * (input.sttPerMinute ?? this.pricing.sttPerMinute);
    return ((input.ttsChars ?? 0) / 1e6) * this.pricing.ttsPerMChar;
  }

  /** Checks every limit and counts the request before any money is spent. */
  reserve(input: ReserveInput): Promise<LimitVerdict> {
    return this.locked((data): LimitVerdict => {
      const limits = this.merged(data.limitOverrides);
      const now = this.now();
      const today = dayKey(now);
      const day = (data.days[today] ??= emptyDay());
      const estimateUsd = this.estimate(input);
      const pending = [...this.inFlight.values()].reduce((a, b) => a + b, 0);
      const refuse = (code: 'rate_limited' | 'budget_reached', message: string): LimitVerdict => ({ ok: false, code, message });

      // Questions and recordings are counted separately. Speech has many short requests per answer.
      const key = `${input.kind}:${input.clientKey}:${input.studentRef}`;
      const hits = input.kind === 'tts' ? [] : (this.minute.get(key) ?? []).filter((t) => t > now.getTime() - 60_000);
      if (input.kind !== 'tts' && limits.perMinute > 0 && hits.length >= limits.perMinute) return refuse('rate_limited', 'That was a lot of questions very quickly. Wait a minute and ask again.');
      if (input.kind === 'ai') {
        if (day.aiRequests >= limits.dailyRequests) return refuse('budget_reached', 'The AI teacher has reached today\'s question limit. It starts again tomorrow.');
        if ((day.byStudent[input.studentRef] ?? 0) >= limits.perStudentDaily) return refuse('budget_reached', 'You have asked all of today\'s questions. Come back tomorrow, or ask a grown-up.');
        if ((day.bySession[input.sessionRef] ?? 0) >= limits.perSessionRequests) return refuse('budget_reached', 'This lesson has reached its question limit. Start a new lesson.');
      }
      if (input.kind === 'stt' && (day.sttSeconds + (input.sttSeconds ?? 0)) / 60 > limits.dailySttMinutes) return refuse('budget_reached', 'Today\'s voice minutes are used up. You can still type.');
      if (input.kind === 'tts' && day.ttsChars + (input.ttsChars ?? 0) > limits.dailyTtsChars) return refuse('budget_reached', 'Today\'s speaking limit is used up.');
      if (day.costUsd + pending + estimateUsd > limits.dailyUsd || this.monthCost(data, today) + pending + estimateUsd > limits.monthlyUsd) {
        return refuse('budget_reached', 'The spending limit set by the parent or administrator has been reached.');
      }

      if (input.kind !== 'tts') this.minute.set(key, [...hits, now.getTime()]);
      day.requests++;
      if (input.kind === 'ai') {
        day.aiRequests++;
        day.byStudent[input.studentRef] = (day.byStudent[input.studentRef] ?? 0) + 1;
        day.bySession[input.sessionRef] = (day.bySession[input.sessionRef] ?? 0) + 1;
      }
      // Voice usage is counted at reservation so parallel requests cannot overshoot.
      day.sttSeconds += input.sttSeconds ?? 0;
      day.ttsChars += input.ttsChars ?? 0;
      const reservation = { id: this.nextId++, kind: input.kind, studentRef: input.studentRef, estimateUsd };
      this.inFlight.set(reservation.id, estimateUsd);
      return { ok: true, reservation };
    }, true);
  }

  /** The price per million tokens of the model that answered: ":free" models cost nothing, listed models their own price, any other the usual one. */
  private rateFor(model: string | undefined): [number, number] {
    if (model?.endsWith(':free')) return [0, 0];
    const own = !this.pricing.overridden && model ? this.pricing.models?.[model] : undefined;
    return own ?? [this.pricing.inputPerMTok, this.pricing.outputPerMTok];
  }

  /** Replaces the estimate with what was actually used. */
  async settle(reservation: Reservation, { billable, ...actual }: Omit<UsageRecord, 'at' | 'kind' | 'studentRef' | 'costUsd'> & {
    /** A voice request that gave nothing back but may still be charged for. */
    billable?: boolean;
  }): Promise<number> {
    const [rateIn, rateOut] = this.rateFor(actual.model);
    const costUsd = reservation.kind === 'ai'
      ? ((actual.inputTokens ?? 0) * rateIn + (actual.outputTokens ?? 0) * rateOut) / 1e6
      : actual.ok || billable ? reservation.estimateUsd : 0;
    const record: UsageRecord = { at: this.now().toISOString(), kind: reservation.kind, studentRef: reservation.studentRef, costUsd, ...actual };
    await this.locked((data) => {
      const day = (data.days[dayKey(this.now())] ??= emptyDay());
      if (reservation.kind === 'ai') {
        day.inputTokens += actual.inputTokens ?? 0;
        day.outputTokens += actual.outputTokens ?? 0;
      } else {
        // Counted apart: speech tokens are priced differently from the teacher's.
        day.voiceInputTokens = (day.voiceInputTokens ?? 0) + (actual.inputTokens ?? 0);
        day.voiceOutputTokens = (day.voiceOutputTokens ?? 0) + (actual.outputTokens ?? 0);
      }
      day.costUsd += costUsd;
      const costs = (day.costs ??= {});
      costs[reservation.kind] = (costs[reservation.kind] ?? 0) + costUsd;
      if (!actual.ok) day.errors++;
      else if (actual.totalMs !== undefined) {
        const times = ((data.times ??= {})[reservation.kind] ??= []);
        times.unshift({ total: actual.totalMs, first: actual.firstTokenMs });
        times.length = Math.min(times.length, SAMPLES);
      }
      this.push(data, record);
      this.inFlight.delete(reservation.id);
    }, true);
    await this.mirror?.(record).catch((error) => console.error('Could not copy usage to the database:', error));
    return costUsd;
  }

  recordTurnedAway(kind: ServiceKind): Promise<void> {
    return this.locked((data) => {
      const day = (data.days[dayKey(this.now())] ??= emptyDay());
      const counts = (day.turnedAway ??= {});
      counts[kind] = (counts[kind] ?? 0) + 1;
    }, true);
  }

  async recordBuiltin(studentRef: string, totalMs: number): Promise<void> {
    await this.locked((data) => {
      const day = (data.days[dayKey(this.now())] ??= emptyDay());
      day.requests++;
      day.builtinRequests++;
      this.push(data, { at: this.now().toISOString(), kind: 'builtin', studentRef, costUsd: 0, ok: true, totalMs });
    }, true);
  }

  private push(data: LedgerData, record: UsageRecord) {
    data.recent.unshift(record);
    data.recent.length = Math.min(data.recent.length, 200);
    const keys = Object.keys(data.days).sort();
    for (const key of keys.slice(0, Math.max(0, keys.length - 90))) delete data.days[key];
  }

  private providerDay(data: LedgerData): ProviderDay {
    const days = (data.providerDays ??= {});
    const keys = Object.keys(days).sort();
    for (const key of keys.slice(0, Math.max(0, keys.length - 30))) delete days[key];
    return (days[pacificDay(this.now())] ??= emptyProviderDay());
  }

  /** Counts one call to the AI service, unless a configured cap is reached. */
  countCall(caps: { perDay: number; perMinute: number }, providerId?: string): Promise<'ok' | 'daily' | 'minute'> {
    return this.locked((data) => {
      const day = this.providerDay(data);
      const now = this.now().getTime();
      this.callTimes = this.callTimes.filter((t) => t > now - 60_000);
      if (caps.perDay && day.calls >= caps.perDay) return 'daily';
      if (caps.perMinute && this.callTimes.length >= caps.perMinute) return 'minute';
      day.calls++;
      if (providerId) { const by = (day.byProvider ??= {}); by[providerId] = (by[providerId] ?? 0) + 1; }
      this.callTimes.push(now);
      return 'ok';
    }, true);
  }

  recordProvider(change: Partial<Omit<ProviderDay, 'calls' | 'byProvider'>>): Promise<void> {
    return this.locked((data) => {
      const day = this.providerDay(data);
      for (const [key, amount] of Object.entries(change) as [Exclude<keyof ProviderDay, 'byProvider'>, number][]) day[key] += amount;
    }, true);
  }

  recordAllowance(model: string, allowance: Allowance): Promise<void> {
    return this.locked((data) => { (data.allowances ??= {})[model] = { ...allowance, at: this.now().toISOString() }; }, true);
  }

  /** How much of today one student has used. */
  studentToday(studentRef: string): Promise<{ used: number; limit: number; perLesson: number; everyoneUsed: number; everyoneLimit: number }> {
    return this.locked((data) => {
      const limits = this.merged(data.limitOverrides);
      const day = data.days[dayKey(this.now())];
      return { used: day?.byStudent[studentRef] ?? 0, limit: limits.perStudentDaily, perLesson: limits.perSessionRequests, everyoneUsed: day?.aiRequests ?? 0, everyoneLimit: limits.dailyRequests };
    }, false);
  }

  private activePauses(data: LedgerData): Pause[] {
    const all = [...Object.values(data.pauses ?? {}), ...(data.pause ? [data.pause] : [])];
    return all.filter((p) => new Date(p.until) > this.now());
  }

  /** The pause in force for one service, if any. */
  pause(identity: string): Promise<Pause | null> {
    return this.locked((data) => this.activePauses(data).find((p) => p.identity === identity) ?? null, false);
  }

  setPause(identity: string, until: Date, reason: Pause['reason']): Promise<void> {
    return this.locked((data) => {
      data.pauses = Object.fromEntries(this.activePauses(data).map((p) => [p.identity, p]));
      data.pauses[identity] = { identity, until: until.toISOString(), reason };
      data.pause = null;
    }, true);
  }

  clearPause(): Promise<void> {
    return this.locked((data) => { data.pause = null; data.pauses = {}; }, true);
  }

  limits(): Promise<Limits> {
    return this.locked((data) => (this.merged(data.limitOverrides)), false);
  }

  /** The saved limits over the defaults. The per-minute limit is never taken from a saved value: it stays off. */
  private merged(overrides: Partial<Limits>): Limits {
    return { ...this.defaults, ...overrides, perMinute: this.defaults.perMinute };
  }

  setLimits(overrides: Partial<Limits>): Promise<Limits> {
    return this.locked((data) => {
      data.limitOverrides = { ...data.limitOverrides, ...overrides };
      return this.merged(data.limitOverrides);
    }, true);
  }

  report() {
    return this.locked((data) => {
      const today = dayKey(this.now());
      const day = data.days[today] ?? emptyDay();
      return {
        today,
        usage: { ...day, byStudent: day.byStudent, bySession: undefined },
        monthCostUsd: this.monthCost(data, today),
        history: Object.entries(data.days).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 14).map(([date, d]) => ({
          date, aiRequests: d.aiRequests, builtinRequests: d.builtinRequests, inputTokens: d.inputTokens,
          outputTokens: d.outputTokens, voiceInputTokens: d.voiceInputTokens ?? 0, voiceOutputTokens: d.voiceOutputTokens ?? 0,
          sttSeconds: d.sttSeconds, ttsChars: d.ttsChars, costUsd: d.costUsd, costs: d.costs, errors: d.errors,
        })),
        recent: data.recent.slice(0, 30),
        latency: { ai: summariseTimes(data.times?.ai), stt: summariseTimes(data.times?.stt), tts: summariseTimes(data.times?.tts) },
        provider: { day: pacificDay(this.now()), ...(data.providerDays?.[pacificDay(this.now())] ?? emptyProviderDay()) },
        pauses: this.activePauses(data).filter((p) => !p.identity.startsWith('voice:')),
        pause: this.activePauses(data).filter((p) => !p.identity.startsWith('voice:')).map(({ until, reason }) => ({ until, reason }))[0] ?? null,
        limits: this.merged(data.limitOverrides),
        pricing: this.pricing,
        allowances: data.allowances ?? {},
      };
    }, false);
  }
}
