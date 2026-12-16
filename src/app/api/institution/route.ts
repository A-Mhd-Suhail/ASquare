import { AttemptLimiter, clientKey, cookieValue, sameOrigin, sessionCookie } from '@/lib/server/auth';
import { SchoolError } from '@/lib/server/institution';
import { Body, act } from '@/lib/server/institution-actions';
import { institutions, localAIOn } from '@/lib/server/institution-site';
import { json, runtime, withStorage } from '@/lib/server/runtime';

export const dynamic = 'force-dynamic';

const COOKIE = 'avt_inst';
const registering = new AttemptLimiter(6, 60 * 60_000);
const busy = new AttemptLimiter(120, 60_000);
const OFF = () => json({ error: 'The institution portal is not set up on this site yet.' }, 503);
const SLOW = () => json({ error: 'Too many tries. Wait a few minutes.' }, 429);
const secure = (request: Request) => new URL(request.url).protocol === 'https:';

async function answer(work: () => Promise<Response>) {
  try { return await work(); } catch (error) {
    if (!(error instanceof SchoolError)) throw error;
    return json({ error: error.message }, error.status);
  }
}

async function handleGET(request: Request) {
  const site = institutions();
  if (!site) return OFF();
  return answer(async () => json({ ...await site.view(await site.who(cookieValue(request, COOKIE)), localAIOn()), boardReader: Boolean(runtime().config.vision) }));
}

async function handlePOST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const site = institutions();
  if (!site) return OFF();
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: 'Fill in every box.' }, 400);
  const body = parsed.data;
  const { config, attempts } = runtime();
  const signedIn = (made: { token: string; maxAge: number }) => json({ ok: true }, 200, { 'set-cookie': sessionCookie(COOKIE, made.token, made.maxAge, secure(request)) });
  return answer(async () => {
    if (body.action === 'logout') return json({ ok: true }, 200, { 'set-cookie': sessionCookie(COOKIE, '', 0, secure(request)) });
    if (body.action === 'register') {
      if (!registering.allow(clientKey(config, request))) return SLOW();
      return json(await site.register(body));
    }
    if (body.action === 'login') {
      const key = `inst|${body.institution.trim().toUpperCase()}|${body.id.trim().toUpperCase()}`;
      if (!attempts.allow(key)) return SLOW();
      const made = await site.logIn(body.institution, body.id, body.password, body.parent);
      attempts.succeeded(key);
      return signedIn(made);
    }
    const me = await site.who(cookieValue(request, COOKIE));
    if (!busy.allow(`${me.code}|${me.person.id}`)) return SLOW();
    return json(await act(site, me, body));
  });
}

export const GET = withStorage(handleGET);
export const POST = withStorage(handlePOST);
