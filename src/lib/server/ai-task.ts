/**
 * One whole answer from the AI teacher, for work that is not a streamed lesson:
 * making a test and marking written answers. It passes the same gates as a lesson
 * (setup, who may spend, a parent's permission, limits) before anything is sent.
 */
import { AIError, type AIProvider } from '../ai/types';
import { mayUsePaidServices, clientKey } from './auth';
import { CONSENT_NEEDED, permission } from './consent-guard';
import type { Purpose } from './consent';
import { reportProblem, runtime } from './runtime';
import { teacherFor } from './teacher';
import { quotaResumeAt } from './ledger';

export type TaskResult =
  | { ok: true; text: string; model: string }
  | { ok: false; status: number; code: string; message: string };

const refused = (status: number, code: string, message: string): TaskResult => ({ ok: false, status, code, message });
const BUSY = refused(429, 'rate_limited', 'The AI teacher is busy. Wait a minute and try again.');

/** What a child is told when the free allowance is used up. Plain words, no provider names or codes. */
const PAUSED = 'Your AI teacher is paused for now because today’s free usage limit has been reached. Your lesson is saved. The teacher will be back when the free limit resets.';

const MESSAGES: Partial<Record<AIError['kind'], TaskResult>> = {
  quota_exhausted: refused(429, 'quota_exhausted', PAUSED),
  rate_limited: BUSY,
  timeout: refused(504, 'ai_timeout', 'The AI teacher took too long. Please try again.'),
  auth: refused(503, 'ai_setup', 'The AI teacher is not set up correctly. A grown-up should check the Parent area.'),
  model_unavailable: refused(503, 'ai_setup', 'The AI teacher is not set up correctly. A grown-up should check the Parent area.'),
};

export async function runTask(request: Request, input: {
  purposes: Purpose[]; studentRef: string; sessionRef: string; system: string; prompt: string; maxTokens: number; effort?: 'medium';
}): Promise<TaskResult> {
  const { ledger, slots } = runtime();
  // The teacher this student's parent chose.
  const teacher = await teacherFor(request, input.studentRef);
  const { config } = teacher;
  const main = teacher.provider;
  if (!main) return refused(503, 'ai_not_configured', 'This needs the AI teacher, which is not set up. A grown-up can check the Parent area.');
  if (!(await mayUsePaidServices(config, request))) return refused(403, 'access_required', 'A grown-up needs to unlock the AI teacher in the Parent area.');

  const permitted = permission(request, input.studentRef);
  const addressOf = (p: AIProvider) => (p.id === config.ai.provider ? config.ai.baseURL : config.backup.baseURL);
  const missing = async (p: AIProvider, sending: boolean) => {
    for (const purpose of input.purposes) if (!(await permitted(purpose, p.id, addressOf(p), sending))) return purpose;
    return null;
  };
  const needed = await missing(main, false);
  if (needed) return refused(403, 'consent_required', CONSENT_NEEDED[needed]);

  const identity = config.ai.identity;
  const paused = await ledger.pause(identity);
  if (paused) return paused.reason === 'quota' ? MESSAGES.quota_exhausted! : BUSY;
  const turn = await slots.ai.acquire(request.signal);
  if (!turn) return BUSY;
  try {
    const verdict = await ledger.reserve({ kind: 'ai', studentRef: input.studentRef, sessionRef: input.sessionRef, clientKey: clientKey(config, request) });
    if (!verdict.ok) return refused(429, verdict.code, verdict.message);
    const started = Date.now();
    let inputTokens = 0;
    let outputTokens = 0;
    let model = main.model;
    let ok = false;
    try {
      const backup = teacher.backup;
      // The second model stands in for an outage only, never to get round a limit.
      const order = backup ? [main, backup] : [main];
      let failure: AIError = new AIError('unavailable', 'No answer.');
      for (const [index, current] of order.entries()) {
        if (index > 0 && !['unavailable', 'timeout', 'model_unavailable'].includes(failure.kind)) break;
        if ((await missing(current, false)) !== null) break;
        const counted = await ledger.countCall(config.callCaps);
        if (counted !== 'ok') return BUSY;
        await missing(current, true);
        model = current.model;
        const system = current.replyRules ? `${input.system}\n\n${current.replyRules}` : input.system;
        const timeout = new AbortController();
        const timer = setTimeout(() => timeout.abort(), Math.max(config.ai.timeoutMs, 30_000));
        let text = '';
        let used = { inputTokens: 0, outputTokens: 0 };
        try {
          for await (const chunk of current.stream({ system, prompt: input.prompt, maxTokens: input.maxTokens, effort: input.effort, signal: AbortSignal.any([request.signal, timeout.signal]) })) {
            if (chunk.type === 'text') text += chunk.text;
            else used = chunk;
          }
          if (text.trim()) { ok = true; return { ok: true, text, model }; }
          failure = new AIError('unavailable', 'The answer was empty.');
        } catch (error) {
          if (timeout.signal.aborted) failure = new AIError('timeout', 'The AI service was silent for too long.');
          else if (error instanceof AIError) failure = error;
          else throw error;
        } finally {
          clearTimeout(timer);
          // Counted even when cut off: the service may still have done the work.
          const spent = { inputTokens: used.inputTokens || Math.ceil((system.length + input.prompt.length) / 3.5), outputTokens: used.outputTokens || Math.max(700, Math.ceil(text.length / 3.5)) };
          inputTokens += spent.inputTokens;
          outputTokens += spent.outputTokens;
          await ledger.recordProvider(spent);
          if (current.allowance) await ledger.recordAllowance(current.model, current.allowance);
        }
      }
      console.error(`AI task failed (${failure.kind}): ${failure.message}`);
      if (failure.kind === 'quota_exhausted') await ledger.setPause(identity, quotaResumeAt(main.id, failure.retryAfterMs, new Date()), 'quota');
      if (failure.kind === 'rate_limited') await ledger.setPause(identity, new Date(Date.now() + Math.min(600_000, Math.max(15_000, failure.retryAfterMs ?? 30_000))), 'rate_limit');
      if (['auth', 'bad_request', 'model_unavailable', 'quota_exhausted'].includes(failure.kind)) reportProblem(failure.message);
      return MESSAGES[failure.kind] ?? refused(502, 'ai_unavailable', 'The AI teacher is not reachable right now. Please try again.');
    } finally {
      await ledger.settle(verdict.reservation, { model, inputTokens, outputTokens, ok, totalMs: Date.now() - started }).catch((e) => console.error('Could not record usage:', e));
    }
  } finally {
    turn();
  }
}
