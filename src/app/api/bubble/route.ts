import { z } from 'zod';
import { AttemptLimiter, clientKey } from '@/lib/server/auth';
import { SchoolError } from '@/lib/server/institution';
import { act } from '@/lib/server/institution-actions';
import { institutions } from '@/lib/server/institution-site';
import { json, runtime, withStorage } from '@/lib/server/runtime';

/**
 * Smart Bubble robot API. The robot sends its key as `Authorization: Bearer <key>` and acts as ONE student:
 * it can read that student's context, ask a teacher a doubt and answer a pop-up quiz. It cannot do anything else.
 * Hardware side: NOT VERIFIED (no robot was available to test with). See docs/SMART-BUBBLE.md.
 */
export const dynamic = 'force-dynamic';

const wrong = new AttemptLimiter(10, 10 * 60_000);
const busy = new AttemptLimiter(120, 60_000);
const Do = z.discriminatedUnion('action', [
  z.object({ action: z.literal('doubt'), to: z.string().max(64), text: z.string().min(1).max(1000) }).strict(),
  z.object({ action: z.literal('answer-quiz'), id: z.string().max(64), choice: z.number().int().min(0).max(3) }).strict(),
]);

const keyOf = (request: Request) => (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim();

async function robot(request: Request) {
  const site = institutions();
  if (!site) throw new SchoolError('The institution portal is not set up on this site yet.', 503);
  const who = clientKey(runtime().config, request);
  const tries = `bubble|${who}`;
  if (!wrong.allow(tries)) throw new SchoolError('Too many wrong keys. Wait ten minutes.', 429);
  const me = await site.bubble(keyOf(request));
  wrong.succeeded(tries);
  if (!busy.allow(`${me.code}|${me.person.id}|bubble`)) throw new SchoolError('Too many requests.', 429);
  return { site, me };
}

const answer = async (work: () => Promise<Response>) => {
  try { return await work(); } catch (error) {
    if (!(error instanceof SchoolError)) throw error;
    return json({ error: error.message }, error.status, { 'cache-control': 'no-store' });
  }
};

async function handleGET(request: Request) {
  return answer(async () => {
    const { site, me } = await robot(request);
    const v = await site.view(me);
    // Only what a robot needs: no other student's data, no password, no staff records.
    return json({
      student: { id: v.me.id, name: v.me.name, className: v.me.className },
      timetable: v.periods.filter((p) => p.className === v.me.className),
      homework: v.homework,
      points: v.standing?.points ?? 0,
      quizzes: v.quizzes.filter((q) => q.open),
      teachers: v.people.filter((p) => p.role === 'teacher').map((p) => ({ id: p.id, name: p.name, subjects: p.subjects })),
      doubts: v.doubts.filter((d) => d.fromId === v.me.id),
      learning: v.learning ?? null,
    }, 200, { 'cache-control': 'no-store' });
  });
}

async function handlePOST(request: Request) {
  return answer(async () => {
    const { site, me } = await robot(request);
    const parsed = Do.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Send {"action":"doubt"|"answer-quiz", ...}.' }, 400);
    return json(await act(site, me, parsed.data) ?? { ok: true }, 200, { 'cache-control': 'no-store' });
  });
}

export const GET = withStorage(handleGET);
export const POST = withStorage(handlePOST);
