import { z } from 'zod';
import { ACCESS_COOKIE, clientKey, codeMatches, issueToken, sameOrigin, sessionCookie } from '@/lib/server/auth';
import { json, runtime } from '@/lib/server/runtime';
import { securityEvent } from '@/lib/server/security-log';

const Body = z.object({ code: z.string().min(1).max(200) });
const TTL = 60 * 60 * 24 * 30;

export async function POST(request: Request) {
  const { config, attempts } = runtime();
  if (!sameOrigin(request)) { securityEvent('cross_site_blocked', config, request); return json({ error: 'Cross-site requests are not allowed.' }, 403); }
  if (!config.accessCode) return json({ error: 'No access code is set up on this server.' }, 404);
  const guesser = `access:${clientKey(config, request)}`;
  if (!attempts.allow(guesser)) { securityEvent('access_code_throttled', config, request); return json({ error: 'Too many tries. Wait five minutes.' }, 429); }
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !codeMatches(config, 'access', parsed.data.code)) { securityEvent('access_code_failed', config, request); return json({ error: 'That code is not right.' }, 401); }
  attempts.succeeded(guesser);
  const secure = new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie(ACCESS_COOKIE, issueToken(config, 'access', TTL), TTL, secure) });
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie(ACCESS_COOKIE, '', 0, false) });
}
