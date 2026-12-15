import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { ADMIN_COOKIE, clientKey, cookieValue, sameOrigin, sessionCookie, verifyToken } from '@/lib/server/auth';
import { ClubError } from '@/lib/server/club';
import { campusSecret, club } from '@/lib/server/club-site';
import { institutions } from '@/lib/server/institution-site';
import { SchoolError } from '@/lib/server/institution';
import { json, runtime, withStorage } from '@/lib/server/runtime';

export const dynamic = 'force-dynamic';

const COOKIE = 'avt_campus_admin';
const HOURS = 8;
/**
 * The owner asked for this simple password. It opens only the Campus moderation page: counts and reported
 * posts, with no passwords and no private chats. Set CAMPUS_ADMIN_PASSWORD to choose a stronger one.
 */
const password = () => process.env.CAMPUS_ADMIN_PASSWORD?.trim() || '12345';

const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('login'), password: z.string().min(1).max(200) }),
  z.object({ action: z.literal('logout') }),
  z.object({ action: z.literal('hide'), username: z.string().max(40), id: z.string().max(64), hidden: z.boolean() }),
  z.object({ action: z.literal('suspend'), username: z.string().max(40), suspended: z.boolean() }),
  z.object({ action: z.literal('remove'), username: z.string().max(40) }),
  z.object({ action: z.literal('scout'), id: z.string().regex(/^scout-[a-f0-9]{32}$/), approved: z.boolean(), code: z.string().max(200).default('') }),
  z.object({ action: z.literal('institution'), institution: z.string().regex(/^INS-[A-Z0-9]{6}$/), status: z.enum(['approved', 'rejected', 'pending']), code: z.string().max(200).default('') }),
]);

/** Letting an adult see students' work needs its own secret: the simple moderation password is not enough. */
const approvalCode = () => { const code = process.env.RECRUITER_APPROVAL_CODE?.trim() ?? ''; return code.length >= 8 ? code : ''; };
const sign = (expires: string) => createHmac('sha256', campusSecret()).update(`campus-admin|${expires}|${password()}`).digest('base64url');
const same = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
function signedIn(request: Request): boolean {
  const [expires, signature] = (cookieValue(request, COOKIE) ?? '').split('.');
  return Boolean(expires && signature) && Number(expires) * 1000 > Date.now() && same(signature, sign(expires));
}
const cookie = (request: Request, token: string, seconds: number) => ({ 'set-cookie': sessionCookie(COOKIE, token, seconds, new URL(request.url).protocol === 'https:') });
const OFF = () => json({ error: 'Nebula Network is not set up on this site yet.' }, 503);

async function handleGET(request: Request) {
  const site = club();
  if (!site) return OFF();
  if (!signedIn(request)) return json({ error: 'Log in as admin.' }, 401);
  return json({ ...await site.overview(), institutions: await institutions()?.applications() ?? [], canApprove: Boolean(approvalCode()) });
}

async function handlePOST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const site = club();
  if (!site) return OFF();
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: 'Fill in every box.' }, 400);
  const body = parsed.data;
  if (body.action === 'logout') return json({ ok: true }, 200, cookie(request, '', 0));
  if (body.action === 'login') {
    const { config, attempts } = runtime();
    const key = `campus-admin|${clientKey(config, request)}`;
    if (!attempts.allow(key)) return json({ error: 'Too many tries. Wait a few minutes.' }, 429);
    if (!same(body.password, password())) return json({ error: 'That password is not right.' }, 401);
    attempts.succeeded(key);
    const expires = String(Math.floor(Date.now() / 1000) + HOURS * 3600);
    return json({ ok: true }, 200, cookie(request, `${expires}.${sign(expires)}`, HOURS * 3600));
  }
  if (!signedIn(request)) return json({ error: 'Log in as admin.' }, 401);
  try {
    if (body.action === 'scout' || body.action === 'institution') {
      if (body.action === 'scout' ? body.approved : body.status === 'approved') {
        if (!approvalCode()) return json({ error: 'Set RECRUITER_APPROVAL_CODE (8 letters or more) on the server to approve recruiters.' }, 503);
        const { config, attempts } = runtime();
        const key = `scout-approve|${clientKey(config, request)}`;
        if (!attempts.allow(key)) return json({ error: 'Too many tries. Wait a few minutes.' }, 429);
        if (!same(body.code, approvalCode())) return json({ error: 'That approval code is not right.' }, 401);
        attempts.succeeded(key);
      }
      if (body.action === 'scout') await site.approveScout(body.id, body.approved);
      else await institutions()?.decide(body.institution, body.status);
    } else if (body.action === 'remove') {
      // Deleting cannot be undone, so the simple moderation password is not enough here either.
      const { config } = runtime();
      if (!verifyToken(config, 'admin', cookieValue(request, ADMIN_COOKIE))) return json({ error: 'To delete a profile, first sign in under Usage and limits with the administrator passcode.' }, 401);
      await site.removeMember(body.username);
    } else if (body.action === 'hide') await site.hidePost(body.username, body.id, body.hidden);
    else await site.suspend(body.username, body.suspended);
  } catch (error) {
    if (!(error instanceof ClubError) && !(error instanceof SchoolError)) throw error;
    return json({ error: error.message }, error.status);
  }
  return json({ ok: true });
}

export const GET = withStorage(handleGET);
export const POST = withStorage(handlePOST);
