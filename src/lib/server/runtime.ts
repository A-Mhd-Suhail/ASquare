import { createClient } from '@supabase/supabase-js';
import { createBackupProvider, createProvider, readConfig, type AppConfig } from './config';
import { ReplyCache } from '../teaching/replies';
import { FileLedgerStorage, UsageLedger, type UsageRecord } from './ledger';
import { AttemptLimiter } from './auth';
import { Slots } from './slots';
import { ConsentStore } from './consent';
import { AudioCache } from '../voice/cache';

/** One instance per server process. */
interface Runtime {
  config: AppConfig;
  ledger: UsageLedger;
  attempts: AttemptLimiter;
  replies: ReplyCache;
  /** Turns for calls to each outside service. */
  slots: { ai: Slots; stt: Slots; tts: Slots };
  audio: AudioCache;
  /** Parents' agreement to use outside services, and the log of that use. */
  consents: ConsentStore;
  /** The latest setup problem with the AI service, for the parent area. */
  problem: { message: string; at: string } | null;
}

const globalRuntime = globalThis as unknown as { __avtRuntime?: Runtime };

function usageMirror(config: AppConfig): ((record: UsageRecord) => Promise<void>) | undefined {
  if (!config.supabase?.serviceKey) return undefined;
  const client = createClient(config.supabase.url, config.supabase.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return async (record) => {
    const { error } = await client.from('usage_records').insert({
      recorded_at: record.at, kind: record.kind, student_ref: record.studentRef, model: record.model ?? null,
      input_tokens: record.inputTokens ?? 0, output_tokens: record.outputTokens ?? 0, stt_seconds: record.sttSeconds ?? 0,
      tts_chars: record.ttsChars ?? 0, cost_usd: record.costUsd, ok: record.ok,
    });
    if (error) throw new Error(error.message);
  };
}

/**
 * While developing, the app keeps running when .env.local or the code that reads it
 * changes. What was built from the old settings is then built again.
 */
const outOfDate = (current: Runtime) => process.env.NODE_ENV === 'development' && JSON.stringify(current.config) !== JSON.stringify(readConfig());

export function runtime(): Runtime {
  if (!globalRuntime.__avtRuntime || outOfDate(globalRuntime.__avtRuntime)) {
    const config = readConfig();
    globalRuntime.__avtRuntime = {
      config,
      ledger: new UsageLedger(new FileLedgerStorage(config.dataDir), config.limits, config.pricing, undefined, usageMirror(config)),
      attempts: new AttemptLimiter(),
      replies: new ReplyCache(),
      slots: {
        ai: new Slots(config.concurrency.ai, config.concurrency.waitMs),
        stt: new Slots(config.concurrency.stt, config.concurrency.waitMs),
        tts: new Slots(config.concurrency.tts, config.concurrency.waitMs),
      },
      audio: new AudioCache(),
      consents: new ConsentStore(config.dataDir, config.retentionDays),
      problem: null,
    };
  }
  return globalRuntime.__avtRuntime;
}

export const provider = () => createProvider(runtime().config);
export const backupProvider = () => createBackupProvider(runtime().config);

export function reportProblem(message: string | null) {
  runtime().problem = message ? { message, at: new Date().toISOString() } : null;
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
}
