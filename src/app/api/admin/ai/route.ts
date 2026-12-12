import { z } from 'zod';
import { ADMIN_COOKIE, cookieValue, sameOrigin, verifyToken } from '@/lib/server/auth';
import { json, provider, reportProblem, runtime, withStorage } from '@/lib/server/runtime';

export const dynamic = 'force-dynamic';
const Body = z.object({ action: z.enum(['check', 'resume']) });

/** Administrator actions on the AI connection. Neither generates any text. */
async function handlePOST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const { config, ledger } = runtime();
  if (!verifyToken(config, 'admin', cookieValue(request, ADMIN_COOKIE))) return json({ error: 'Sign in as administrator.' }, 401);
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: 'The request was incomplete.' }, 400);

  if (parsed.data.action === 'resume') {
    await ledger.clearPause();
    return json({ message: 'The pause is cleared. The next question will be sent to the AI service.' });
  }
  const ai = provider();
  if (!ai) return json({ message: `Switched off. ${[config.ai.missing.length ? `Missing: ${config.ai.missing.join(', ')}.` : '', ...config.ai.blocked].filter(Boolean).join(' ')}` });
  if (!ai.check) return json({ message: `This provider has no free connection check. Ask a question to test ${ai.model}.` });
  const result = await ai.check(request.signal);
  reportProblem(result.ok ? null : result.message);
  return json({ ok: result.ok, message: result.message });
}

export const POST = withStorage(handlePOST);
