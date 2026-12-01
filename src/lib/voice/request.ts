import { VoiceError } from './types';

const TIMEOUT_MS = 30_000;

/** One request to a speech service, with every failure turned into a VoiceError. Never retries. */
export async function voiceRequest(what: 'transcription' | 'speech', url: string, init: RequestInit, signal: AbortSignal): Promise<Response> {
  let response: Response;
  const limit = AbortSignal.timeout(TIMEOUT_MS);
  try {
    response = await fetch(url, { method: 'POST', ...init, signal: AbortSignal.any([signal, limit]) });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new VoiceError('unavailable', `${what} service could not be reached`, undefined, limit.aborted);
  }
  if (response.ok) return response;
  // The body is not copied into the message: it may repeat what the child said.
  await response.body?.cancel().catch(() => undefined);
  const { status } = response;
  const seconds = Number(response.headers.get('retry-after'));
  const kind = status === 401 || status === 403 ? 'auth' : status === 402 ? 'quota' : status === 429 ? 'rate_limited' : status < 500 ? 'bad_request' : 'unavailable';
  throw new VoiceError(kind, `${what} failed with status ${status}`, seconds > 0 ? seconds * 1000 : undefined);
}

export const fileName = (audio: Blob) => `question.${audio.type.includes('mp4') ? 'mp4' : audio.type.includes('wav') ? 'wav' : audio.type.includes('ogg') ? 'ogg' : 'webm'}`;

export const endpoint = (base: string, path: string) => `${base.replace(/\/$/, '')}${path}`;
