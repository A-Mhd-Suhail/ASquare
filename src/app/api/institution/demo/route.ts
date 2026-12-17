/** The institution demo. It only ever sees the made-up school: no cookie, no storage, no AI. */
import { z } from 'zod';
import { DATE, DEMO_ROLES, type DemoRole } from '@/lib/institution';
import { AttemptLimiter, clientKey, sameOrigin } from '@/lib/server/auth';
import { Body } from '@/lib/server/institution-actions';
import { runDemo } from '@/lib/server/institution-demo';
import { json, runtime } from '@/lib/server/runtime';

export const dynamic = 'force-dynamic';

const as = z.enum(Object.keys(DEMO_ROLES) as [DemoRole, ...DemoRole[]]);
const who = z.string().regex(/^(ADMIN|HM-\d{2}|[ST]-\d{3,4})$/).optional();
const Ask = z.object({ as, who, today: z.string().regex(DATE), steps: z.array(z.object({ as, who, body: Body })).max(30), next: Body.optional() });
/* Every tab press reads the made-up school again, and a whole class may share one connection. No AI, nothing stored. */
const busy = new AttemptLimiter(600, 60_000);

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  if (!busy.allow(clientKey(runtime().config, request))) return json({ error: 'Too many tries. Wait a minute.' }, 429);
  const parsed = Ask.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: 'Fill in every box.' }, 400);
  const { as: role, who: person, today, steps, next } = parsed.data;
  return json(await runDemo(role, today, steps, next, person));
}
