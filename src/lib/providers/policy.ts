/**
 * The one place that decides whether this app may send anything to an outside
 * service. Nothing is on by default: the operator approves each vendor, for
 * privacy and separately for spending. The facts behind these rules, with
 * sources and the date they were checked, are in docs/AI-PROVIDERS.md.
 */

export type Env = Record<string, string | undefined>;

export type Vendor = 'groq' | 'gemini' | 'openrouter' | 'anthropic' | 'sarvam' | 'azure' | 'openai-compatible';

export interface VendorPolicy {
  name: string;
  terms: string;
  /** What the terms say about children, shown to the person setting the app up. */
  children: string;
  /** Where the data goes, added to the notice a parent reads before agreeing. */
  data?: string;
}

export const VENDORS: Record<Vendor, VendorPolicy> = {
  groq: {
    name: 'Groq',
    terms: 'https://console.groq.com/docs/legal/services-agreement',
    children: 'The Services Agreement (last modified 22 June 2026) requires the account holder to be 18 or older, and makes the operator solely responsible for every law that applies to an app directed at, or likely to be used by, minors.',
    data: 'Groq processes it in the United States. Groq says it does not keep requests by default, but may log them for up to 30 days to look into faults or misuse unless Zero Data Retention is switched on.',
  },
  gemini: {
    name: 'Google Gemini',
    terms: 'https://ai.google.dev/gemini-api/terms',
    children: 'The terms effective 23 March 2026 forbid use in a service directed to, or likely to be accessed by, anyone under 18.',
    data: 'On the unpaid tier Google may use what is sent to improve its products, and people may read it. Only a project with billing switched on is covered by the paid terms, under which Google does not use prompts and answers for that.',
  },
  openrouter: {
    name: 'OpenRouter',
    terms: 'https://openrouter.ai/terms',
    children: 'OpenRouter is not an under-18 service by itself, but it passes each question to the company that runs the chosen model, and some free models log or train on prompts. Before approving it, switch off training in your OpenRouter settings (Settings, Privacy) and use only models whose provider does not train on prompts.',
    data: 'OpenRouter sends it on to the company that runs the model, which may be outside India. Some free models keep prompts and use them to train, unless the account owner has opted out in OpenRouter’s privacy settings.',
  },
  anthropic: {
    name: 'Anthropic Claude',
    terms: 'https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors',
    children: 'Allowed for products used by minors only with safeguards: age verification, content moderation, monitoring and reporting, compliance with child privacy law, and telling users they are talking to AI.',
  },
  sarvam: {
    name: 'Sarvam AI',
    terms: 'https://www.sarvam.ai/terms-of-service',
    children: 'Under-18 use needs verifiable parental consent, and the privacy policy says the services are not directed to children. Get written confirmation, opt out of training and set data retention first.',
  },
  azure: {
    name: 'Microsoft Azure AI Speech',
    terms: 'https://learn.microsoft.com/en-us/legal/ai-code-of-conduct',
    children: 'No under-18 ban was found in the AI code of conduct. The Product Terms were not checked. Consent and a notice that voices are synthetic are required.',
  },
  'openai-compatible': {
    name: 'A server of your choice',
    terms: '',
    children: 'Its own terms apply. Check them, and check where it sends data.',
  },
};

const value = (env: Env, key: string) => env[key]?.trim() || undefined;

const list = (env: Env, key: string) => new Set((value(env, key) ?? '').split(/[\s,]+/).map((v) => v.toLowerCase()).filter(Boolean));

export function hostOf(url: string | undefined): string {
  try { return new URL(url ?? '').hostname.replace(/^\[|\]$/g, '').toLowerCase(); } catch { return ''; }
}

/** An address on this machine or the operator's own network. */
export function isPrivateHost(host: string): boolean {
  if (host === 'localhost' || host === '::1') return true;
  const parts = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)?.slice(1).map(Number);
  if (!parts) return false;
  const [a, b] = parts;
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

