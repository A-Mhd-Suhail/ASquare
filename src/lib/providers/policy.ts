/**
 * The one place that decides whether this app may send anything to an outside
 * service. Nothing is on by default: the operator approves each vendor, for
 * privacy and separately for spending. The facts behind these rules, with
 * sources and the date they were checked, are in docs/AI-PROVIDERS.md.
 */

export type Env = Record<string, string | undefined>;

export type Vendor = 'gemini' | 'anthropic' | 'sarvam' | 'azure' | 'openai-compatible';

export interface VendorPolicy {
  name: string;
  terms: string;
  /** What the terms say about children, shown to the person setting the app up. */
  children: string;
}

export const VENDORS: Record<Vendor, VendorPolicy> = {
  gemini: {
    name: 'Google Gemini',
    terms: 'https://ai.google.dev/gemini-api/terms',
    children: 'The terms effective 23 March 2026 forbid use in a service directed to, or likely to be accessed by, anyone under 18.',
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

/** Providers kept for later use. Each needs its own switch as well as the approvals. */
const SWITCHES: Partial<Record<Vendor, string>> = { azure: 'AZURE_SPEECH_ENABLED', anthropic: 'ANTHROPIC_ENABLED' };

/**
 * Both halves are needed: the switch, and a written record of what permits it.
 * A key, or a bare "true", never opens Gemini by itself.
 */
export function geminiChildUseApproved(env: Env): boolean {
  return isOn(env, 'GEMINI_CHILD_APP_APPROVED') && (value(env, 'GEMINI_CHILD_USE_PERMISSION')?.length ?? 0) >= 12;
}

/**
 * Why a vendor may not be used yet. Empty means it may.
 * OpenAI compatible servers are approved by host name, since each is a different service.
 */
export function blockers(vendor: Vendor, env: Env, baseURL?: string): string[] {
  const reasons: string[] = [];
  const own = vendor === 'openai-compatible';
  const token = own ? hostOf(baseURL) : vendor;
  const name = own ? token || 'this server' : VENDORS[vendor].name;
  if (vendor === 'gemini' && !geminiChildUseApproved(env)) {
    reasons.push('Google’s Gemini API terms do not allow use by or for under-18s. It stays off until GEMINI_CHILD_APP_APPROVED=true and GEMINI_CHILD_USE_PERMISSION records Google’s written permission or the updated terms (a reference and date, not just “yes”).');
  }
  const needed = vendor === 'gemini' ? undefined : SWITCHES[vendor];
  if (needed && !isOn(env, needed)) reasons.push(`${name} is switched off. Set ${needed}=true to use it.`);
  if (!list(env, 'PRIVACY_APPROVED_PROVIDERS').has(token)) {
    reasons.push(`Add ${token || 'the server’s host name'} to PRIVACY_APPROVED_PROVIDERS after approving how ${name} handles children’s data.`);
  }
  if (!(own && isPrivateHost(token)) && !list(env, 'PAID_APPROVED_PROVIDERS').has(token)) {
    reasons.push(`Add ${token || 'the server’s host name'} to PAID_APPROVED_PROVIDERS to allow ${name} to charge you.`);
  }
  return reasons;
}
