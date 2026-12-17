import { cookieValue, ACCESS_COOKIE, ADMIN_COOKIE, mayUsePaidServices, verifyToken } from '@/lib/server/auth';
import { json, runtime } from '@/lib/server/runtime';
import { providerChain } from '@/lib/server/chain-status';

export const dynamic = 'force-dynamic';

/** Configuration facts the browser may know. Never includes secrets. */
export async function GET(request: Request) {
  const { config, ledger, consents, problem } = runtime();
  const unlocked = await mayUsePaidServices(config, request);
  const adminSignedIn = verifyToken(config, 'admin', cookieValue(request, ADMIN_COOKIE));
  const pause = await ledger.pause(config.ai.identity).catch(() => null);
  const chain = await providerChain(config, ledger, consents, adminSignedIn);
  const trusted = unlocked || adminSignedIn;
  // The reasons can name the operator's own servers.
  const why = (reasons: string[]) => (trusted || !reasons.length ? reasons : ['Unlock the AI teacher or sign in as administrator to see what is needed.']);
  const speech = (setup: typeof config.voice.stt) => ({ ...setup, blocked: why(setup.blocked) });
  return json({
    ai: {
      requested: config.ai.requested, configured: config.ai.provider !== null, provider: config.ai.provider, model: config.ai.provider ? config.ai.model : null,
      missing: config.ai.missing, blocked: why(config.ai.blocked), priceKnown: config.pricing.known,
      paused: pause ? { until: pause.until, reason: pause.reason } : null,
      problem: trusted ? problem : null,
    },
    chain,
    backup: { enabled: config.backup.enabled, ready: config.backup.provider !== null, missing: config.backup.missing },
    groq: config.groq,
    gemini: config.gemini,
    mock: config.ai.provider === 'mock',
    vision: config.vision !== null,
    teachingMode: config.teachingMode,
    voice: {
      serverStt: config.stt !== null, serverTts: config.tts !== null, browserCloud: config.browserCloudSpeech, stt: speech(config.voice.stt), tts: speech(config.voice.tts),
      ttsLanguages: config.tts?.languages ?? null,
    },
    access: {
      unlocked,
      codeRequired: Boolean(config.accessCode),
      codeAccepted: verifyToken(config, 'access', cookieValue(request, ACCESS_COOKIE)),
      closedWithoutSetup: config.production && !config.accessCode && !config.supabase && !config.allowAnonymousAI,
    },
    admin: { configured: Boolean(config.adminPasscode), signedIn: adminSignedIn },
    cloud: { configured: config.supabase !== null },
  });
}
