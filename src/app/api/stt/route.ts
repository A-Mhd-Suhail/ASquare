import { asLanguage } from '@/lib/languages';
import { clientKey, mayUsePaidServices, sameOrigin } from '@/lib/server/auth';
import { json, runtime } from '@/lib/server/runtime';
import { busy, paused, voiceFailure } from '@/lib/server/voice-guard';
import { redactPersonal } from '@/lib/teaching/safety';
import { transcribe, VoiceError } from '@/lib/voice/server';

export const dynamic = 'force-dynamic';
const MAX_BYTES = 6 * 1024 * 1024;
/** Thirty seconds of the 16 kHz recording the browser sends: the shortest limit among the providers. */
const MAX_WAV_BYTES = 30 * 32_000 + 44;
const REF = /^[A-Za-z0-9_-]{8,64}$/;

/** Turns one short recording into text. The audio is not stored. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const { config, ledger, slots } = runtime();
  const stt = config.stt;
  if (!stt) return json({ error: 'Server speech recognition is not set up.', code: 'not_configured' }, 503);
  if (!(await mayUsePaidServices(config, request))) return json({ error: 'A grown-up needs to unlock voice in the Parent area.', code: 'access_required' }, 403);
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES) return json({ error: 'The recording is too long.' }, 413);

  const form = await request.formData().catch(() => null);
  const audio = form?.get('audio');
  const studentRef = String(form?.get('studentRef') ?? '');
  const sessionRef = String(form?.get('sessionRef') ?? '');
  const seconds = Number(form?.get('seconds') ?? 0);
  if (!(audio instanceof Blob) || audio.size === 0 || !REF.test(studentRef) || !REF.test(sessionRef)) return json({ error: 'No recording was received.' }, 400);
  if (!/^audio\/|^video\/(webm|mp4)/.test(audio.type)) return json({ error: 'That is not an audio recording.' }, 415);
  if (audio.size > (audio.type.includes('wav') ? MAX_WAV_BYTES : MAX_BYTES)) return json({ error: 'The recording is too long.' }, 413);

  const resting = await paused('stt', stt.provider);
  if (resting) return resting;
  const release = await slots.stt.acquire(request.signal);
  if (!release) return busy('stt');
  try {
    // The client's duration is only a hint: never bill less than the size implies.
    const billed = Math.min(120, Math.max(Number.isFinite(seconds) ? seconds : 0, audio.size / 32_000, 1));
    const verdict = await ledger.reserve({ kind: 'stt', studentRef, sessionRef, clientKey: clientKey(config, request), sttSeconds: billed });
    if (!verdict.ok) return json({ error: verdict.message, code: verdict.code }, 429);
    const started = Date.now();
    const settle = (ok: boolean) => ledger.settle(verdict.reservation, { model: stt.model, sttSeconds: billed, ok, totalMs: Date.now() - started });
    try {
      const text = await transcribe(stt, audio, asLanguage(form?.get('language')), request.signal);
      await settle(true);
      return json({ text: redactPersonal(text), ms: Date.now() - started });
    } catch (error) {
      await settle(false);
      const handled = error instanceof VoiceError ? await voiceFailure('stt', stt.provider, error) : (console.error('Speech to text failed:', error), null);
      return handled ?? json({ error: 'I could not understand the recording. Please try again or type your question.', code: 'unavailable' }, 502);
    }
  } finally {
    release();
  }
}
