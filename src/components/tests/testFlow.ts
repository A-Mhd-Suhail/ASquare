import { authHeaders } from '@/lib/client/supabase';
import type { CharacterState } from '@/lib/characters/registry';
import type { BoardId } from '@/lib/grades';
import type { TestMoment } from '@/lib/tests/feedback';
import { rightAnswer, type Answer, type Paper } from '@/lib/tests/types';

export type Phase = 'intro' | 'answering' | 'feedback' | 'finishing';
/** How an answer is shown to the child. A skipped question is stored as a wrong answer with nothing given. */
export type Shown = 'correct' | 'wrong' | 'skipped' | 'pending';

export const shownAs = (answer: Answer): Shown => (answer.given === '' ? 'skipped' : answer.verdict === 'unmarked' ? 'pending' : answer.verdict);

/** Icon and words for a question's step marker or review card. Never colour alone. */
export const SHOWN_MARK: Record<Shown, { icon: 'check' | 'cross' | 'dash' | 'help'; text: string }> = {
  correct: { icon: 'check', text: 'Right' },
  wrong: { icon: 'cross', text: 'Not right' },
  skipped: { icon: 'dash', text: 'Skipped' },
  pending: { icon: 'help', text: 'To be checked' },
};

/** The moment whose line the teacher says after an answer. */
export const MOMENT_FOR: Record<Shown, TestMoment> = { correct: 'correct', wrong: 'wrong', skipped: 'skipped', pending: 'unmarked' };

/**
 * What the teacher is doing, worked out only from where the child is in the test, so a
 * reaction to one question can never carry over to the next.
 */
export function companionState(input: { phase: Phase; selected: boolean; quiet: boolean; shown?: Shown; encourage: boolean }): CharacterState {
  const { phase, selected, quiet, shown, encourage } = input;
  if (phase === 'intro') return 'idle';
  if (phase === 'finishing') return 'thinking';
  if (phase === 'feedback') {
    return shown === 'correct' ? 'cheering' : shown === 'wrong' || shown === 'skipped' ? 'supportive' : 'listening';
  }
  if (selected) return 'listening';
  if (quiet) return 'thinking';
  return encourage ? 'encouraging' : 'idle';
}

/** Asks the marker about the answers the app could not mark itself. Those it cannot reach stay unmarked, with a reason. */
export async function markPending(paper: Paper, studentRef: string, answers: Answer[], board?: BoardId): Promise<Answer[]> {
  const open = answers.filter((a) => a.verdict === 'unmarked' && !a.feedback);
  if (!open.length) return answers;
  const questions = new Map(paper.questions.map((q) => [q.id, q]));
  let why = '';
  const marked = new Map<string, Answer>();
  const response = await fetch('/api/tests/mark', {
    method: 'POST', headers: { 'content-type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify({
      grade: paper.grade, language: paper.language, board, studentRef, sessionRef: `test-${paper.id}`.slice(0, 64),
      items: open.map((a) => ({ id: a.questionId, question: questions.get(a.questionId)!.prompt, expected: rightAnswer(questions.get(a.questionId)!), given: a.given.slice(0, 400) })),
    }),
  }).catch(() => null);
  const body = (await response?.json().catch(() => null)) as { marks?: { id: string; verdict: Answer['verdict']; feedback?: string }[]; error?: string } | null;
  if (response?.ok) for (const m of body?.marks ?? []) marked.set(m.id, { questionId: m.id, given: open.find((a) => a.questionId === m.id)?.given ?? '', verdict: m.verdict, feedback: m.feedback });
  else why = body?.error ?? 'The server could not be reached.';
  return answers.map((a) => marked.get(a.questionId) ?? (open.includes(a) ? { ...a, verdict: 'unmarked', feedback: `A grown-up should check this one.${why ? ` ${why}` : ''}` } : a));
}
