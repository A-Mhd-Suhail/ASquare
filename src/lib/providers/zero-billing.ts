/**
 * The zero-billing allowlist: every outside service the app may call, which feature and which
 * models, what is known about its free allowance, and where that was read. With ZERO_BILLING_MODE
 * on (the default on a live server) anything not listed here as free stays off: unknown cost fails closed.
 *
 * "verified" means read on that date from the provider's own page, not that a dashboard was checked.
 * Whether an account has billing switched on cannot be seen from here; only its owner can check that.
 * Facts and sources: docs/ZERO-BILLING-IMPLEMENTATION-REPORT.md.
 */
import type { AppConfig } from '../server/config';
import { FREE_TIER_MODELS, hostOf, isOpenRouterFree, isPrivateHost, zeroBillingOn, type Env, type Vendor } from './policy';

export type Feature = 'chat' | 'stt' | 'tts' | 'vision';
export type CostClass = 'free-tier' | 'self-hosted' | 'promotional' | 'paid' | 'unknown';
/** Whether the provider stops at the limit instead of charging. */
export type Cap = 'stops-at-limit' | 'only-without-payment-method' | 'none' | 'unknown';

export interface AllowEntry {
  vendor: Vendor;
  feature: Feature;
  /** The exact model ids that may be used. '*' means any. */
  models: readonly string[] | '*';
  cost: CostClass;
  cap: Cap;
  /** What is known about the free allowance, in the provider's own terms. */
  quota: string;
  resets: string;
  verified: string;
  source: string;
  note: string;
}

const CHECKED = '2026-12-03';

