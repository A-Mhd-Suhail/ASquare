import type { VoiceError } from '../voice/types';
import { reportProblem, runtime, json } from './runtime';

type Role = 'stt' | 'tts';
const identity = (role: Role, provider: string) => `voice:${role}:${provider}`;
const NOUN = { stt: 'Speech recognition', tts: 'Speech' };

const BUSY = {
  stt: 'Lots of children are talking right now. Type your question, or try the microphone again in a moment.',
  tts: 'The speaking service is busy for a moment.',
};
const USED_UP = { stt: 'Voice is not available for now. You can still type your question.', tts: 'The speaking service is not available for now.' };

const refusal = (message: string, code: string) => json({ error: message, code }, 429);
export const busy = (role: Role) => refusal(BUSY[role], 'rate_limited');

/** A response if this service is resting after a limit, so it is not called again too soon. */
export async function paused(role: Role, provider: string) {
  const pause = await runtime().ledger.pause(identity(role, provider));
  if (!pause) return null;
  return pause.reason === 'quota' ? refusal(USED_UP[role], 'quota_exhausted') : busy(role);
}

/** Turns a provider failure into what the child sees, pausing or alerting the grown-up as needed. */
export async function voiceFailure(role: Role, provider: string, error: VoiceError) {
  console.error(`${NOUN[role]} failed (${error.kind}): ${error.message}`);
  const { ledger } = runtime();
  const rest = (ms: number, reason: 'quota' | 'rate_limit') => ledger.setPause(identity(role, provider), new Date(Date.now() + ms), reason).catch((e) => console.error('Could not record the pause:', e));
  if (error.kind === 'rate_limited') {
    await rest(Math.min(10 * 60_000, Math.max(5_000, error.retryAfterMs ?? 30_000)), 'rate_limit');
    return busy(role);
  }
  if (error.kind === 'quota') {
    // The service says retrying will not help until credit or quota is restored.
    await rest(60 * 60_000, 'quota');
    reportProblem(`${NOUN[role]}: the provider says the credit or quota is used up.`);
    return refusal(USED_UP[role], 'quota_exhausted');
  }
  if (error.kind === 'auth') reportProblem(`${NOUN[role]}: the provider rejected the key.`);
  return null;
}
