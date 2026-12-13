import { z } from 'zod';
import { AttemptLimiter, clientKey, cookieValue, sameOrigin, sessionCookie } from '@/lib/server/auth';
import { ClubError } from '@/lib/server/club';
import { club } from '@/lib/server/club-site';
import { json, runtime, withStorage } from '@/lib/server/runtime';
import { INTERESTS, type InterestKind } from '@/lib/talent';

export const dynamic = 'force-dynamic';

const COOKIE = 'avt_scout';
const short = z.string().max(120);
const password = z.string().min(1).max(200);
const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('apply'), company: short, person: short, email: short, password }),
  z.object({ action: z.literal('login'), email: short, password }),
  z.object({ action: z.literal('logout') }),
  z.object({ action: z.literal('interest'), username: z.string().max(40), kind: z.enum(Object.keys(INTERESTS) as [InterestKind, ...InterestKind[]]), message: z.string().max(2000) }),
]);
const applying = new AttemptLimiter(10, 60 * 60_000);
const OFF = () => json({ error: 'The Talent Hub is not set up on this site yet.' }, 503);
const SLOW = () => json({ error: 'Too many tries. Wait a few minutes.' }, 429);
const secure = (request: Request) => new URL(request.url).protocol === 'https:';

async function answer(work: () => Promise<Response>) {
  try { return await work(); } catch (error) {
    if (!(error instanceof ClubError)) throw error;
    return json({ error: error.message }, error.status);
  }
}

async function handleGET(request: Request) {
  const site = club();
  if (!site) return OFF();
  return answer(async () => json(await site.talent(await site.whoScout(cookieValue(request, COOKIE)))));
}

async function handlePOST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const site = club();
  if (!site) return OFF();
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: 'Fill in every box.' }, 400);
  const body = parsed.data;
  const { config, attempts } = runtime();
  const signedIn = (made: { token: string; maxAge: number }) => json({ ok: true }, 200, { 'set-cookie': sessionCookie(COOKIE, made.token, made.maxAge, secure(request)) });
  return answer(async () => {
    if (body.action === 'logout') return json({ ok: true }, 200, { 'set-cookie': sessionCookie(COOKIE, '', 0, secure(request)) });
    if (body.action === 'apply') {
      if (!applying.allow(clientKey(config, request))) return SLOW();
      return signedIn(await site.applyScout(body));
    }
    if (body.action === 'login') {
      const key = `scout|${body.email.trim().toLowerCase()}`;
      if (!attempts.allow(key)) return SLOW();
      const made = await site.scoutLogIn(body.email, body.password);
      attempts.succeeded(key);
      return signedIn(made);
    }
    await site.interest(await site.whoScout(cookieValue(request, COOKIE)), body.username, body.kind, body.message);
    return json({ ok: true });
  });
}

export const GET = withStorage(handleGET);
export const POST = withStorage(handlePOST);