export const FREE_TIER_ALLOWLIST: readonly AllowEntry[] = [
  {
    vendor: 'groq', feature: 'chat', models: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'], cost: 'free-tier', cap: 'only-without-payment-method',
    quota: 'The docs list 30 requests a minute, 1,000 a day, 8,000 tokens a minute and 200,000 a day for these models, but label them the Developer plan base limits. The Free plan’s own numbers are not stated.',
    resets: 'Not stated. The app uses the retry-after time Groq sends, or rechecks after an hour.', verified: CHECKED, source: 'https://console.groq.com/docs/rate-limits',
    note: 'Over a limit Groq answers 429. Charges start only after upgrading, which needs a payment method (billing FAQ). Keep the account without one.',
  },
  {
    vendor: 'groq', feature: 'stt', models: ['whisper-large-v3-turbo', 'whisper-large-v3'], cost: 'free-tier', cap: 'only-without-payment-method',
    quota: '20 requests a minute, 2,000 a day, 7,200 audio seconds an hour, 28,800 a day (same Developer-plan label).',
    resets: 'Not stated.', verified: CHECKED, source: 'https://console.groq.com/docs/rate-limits', note: 'Same account rule as Groq chat.',
  },
  {
    vendor: 'groq', feature: 'tts', models: [], cost: 'unknown', cap: 'unknown', quota: 'The docs list 10 requests a minute and 100 a day for the Orpheus voice, but do not say it is on the Free plan.',
    resets: 'Not stated.', verified: CHECKED, source: 'https://console.groq.com/docs/rate-limits', note: 'Blocked: not shown to be free. Device voices speak instead.',
  },
  {
    vendor: 'groq', feature: 'vision', models: ['qwen/qwen3.8-27b'], cost: 'free-tier', cap: 'only-without-payment-method',
    quota: 'The docs list 30 requests a minute, 1,000 a day, 8,000 tokens a minute and 200,000 a day, under the same Developer-plan label as the chat models. A picture counts as 2,048 input tokens.',
    resets: 'Not stated. The app uses the retry-after time Groq sends.', verified: '2026-12-12', source: 'https://console.groq.com/docs/rate-limits',
    note: 'Same account rule as Groq chat. Switched on only by GROQ_VISION_ENABLED, at the owner’s choice (12 December 2026).',
  },
  {
    vendor: 'gemini', feature: 'chat', models: [...FREE_TIER_MODELS], cost: 'free-tier', cap: 'stops-at-limit',
    quota: 'Per project, shown only in Google AI Studio’s Rate limits page: the text models’ numbers are not published.',
    resets: 'Daily limits reset at midnight Pacific time (Google).', verified: '2026-12-02', source: 'https://ai.google.dev/gemini-api/docs/rate-limits',
    note: 'Free-plan content may be used by Google to improve its products and is read by people, and the terms forbid use for under-18s, so Gemini also stays blocked for children by its own approvals.',
  },
  {
    vendor: 'openrouter', feature: 'chat', models: '*', cost: 'free-tier', cap: 'stops-at-limit',
    quota: 'Models whose id ends in ":free": 20 requests a minute, and 50 a day for the whole account (1,000 a day once 10 credits were ever bought). One allowance is shared by all free models, so more keys do not help.',
    resets: 'Daily limits reset at midnight UTC (OpenRouter).', verified: '2026-12-17', source: 'https://openrouter.ai/docs/api-reference/limits',
    note: 'Only models ending in ":free" may be used here. Any other OpenRouter model is charged, so it stays off. Some free models log or train on prompts: opt out in OpenRouter’s privacy settings.',
  },
  { vendor: 'gemini', feature: 'stt', models: [], cost: 'unknown', cap: 'unknown', quota: 'Not shown to be free for this model.', resets: 'Midnight Pacific if free.', verified: CHECKED, source: 'https://ai.google.dev/gemini-api/docs/pricing', note: 'Blocked until a free tier for it is verified.' },
  { vendor: 'gemini', feature: 'tts', models: [], cost: 'unknown', cap: 'unknown', quota: 'Not shown to be free for this model.', resets: 'Midnight Pacific if free.', verified: CHECKED, source: 'https://ai.google.dev/gemini-api/docs/pricing', note: 'Blocked until a free tier for it is verified.' },
  { vendor: 'anthropic', feature: 'chat', models: [], cost: 'paid', cap: 'none', quota: 'No free API allowance.', resets: 'Not applicable.', verified: CHECKED, source: 'https://www.anthropic.com/pricing', note: 'Blocked: charged per use.' },
  { vendor: 'sarvam', feature: 'stt', models: [], cost: 'promotional', cap: 'unknown', quota: 'Starting credits, not a permanent free tier.', resets: 'No reset.', verified: CHECKED, source: 'https://www.sarvam.ai/terms-of-service', note: 'Blocked unless ALLOW_PROMOTIONAL_CREDITS=true, and credits run out into charges.' },
  { vendor: 'sarvam', feature: 'tts', models: [], cost: 'promotional', cap: 'unknown', quota: 'Starting credits, not a permanent free tier.', resets: 'No reset.', verified: CHECKED, source: 'https://www.sarvam.ai/terms-of-service', note: 'Blocked unless ALLOW_PROMOTIONAL_CREDITS=true.' },
  { vendor: 'azure', feature: 'stt', models: [], cost: 'unknown', cap: 'unknown', quota: 'A free tier exists only for an F0 resource, which the app cannot see.', resets: 'Monthly.', verified: CHECKED, source: 'https://learn.microsoft.com/azure/ai-services/speech-service/', note: 'Blocked: cannot be shown to be on the free resource.' },
  { vendor: 'azure', feature: 'tts', models: [], cost: 'unknown', cap: 'unknown', quota: 'A free tier exists only for an F0 resource, which the app cannot see.', resets: 'Monthly.', verified: CHECKED, source: 'https://learn.microsoft.com/azure/ai-services/speech-service/', note: 'Blocked: cannot be shown to be on the free resource.' },
];

/** Services the app runs on but does not route requests to. Their limits are theirs, and can only be checked in their dashboards. */
export const PLATFORM_SERVICES = [
  {
    name: 'Supabase (Free plan)', usedFor: 'Parent sign-in and saved lessons',
    limits: '500 MB database, 5 GB egress, 50,000 monthly sign-ins, 2 active projects. The app does not use Storage, Realtime or Edge Functions.',
    overage: 'No overage charge on the Free plan. Projects pause after one week of inactivity. Automatic backups are not included. The spend cap exists only on Pro.',
    verified: CHECKED, source: 'https://supabase.com/docs/guides/platform/cost-control',
  },
  {
    name: 'Vercel (Hobby plan)', usedFor: 'Hosting',
    limits: '100 GB data transfer and 1,000,000 function calls a month, 5 minute functions, 100 deployments a day.',
    overage: 'Not billed on Hobby: past a limit the feature is blocked for 30 days. Spend Management is Pro only.',
    verified: CHECKED, source: 'https://vercel.com/docs/plans/hobby',
  },
] as const;

