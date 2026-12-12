import { DOUBT_SYSTEM, DoubtBody, doubtPrompt } from '@/lib/handwriting/doubt';
import { sameOrigin } from '@/lib/server/auth';
import { runTask } from '@/lib/server/ai-task';
import { json, withStorage } from '@/lib/server/runtime';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** The teacher answers a child's question about one mistake. Words only: no picture is sent. */
async function handlePOST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const parsed = DoubtBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: 'The question was incomplete.' }, 400);
  const body = parsed.data;
  const result = await runTask(request, { purposes: ['teaching'], studentRef: body.studentRef, sessionRef: body.sessionRef, system: DOUBT_SYSTEM, prompt: doubtPrompt(body), maxTokens: 400 });
  if (!result.ok) return json({ error: result.message, code: result.code }, result.status);
  return json({ reply: result.text.replace(/<think>[\s\S]*?<\/think>/g, '').trim().slice(0, 900) });
}

export const POST = withStorage(handlePOST);