const isOn = (env: Env, key: string) => /^(1|true|yes)$/i.test(value(env, key) ?? '');

/**
 * Google and Groq each need a decision about use by children that only the
 * operator can record: a switch, and a written note of what the decision rests on.
 */
function recordedForChildren(env: Env, onKey: string, recordKey: string): boolean {
  return isOn(env, onKey) && (value(env, recordKey)?.length ?? 0) >= 12;
}

/** Gemini models whose free tier is listed on Google's pricing page (3 December 2026). Anything else is treated as possibly paid. */
export const FREE_TIER_MODELS = new Set(['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash']);

/** OpenRouter models that cost nothing carry the suffix ":free". Any other model may be charged. */
export const isOpenRouterFree = (model: string) => model.endsWith(':free');

/** Providers kept for later use. Each needs its own switch as well as the approvals. */
const SWITCHES: Partial<Record<Vendor, string>> = { azure: 'AZURE_SPEECH_ENABLED', anthropic: 'ANTHROPIC_ENABLED' };

/**
 * Both halves are needed: the switch, and a written record of what permits it.
 * A key, or a bare "true", never opens Gemini by itself.
 */
export function geminiChildUseApproved(env: Env): boolean {
  return recordedForChildren(env, 'GEMINI_CHILD_APP_APPROVED', 'GEMINI_CHILD_USE_PERMISSION');
}

/** Groq does not forbid it, but leaves the legal duties to the operator, who records having reviewed them. */
export function groqChildUseApproved(env: Env): boolean {
  return recordedForChildren(env, 'GROQ_CHILD_APP_APPROVED', 'GROQ_CHILD_USE_REVIEW');
}

/**
 * Free-tier-only mode. Only Groq's free plan (or a server of your own) may be used, so
 * no approval to be charged is asked for or honoured. The app cannot see which plan an
 * account is on: an account with no payment method added is what cannot be charged.
 */
export const freeTierOnly = (env: Env) => isOn(env, 'GROQ_FREE_TIER_ONLY') || zeroBillingOn(env);

/**
 * The one switch for "never spend anything". On, only services and models proven free in
 * src/lib/providers/zero-billing.ts can be used, and anything unproven stays off. It is on
 * by default on a live server (NODE_ENV=production) and must be turned off on purpose with
 * ZERO_BILLING_MODE=false. Tests and development leave it off unless it is set.
 */
export function zeroBillingOn(env: Env): boolean {
  const set = value(env, 'ZERO_BILLING_MODE');
  if (set !== undefined) return /^(1|true|yes|on)$/i.test(set);
  return env.NODE_ENV === 'production';
}

/** Groq's agreement requires the account holder to be 18 or older. Only a person can say so. */
export const groqHolderIsAdult = (env: Env) => isOn(env, 'GROQ_ACCOUNT_HOLDER_ADULT');

/** Vendors reachable through an OpenAI compatible address, which must not escape their own rules that way. */
const VENDOR_HOSTS: [RegExp, Vendor][] = [[/(^|\.)groq\.com$/, 'groq'], [/(^|\.)googleapis\.com$/, 'gemini'], [/(^|\.)anthropic\.com$/, 'anthropic'], [/(^|\.)openrouter\.ai$/, 'openrouter']];

/**
 * Why a vendor may not be used yet. Empty means it may.
 * OpenAI compatible servers are approved by host name, since each is a different service.
 */