const allowPromotional = (env: Env) => /^(1|true|yes)$/i.test(env.ALLOW_PROMOTIONAL_CREDITS?.trim() ?? '');

/** The entry for a service, if the allowlist knows it. */
export const entryFor = (vendor: Vendor, feature: Feature) => FREE_TIER_ALLOWLIST.find((e) => e.vendor === vendor && e.feature === feature);

/** Whether one model of one service passes the zero-billing allowlist. A server on your own network counts as free. */
export function freeToUse(vendor: Vendor, feature: Feature, model: string, env: Env, baseURL?: string): boolean {
  return zeroBillingBlockers(vendor, feature, model, env, baseURL).length === 0;
}

/**
 * Why a model may not be used while nothing may be spent. Empty means it may.
 * With ZERO_BILLING_MODE off this adds nothing: the older approvals in policy.ts still apply.
 */
export function zeroBillingBlockers(vendor: Vendor, feature: Feature, model: string, env: Env, baseURL?: string): string[] {
  if (!zeroBillingOn(env)) return [];
  const what = `${vendor} ${feature}${model ? ` (${model})` : ''}`;
  if (vendor === 'openai-compatible') {
    return isPrivateHost(hostOf(baseURL)) ? [] : [`Zero-billing mode is on: ${hostOf(baseURL) || 'this server'} is not on your own network, so it cannot be shown to be free.`];
  }
  const entry = entryFor(vendor, feature);
  if (!entry || entry.cost === 'unknown' || entry.cost === 'paid') {
    return [`Zero-billing mode is on: ${what} is not shown to be free, so it stays off. ${entry?.note ?? 'It is not on the free-tier list.'}`];
  }
  if (entry.cost === 'promotional' && !allowPromotional(env)) return [`Zero-billing mode is on: ${what} runs on promotional credits, which end in charges. Set ALLOW_PROMOTIONAL_CREDITS=true only if you accept that.`];
  if (vendor === 'openrouter' && !isOpenRouterFree(model)) return [`Zero-billing mode is on: the OpenRouter model "${model}" does not end in ":free", so it may be charged and stays off.`];
  if (entry.models !== '*' && !entry.models.includes(model)) return [`Zero-billing mode is on: the model "${model}" is not on the free-tier list for ${vendor} ${feature}.`];
  return [];
}

const FEATURE_NAME: Record<Feature, string> = { chat: 'Teaching', stt: 'Listening', tts: 'Speaking', vision: 'Reading photos' };

/**
 * What the Admin screen shows. Only things the app knows: which services it is set to use, what the allowlist
 * says about each, and what the sources say about the allowance. It cannot see a provider's billing or remaining quota.
 */
export function zeroBillingStatus(config: AppConfig) {
  const inUse = (vendor: Vendor, feature: Feature) =>
    feature === 'chat' ? config.ai.provider === vendor || config.teachers.groq.provider === vendor || config.teachers.gemini.provider === vendor || config.teachers.openrouter.provider === vendor
      : feature === 'stt' ? config.stt?.provider === vendor
      : feature === 'tts' ? config.tts?.provider === vendor
      : config.vision?.provider === vendor;
  return {
    on: config.zeroBilling,
    billing: 'unverified' as const,
    billingNote: 'This app cannot see whether billing is switched on in any provider account. Check each dashboard yourself: keep Groq without a payment method, Google AI Studio without billing, and Supabase and Vercel on their free plans.',
    services: FREE_TIER_ALLOWLIST.map((e) => ({
      service: `${e.vendor} · ${FEATURE_NAME[e.feature]}`,
      models: e.models === '*' ? 'any' : e.models.length ? e.models.join(', ') : 'none allowed',
      cost: e.cost,
      status: inUse(e.vendor, e.feature) ? 'In use' : config.zeroBilling && (e.cost === 'unknown' || e.cost === 'paid' || e.cost === 'promotional') ? 'Blocked: not shown to be free' : 'Not in use',
      quota: e.quota, resets: e.resets, verified: e.verified, source: e.source,
    })),
    platform: PLATFORM_SERVICES,
    blockedNow: [...new Set([...config.ai.blocked, ...config.voice.stt.blocked, ...config.voice.tts.blocked])],
  };
}
