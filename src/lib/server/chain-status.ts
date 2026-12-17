/**
 * What the Admin screen shows about each AI provider in the chain. Only yes or no, names, models, times and counts:
 * never a key, and never a child. Whether an account still has allowance left cannot be seen from here.
 */
import { VENDORS } from '../providers/policy';
import type { AppConfig, ChainId } from './config';
import type { ConsentStore } from './consent';
import type { UsageLedger } from './ledger';

export interface ChainStatus {
  order: number;
  id: ChainId;
  name: string;
  model: string | null;
  standbyModel: string | null;
  keyPresent: boolean;
  /** Key, the operator's approvals and the model rules are all in place. */
  approved: boolean;
  /** What is still needed. Shown to signed-in administrators only. */
  needs: string[];
  /** How many children's parents have agreed to this provider for teaching. Null unless an administrator is signed in. */
  consents: number | null;
  state: 'ready' | 'off' | 'used_up' | 'paused';
  until: string | null;
  callsToday: number;
}

export async function providerChain(
  config: AppConfig, ledger: UsageLedger, consents: ConsentStore, administrator: boolean,
): Promise<{ order: ChainStatus[]; ignored: string[] }> {
  const first = (config.ai.provider ?? config.ai.requested) as string;
  const ids = [...new Set<ChainId>([...(['groq', 'gemini', 'openrouter'].includes(first) ? [first as ChainId] : []), ...config.chain])];
  const counts = administrator ? await consents.countFor('teaching').catch(() => null) : null;
  const report = await ledger.report().catch(() => null);
  const order: ChainStatus[] = [];
  for (const [index, id] of ids.entries()) {
    const ai = config.teachers[id];
    const key = ai.apiKey !== undefined;
    const approved = ai.provider !== null;
    const paused = approved ? await ledger.pause(ai.identity).catch(() => null) : null;
    const models = id === 'groq' ? config.groq.models.fallback : id === 'gemini' ? config.gemini.models.teachingFallback : config.openrouter.models.fallback;
    order.push({
      order: index + 1, id, name: VENDORS[id].name, model: ai.model, standbyModel: models === 'none' || models === ai.model ? null : models,
      keyPresent: key, approved,
      needs: administrator ? [...ai.missing.map((m) => `Set ${m}`), ...ai.blocked] : [],
      consents: counts ? counts[id] ?? 0 : null,
      state: !approved ? 'off' : paused ? (paused.reason === 'quota' ? 'used_up' : 'paused') : 'ready',
      until: paused?.until ?? null,
      callsToday: report?.provider.byProvider?.[id] ?? 0,
    });
  }
  return { order, ignored: config.chainIgnored };
}
