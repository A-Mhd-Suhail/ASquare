import { asLanguage } from '@/lib/languages';
import { inspectRecording } from '@/lib/voice/audio';
import { sttModel } from '@/lib/voice/groq';
import { clientKey, mayUsePaidServices, sameOrigin } from '@/lib/server/auth';
import { json, runtime, withStorage } from '@/lib/server/runtime';
import { CONSENT_NEEDED, permission } from '@/lib/server/consent-guard';
import { busy, paused, voiceFailure } from '@/lib/server/voice-guard';
import { redactPersonal } from '@/lib/teaching/safety';
import { judgeTranscript, UNCLEAR_MESSAGE } from '@/lib/voice/transcript';
import { transcribe, VoiceError } from '@/lib/voice/server';

export const dynamic = 'force-dynamic';
// Vercel refuses request bodies over 4.5 MB before the app sees them.
const MAX_BYTES = process.env.VERCEL ? 4_300_000 : 6 * 1024 * 1024;
/** The browser records at most twenty seconds, which compresses to far less than this. */
const MAX_COMPRESSED_BYTES = 2 * 1024 * 1024;
/** Thirty seconds of the 16 kHz recording the browser sends: the shortest limit among the providers. */
const MAX_WAV_BYTES = 30 * 32_000 + 44;
const REF = /^[A-Za-z0-9_-]{8,64}$/;

/** Turns one short recording into text. The audio is not stored. */
async function handlePOST(request: Request) {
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
  if (audio.size > (audio.type.includes('wav') ? MAX_WAV_BYTES : stt.checkRecording ? MAX_COMPRESSED_BYTES : MAX_BYTES)) return json({ error: 'The recording is too long.' }, 413);
  if (stt.checkRecording) {
    const found = inspectRecording(new Uint8Array(await audio.arrayBuffer()), audio.type);
    if (found === 'unreadable') return json({ error: 'That recording could not be read. Please try again or type your question.', code: 'bad_audio' }, 415);
    // Nothing to hear: nothing is sent or charged.
    if (found === 'silent') return json({ text: '', ms: 0 });
  }

  const permitted = permission(request, studentRef);
  if (!(await permitted('speech_to_text', stt.provider, stt.baseURL))) return json({ error: CONSENT_NEEDED.speech_to_text, code: 'consent_required' }, 403);

  // Always the learner's chosen language: automatic detection misread Tamil and Telugu.
  const language = asLanguage(form?.get('language'));
  const model = stt.provider === 'groq' ? sttModel(stt, language) : stt.model;
  const sttPerMinute = model === stt.accuracy?.model ? stt.accuracy.perMinute : undefined;

  const resting = await paused('stt', stt.provider);
  if (resting) return resting;
  const release = await slots.stt.acquire(request.signal);
  if (!release) {
    await ledger.recordTurnedAway('stt').catch((e) => console.error('Could not record usage:', e));
    return busy('stt');
  }
  try {
    // The client's duration is only a hint: never bill less than the size implies.
    const billed = Math.min(120, Math.max(Number.isFinite(seconds) ? seconds : 0, audio.size / 32_000, 1));
    const verdict = await ledger.reserve({ kind: 'stt', studentRef, sessionRef, clientKey: clientKey(config, request), sttSeconds: billed, sttPerMinute });
    if (!verdict.ok) return json({ error: verdict.message, code: verdict.code }, 429);
    const started = Date.now();
    let used: { inputTokens: number; outputTokens: number } | undefined;
    let sent = false;
    const settle = (ok: boolean, billable = false) => ledger.settle(verdict.reservation, { model, sttSeconds: billed, ...used, ok, billable, totalMs: Date.now() - started });
    try {
      // Checked again as it leaves: permission may have been withdrawn while this waited.
      if (!(await permitted('speech_to_text', stt.provider, stt.baseURL, true))) { await settle(false); return json({ error: CONSENT_NEEDED.speech_to_text, code: 'consent_required' }, 403); }
      sent = !request.signal.aborted;
      const text = await transcribe(stt, audio, language, request.signal, (usage) => { used = usage; });
      await settle(true);
      // Garbled output is never sent on as a question: the child is asked to say it again.
      if (judgeTranscript(text, language) === 'unclear') return json({ text: '', unclear: true, message: UNCLEAR_MESSAGE[language === 'ta' || language === 'te' ? language : 'en'], ms: Date.now() - started });
      return json({ text: redactPersonal(text), ms: Date.now() - started });
    } catch (error) {
      // Cancelled or timed out after it was sent: the service may bill it all the same.
      await settle(false, sent && (request.signal.aborted || (error instanceof VoiceError && error.mayBeBilled)));
      const handled = error instanceof VoiceError ? await voiceFailure('stt', stt.provider, error) : (console.error('Speech to text failed:', error), null);
      return handled ?? json({ error: 'I could not understand the recording. Please try again or type your question.', code: 'unavailable' }, 502);
    }
  } finally {
    release();
  }
}

export const POST = withStorage(handlePOST);
