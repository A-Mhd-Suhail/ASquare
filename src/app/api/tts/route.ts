import { z } from 'zod';
import { LANGUAGE_IDS } from '@/lib/languages';
import { speechLanguage } from '@/lib/speech/narrators';
import { clientKey, mayUsePaidServices, sameOrigin } from '@/lib/server/auth';
import { json, runtime, withStorage } from '@/lib/server/runtime';
import { CONSENT_NEEDED, permission } from '@/lib/server/consent-guard';
import { busy, paused, voiceFailure } from '@/lib/server/voice-guard';
import { redactPersonal } from '@/lib/teaching/safety';
import { AudioCache, type Clip } from '@/lib/voice/cache';
import { synthesise, VoiceError } from '@/lib/voice/server';

export const dynamic = 'force-dynamic';
const Body = z.object({
  text: z.string().trim().min(1).max(600),
  speed: z.number().min(0.5).max(1.5).default(1),
  language: z.enum(LANGUAGE_IDS).default('en'),
  studentRef: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  sessionRef: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
});


/** Speaks one sentence of the teacher's words. */
async function handlePOST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const { config, ledger, slots, audio } = runtime();
  const tts = config.tts;
  if (!tts) return json({ error: 'Server speech is not set up.', code: 'not_configured' }, 503);
  if (!(await mayUsePaidServices(config, request))) return json({ error: 'A grown-up needs to unlock voice in the Parent area.', code: 'access_required' }, 403);
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: 'The request was incomplete.' }, 400);
  const { language, studentRef, sessionRef } = parsed.data;
  const text = redactPersonal(parsed.data.text);
  // A service that cannot speak a language is never sent it: the device voice speaks instead.
  if (tts.languages && ![language, speechLanguage(text, language).slice(0, 2)].every((l) => tts.languages!.some((known) => known === l))) {
    return json({ error: 'The server voice does not speak this language.', code: 'unsupported_language' }, 422);
  }
  const ownPace = tts.appliesSpeed !== false;
  const speed = ownPace ? parsed.data.speed : 1;
  const play = (clip: Clip) => new Response(clip.bytes as BodyInit, {
    headers: { 'content-type': clip.contentType, 'cache-control': 'no-store', ...(ownPace ? {} : { 'x-speech-rate': 'client' }) },
  });

  const permitted = permission(request, studentRef);
  if (!(await permitted('text_to_speech', tts.provider, tts.baseURL))) return json({ error: CONSENT_NEEDED.text_to_speech, code: 'consent_required' }, 403);

  const key = AudioCache.key(tts, text, speed, language);
  const heard = audio.get(key);
  if (heard) return play(heard);

  const resting = await paused('tts', tts.provider);
  if (resting) return resting;
  const release = await slots.tts.acquire(request.signal);
  if (!release) {
    await ledger.recordTurnedAway('tts').catch((e) => console.error('Could not record usage:', e));
    return busy('tts');
  }
  try {
    // Someone else may have asked for the same sentence while this one waited.
    const meanwhile = audio.get(key);
    if (meanwhile) return play(meanwhile);
    const verdict = await ledger.reserve({ kind: 'tts', studentRef, sessionRef, clientKey: clientKey(config, request), ttsChars: text.length });
    if (!verdict.ok) return json({ error: verdict.message, code: verdict.code }, 429);
    const started = Date.now();
    let used: { inputTokens: number; outputTokens: number } | undefined;
    let sent = false;
    const settle = (ok: boolean, billable = false) => ledger.settle(verdict.reservation, { model: tts.model, ttsChars: text.length, ...used, ok, billable, totalMs: Date.now() - started });
    try {
      if (!(await permitted('text_to_speech', tts.provider, tts.baseURL, true))) { await settle(false); return json({ error: CONSENT_NEEDED.text_to_speech, code: 'consent_required' }, 403); }
      sent = !request.signal.aborted;
      const speech = await synthesise(tts, text, speed, language, request.signal, (usage) => { used = usage; });
      const clip = { bytes: new Uint8Array(await new Response(speech.body as BodyInit).arrayBuffer()), contentType: speech.contentType };
      audio.set(key, clip);
      await settle(true);
      return play(clip);
    } catch (error) {
      // Cancelled or timed out after it was sent: the service may bill it all the same.
      await settle(false, sent && (request.signal.aborted || (error instanceof VoiceError && error.mayBeBilled)));
      const handled = error instanceof VoiceError ? await voiceFailure('tts', tts.provider, error) : (console.error('Text to speech failed:', error), null);
      return handled ?? json({ error: 'Speech is not available right now.', code: 'unavailable' }, 502);
    }
  } finally {
    release();
  }
}

export const POST = withStorage(handlePOST);
