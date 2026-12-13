import { z } from 'zod';
import { ADMIN_COOKIE, clientKey, cookieValue, sameOrigin, verifyToken } from '@/lib/server/auth';
import { listReports, reportLimit, saveReport } from '@/lib/server/reports';
import { json, runtime, withStorage } from '@/lib/server/runtime';

export const dynamic = 'force-dynamic';

const Body = z.object({ title: z.string().max(400), question: z.string().max(2000), answer: z.string().min(1).max(8000) });

/** Anyone using the app may report an AI answer, without a code or an account. */
async function handlePOST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  if (!reportLimit.allow(clientKey(runtime().config, request))) return json({ error: 'Too many reports. Try again later.' }, 429);
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return json({ error: 'The report was incomplete.' }, 400);
  await saveReport(body.data);
  return json({ ok: true });
}

/** The person running the app reads what was reported. */
async function handleGET(request: Request) {
  if (!verifyToken(runtime().config, 'admin', cookieValue(request, ADMIN_COOKIE))) return json({ error: 'Sign in as administrator.' }, 401);
  return json({ reports: await listReports() });
}

export const POST = withStorage(handlePOST);
export const GET = withStorage(handleGET);