export function blockers(vendor: Vendor, env: Env, baseURL?: string): string[] {
  const reasons: string[] = [];
  const own = vendor === 'openai-compatible';
  const token = own ? hostOf(baseURL) : vendor;
  const name = own ? token || 'this server' : VENDORS[vendor].name;
  const actual = own ? VENDOR_HOSTS.find(([host]) => host.test(token))?.[1] ?? vendor : vendor;
  const free = freeTierOnly(env);
  // The free plan is Groq's. Gemini may sit beside it, but only through its own approvals
  // and with the approval to be charged, since only Google's paid terms keep prompts out of training.
  // OpenRouter is free to use only with ":free" models, which the model checks in config.ts and zero-billing.ts enforce.
  const groqFree = free && (actual === 'groq' || actual === 'openrouter');
  if (free) {
    const groqHost = hostOf(baseURL);
    const permitted = vendor === 'groq' ? !baseURL || /(^|\.)groq\.com$/.test(groqHost) || isPrivateHost(groqHost) : vendor === 'gemini' || vendor === 'openrouter' || (own && isPrivateHost(token));
    if (!permitted) reasons.push(`Free-tier-only mode is on: only Groq’s free plan (and OpenRouter’s free models and Gemini, once approved) may be used, so ${name} stays off.`);
    if (vendor === 'groq' && !groqHolderIsAdult(env)) {
      reasons.push('Groq requires the account holder to be 18 or older. It stays off until that person confirms it (GROQ_ACCOUNT_HOLDER_ADULT).');
    }
  }
  if (actual === 'gemini' && isOn(env, 'GEMINI_FREE_TIER_ONLY')) {
    // Fail closed: only models whose free tier Google's pricing page lists (checked 3 December 2026) may teach.
    const teaching = [value(env, 'GEMINI_TEACHING_MODEL') ?? value(env, 'GEMINI_MODEL') ?? 'gemini-3.1-flash-lite', value(env, 'GEMINI_TEACHING_FALLBACK_MODEL') ?? 'gemini-3.5-flash-lite']
      .filter((m) => m !== 'none');
    const unverified = teaching.filter((m) => !FREE_TIER_MODELS.has(m));
    if (unverified.length) reasons.push(`GEMINI_FREE_TIER_ONLY is on and ${unverified.join(', ')} is not a model whose free tier is verified, so Gemini stays off rather than risk a charge.`);
  }
  if (actual === 'gemini' && isOn(env, 'GEMINI_FREE_PLAN')) {
    reasons.push('Gemini is on Google’s free plan (GEMINI_FREE_PLAN=true). Google may use free-plan content to improve its products, so no child’s words are sent. Move the Google project to paid billing, then remove GEMINI_FREE_PLAN.');
  }
  if (actual === 'gemini' && !geminiChildUseApproved(env)) {
    reasons.push('Google’s Gemini API terms do not allow use by or for under-18s. It stays off until GEMINI_CHILD_APP_APPROVED=true and GEMINI_CHILD_USE_PERMISSION records Google’s written permission or the updated terms (a reference and date, not just “yes”).');
  }
  if (actual === 'groq' && !groqChildUseApproved(env)) {
    reasons.push('No child’s words are sent to Groq until you have reviewed its terms and your legal duties towards children. Then set GROQ_CHILD_APP_APPROVED=true and record the review in GROQ_CHILD_USE_REVIEW (who reviewed what, and when, not just “yes”).');
  }
  const needed = SWITCHES[actual];
  if (needed && !isOn(env, needed)) reasons.push(`${VENDORS[actual].name} is switched off. Set ${needed}=true to use it.`);
  if (!list(env, 'PRIVACY_APPROVED_PROVIDERS').has(token)) {
    reasons.push(`Add ${token || 'the server’s host name'} to PRIVACY_APPROVED_PROVIDERS after approving how ${name} handles children’s data${actual === 'openrouter' ? ' (first switch off training in your OpenRouter privacy settings)' : ''}.`);
  }
  if (!groqFree && !(own && isPrivateHost(token)) && !list(env, 'PAID_APPROVED_PROVIDERS').has(token)) {
    reasons.push(`Add ${token || 'the server’s host name'} to PAID_APPROVED_PROVIDERS to allow ${name} to charge you.`);
  }
  return reasons;
}
