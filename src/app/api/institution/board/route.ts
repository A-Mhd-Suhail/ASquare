/**
 * Reads one still picture of the classroom board for the teacher, who checks the words before using them.
 * Only for a school that switched the camera on, only when this server has a free picture reader, and only
 * after the teacher says no student is in the picture. The picture is not kept.
 */
import { z } from 'zod';
import { readHandwriting } from '@/lib/ai/groq-vision';
import { AIError } from '@/lib/ai/types';
import { AttemptLimiter, clientKey, cookieValue, sameOrigin } from '@/lib/server/auth';
import { SchoolError } from '@/lib/server/institution';
import { institutions } from '@/lib/server/institution-site';
import { json, runtime, withStorage } from '@/lib/server/runtime';

export const dynamic = 'force-dynamic';
export const maxDuration = 90;

const Ask = z.object({ periodId: z.string().max(40), noStudents: z.literal(true), image: z.string().max(2_000_000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/) });
/** A few pictures a class is plenty, and the free allowance is shared by everyone. */
const perSchool = new AttemptLimiter(20, 24 * 60 * 60_000);

async function handlePOST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const site = institutions();
  const { config, ledger } = runtime();
  const vision = config.vision;
  if (!site || !vision) return json({ error: 'Reading the board is not set up on this site. Type the board words instead.' }, 503);
  const parsed = Ask.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: 'Say that no student is in the picture, then try again.' }, 400);
  let code = '';
  try {
    const me = await site.who(cookieValue(request, 'avt_inst'));
    await site.mayReadBoard(me, parsed.data.periodId);
    code = me.code;
  } catch (error) {
    if (!(error instanceof SchoolError)) throw error;
    return json({ error: error.message }, error.status);
  }
  if (!perSchool.allow(code)) return json({ error: 'Your school has read the most board pictures for today. Type the board words instead.' }, 429);
  const studentRef = `inst-${code}`;
  const verdict = await ledger.reserve({ kind: 'ai', studentRef, sessionRef: `board-${code}`, clientKey: clientKey(config, request) });
  if (!verdict.ok) return json({ error: verdict.message }, 429);
  const started = Date.now();
  let used = { inputTokens: 0, outputTokens: 0 };
  let ok = false;
  try {
    if ((await ledger.countCall(config.callCaps)) !== 'ok') return json({ error: 'The AI reader is busy. Wait a minute and try again.' }, 429);
    const read = await readHandwriting({
      apiKey: vision.apiKey, baseURL: vision.baseURL, model: vision.model, image: Buffer.from(parsed.data.image.slice(parsed.data.image.indexOf(',') + 1), 'base64'), mime: 'image/jpeg', printed: true,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(60_000)]), ...(config.groq.setup.freeTierOnly ? { serviceTier: 'on_demand' as const } : {}),
    });
    used = read;
    ok = true;
    const text = read.lines.map((l) => l.text).join('\n');
    return text ? json({ text }) : json({ error: 'No writing was found. Point the camera at the board and try again.' }, 422);
  } catch (error) {
    if (!(error instanceof AIError)) throw error;
    console.error(`The board could not be read (${error.kind}): ${error.message}`);
    return json({ error: 'The board could not be read. Try again, or type the words.' }, error.kind === 'rate_limited' ? 429 : 502);
  } finally {
    await ledger.recordProvider({ inputTokens: used.inputTokens, outputTokens: used.outputTokens });
    await ledger.settle(verdict.reservation, { model: vision.model, ...used, ok, totalMs: Date.now() - started });
  }
}

export const POST = withStorage(handlePOST);
