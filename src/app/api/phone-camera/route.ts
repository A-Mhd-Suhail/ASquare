import { clientKey, AttemptLimiter, sameOrigin } from '@/lib/server/auth';
import { MAX_SIGNAL, MemoryStore, DatabaseStore, PhoneCameraError, PhoneCameras } from '@/lib/server/phone-camera';
import { json, runtime } from '@/lib/server/runtime';
import { ID_PATTERN, SECRET_PATTERN, type SignalType } from '@/lib/phone-camera/protocol';

export const dynamic = 'force-dynamic';

const g = globalThis as unknown as { __avtPhoneCameras?: PhoneCameras; __avtPhoneLimit?: { create: AttemptLimiter; claim: AttemptLimiter } };

function cameras(): PhoneCameras {
  const { documents, config } = runtime();
  // Many server instances (Vercel) must share sessions through the database; one process can keep them in memory.
  g.__avtPhoneCameras ??= new PhoneCameras(config.stateStore === 'supabase' && documents ? new DatabaseStore(documents) : new MemoryStore());
  return g.__avtPhoneCameras;
}

const SIGNALS: readonly SignalType[] = ['offer', 'answer', 'ice', 'need-offer', 'bye'];

/** The address the phone should open. Needs to be public: a phone cannot reach "localhost" on a Mac. */
function baseUrl(request: Request): { url: string; reachable: boolean } {
  const configured = process.env.PHONE_CAMERA_BASE_URL?.trim().replace(/\/+$/, '');
  const url = configured || new URL(request.url).origin;
  let reachable = false;
  try {
    const u = new URL(url);
    const privateHost = /^(localhost|127\.|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(u.hostname) || u.hostname.endsWith('.local');
    reachable = u.protocol === 'https:' && !privateHost;
  } catch { /* not a URL */ }
  return { url, reachable };
}

/** One door for the whole pairing exchange. Secrets travel in the body, never in an address. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  if (Number(request.headers.get('content-length') ?? 0) > MAX_SIGNAL + 2_000) return json({ error: 'Too large.' }, 413);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.op !== 'string') return json({ error: 'Bad request.' }, 400);
  const limits = (g.__avtPhoneLimit ??= { create: new AttemptLimiter(30, 5 * 60_000), claim: new AttemptLimiter(20, 5 * 60_000) });
  const key = clientKey(runtime().config, request);
  const id = typeof body.id === 'string' && ID_PATTERN.test(body.id) ? body.id : '';
  const secret = typeof body.secret === 'string' && SECRET_PATTERN.test(body.secret) ? body.secret : '';
  try {
    switch (body.op) {
      case 'create': {
        if (!limits.create.allow(key)) return json({ error: 'Too many tries. Wait a few minutes.' }, 429);
        const made = await cameras().create();
        const base = baseUrl(request);
        return json({ ...made, baseUrl: base.url, reachable: base.reachable });
      }
      case 'claim': {
        const token = typeof body.token === 'string' && SECRET_PATTERN.test(body.token) ? body.token : '';
        if (!id || !token) return json({ error: 'This code is not valid.' }, 400);
        if (!limits.claim.allow(key)) return json({ error: 'Too many tries. Wait a few minutes.' }, 429);
        try {
          const claimed = await cameras().claim(id, token);
          limits.claim.succeeded(key);
          return json(claimed);
        } catch (error) {
          if (error instanceof PhoneCameraError) return json({ error: 'This code has expired or was already used. Ask for a new one on the computer.' }, 410);
          throw error;
        }
      }
      case 'send': {
        const type = SIGNALS.find((s) => s === body.type);
        if (!id || !secret || !type || typeof body.data !== 'string') return json({ error: 'Bad request.' }, 400);
        await cameras().send(id, secret, type, body.data);
        return json({ ok: true });
      }
      case 'poll': {
        if (!id || !secret) return json({ error: 'Bad request.' }, 400);
        const after = Number.isInteger(body.after) ? Number(body.after) : 0;
        return json(await cameras().poll(id, secret, after));
      }
      case 'close': {
        if (!id || !secret) return json({ error: 'Bad request.' }, 400);
        await cameras().close(id, secret);
        return json({ ok: true });
      }
      default:
        return json({ error: 'Bad request.' }, 400);
    }
  } catch (error) {
    if (error instanceof PhoneCameraError) return json({ error: error.kind === 'unauthorized' ? 'Not allowed.' : 'This connection has ended.' }, error.kind === 'unauthorized' ? 403 : error.kind === 'gone' ? 410 : 400);
    console.error('phone camera:', error instanceof Error ? error.message : error);
    return json({ error: 'The phone camera service is not available right now.' }, 503);
  }
}
