import { z } from 'zod';
import { BOARD_IDS, CLASS_IDS, isUpperSchool } from '@/lib/grades';
import { LANGUAGE_IDS } from '@/lib/languages';
import { sameOrigin } from '@/lib/server/auth';
import { runTask } from '@/lib/server/ai-task';
import { json, withStorage } from '@/lib/server/runtime';
import { MARK_SYSTEM, markPrompt, parseMarks } from '@/lib/tests/generate';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const REF = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);
const Body = z.object({
  grade: z.enum(CLASS_IDS), language: z.enum(LANGUAGE_IDS), studentRef: REF, sessionRef: REF, board: z.enum(BOARD_IDS).optional(),
  items: z.array(z.object({ id: z.string().max(20), question: z.string().max(600), expected: z.string().max(200), given: z.string().max(400) })).min(1).max(10),
});

async function handlePOST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: 'The request was incomplete.' }, 400);
  const { grade, language, studentRef, sessionRef, items, board } = parsed.data;
  const result = await runTask(request, { purposes: ['tests'], studentRef, sessionRef, system: MARK_SYSTEM, prompt: markPrompt(grade, language, items, board), maxTokens: isUpperSchool(grade) ? 4_000 : 2_000, effort: 'medium' });
  if (!result.ok) return json({ error: result.message, code: result.code }, result.status);
  return json({ marks: parseMarks(result.text, items.map((i) => i.id)), model: result.model });
}

export const POST = withStorage(handlePOST);
