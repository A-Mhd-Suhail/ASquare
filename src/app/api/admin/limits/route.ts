import { z } from 'zod';
import { ADMIN_COOKIE, cookieValue, sameOrigin, verifyToken } from '@/lib/server/auth';
import { json, runtime, withStorage } from '@/lib/server/runtime';

const count = z.number().int().min(0).max(1_000_000);
const money = z.number().min(0).max(100_000);
const Body = z.strictObject({
  dailyRequests: count, perStudentDaily: count, perSessionRequests: count, perMinute: count,
  dailyUsd: money, monthlyUsd: money, dailySttMinutes: count, dailyTtsChars: z.number().int().min(0).max(100_000_000),
}).partial();

async function handlePUT(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const { config, ledger } = runtime();
  if (!verifyToken(config, 'admin', cookieValue(request, ADMIN_COOKIE))) return json({ error: 'Sign in as administrator.' }, 401);
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: 'Limits must be zero or positive numbers.' }, 400);
  return json({ limits: await ledger.setLimits(parsed.data) });
}

export const PUT = withStorage(handlePUT);
