/**
 * The local AI for the school portals (class notes, classroom reports and the student's assistant).
 * It is the owner's Qwen model on their own computer, reached only at a private address, so nothing about a
 * student or teacher leaves the machine. It is on by itself only while developing. A live site uses it only
 * if LOCAL_AI_URL names a private address; otherwise every feature falls back to its built-in rules.
 * The live AI teacher (Groq) is not touched by this file.
 */
import { LocalQwenProvider } from '../ai/local-qwen';
import { AIError, type AIProvider } from '../ai/types';
import { hostOf, isPrivateHost } from '../providers/policy';

export const DEFAULT_LOCAL_AI_URL = 'http://127.0.0.1:8000';

type Env = Record<string, string | undefined>;

export function localAIUrl(env: Env = process.env): string | null {
  if (/^(0|false|no|off)$/i.test(env.LOCAL_AI_ENABLED?.trim() ?? '')) return null;
  const set = env.LOCAL_AI_URL?.trim();
  const url = set || (env.NODE_ENV === 'development' ? DEFAULT_LOCAL_AI_URL : '');
  if (!url) return null;
  // Children's and teachers' records may go only to a machine on this network, never to an outside service.
  return isPrivateHost(hostOf(url)) ? url : null;
}

export function localProvider(env: Env = process.env, fetcher?: typeof fetch): AIProvider | null {
  const url = localAIUrl(env);
  return url ? new LocalQwenProvider(url, fetcher) : null;
}

/** One whole answer from the local model, or null when it is off, not running, slow or empty. */
export async function askLocal(system: string, prompt: string, maxTokens = 320, options: { env?: Env; fetcher?: typeof fetch; timeoutMs?: number } = {}): Promise<string | null> {
  const provider = localProvider(options.env, options.fetcher);
  if (!provider) return null;
  const signal = AbortSignal.timeout(options.timeoutMs ?? 45_000);
  try {
    let text = '';
    for await (const chunk of provider.stream({ system, prompt, maxTokens, signal })) if (chunk.type === 'text') text += chunk.text;
    return text.trim() || null;
  } catch (error) {
    if (!(error instanceof AIError) && !signal.aborted && !(error instanceof Error && error.name === 'AbortError')) throw error;
    return null;
  }
}
