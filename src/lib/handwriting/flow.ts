/**
 * The teacher's part of a live mistake, as plain transitions: notice, point and explain,
 * ask a question about it, listen, teach, let the student retry, check again, move on.
 * The words come from the mistake itself.
 */
import type { LanguageId } from '../languages';
import { checkTeachAnswer } from './evaluate';
import type { Evaluation, Mistake } from './schema';
import { SAY, langOf } from './teaching';

export type TeacherPhase = 'watching' | 'asking' | 'retry';
export interface FlowState { phase: TeacherPhase; mistake: Mistake | null; tries: number; handled: string[] }
export const START: FlowState = { phase: 'watching', mistake: null, tries: 0, handled: [] };

export type FlowEvent =
  | { type: 'confirmed'; mistake: Mistake }
  | { type: 'answer'; said: string }
  | { type: 'skip' }
  | { type: 'evaluation'; evaluation: Evaluation };

export interface FlowOutput { state: FlowState; say?: string; /** Highlight and point at this mistake. */ focus?: Mistake | null }

export function step(state: FlowState, event: FlowEvent, language: LanguageId | string = 'en'): FlowOutput {
  const s = SAY[langOf(language)];
  if (event.type === 'confirmed') {
    const m = event.mistake;
    if (state.phase === 'asking' && state.mistake?.stepId === m.stepId) return { state };
    if (state.handled.includes(m.id) && state.phase === 'watching') return { state };
    if (state.phase === 'retry' && state.mistake?.stepId === m.stepId) {
      return { state: { ...state, phase: 'asking', mistake: m, tries: 0 }, say: `${s.notYet} ${m.explanation} ${m.question.prompt}`, focus: m };
    }
    if (state.phase !== 'watching') return { state };
    return { state: { ...state, phase: 'asking', mistake: m, tries: 0 }, say: `${s.notice(Number(/s(\d+)$/.exec(m.stepId)?.[1] ?? 1))} ${m.correction ? `${s.instead(m.recognizedText.trim(), m.correction)} ` : ''}${m.explanation} ${m.question.prompt}`, focus: m };
  }
  if (state.phase === 'asking' && state.mistake) {
    const m = state.mistake;
    if (event.type === 'answer') {
      const verdict = checkTeachAnswer(m.question.expected, event.said);
      if (verdict === 'empty') return { state };
      if (verdict === 'wrong' && state.tries < 1) return { state: { ...state, tries: state.tries + 1 }, say: `${s.notYet} ${m.question.prompt}`, focus: m };
      const lead = verdict === 'right' ? `${s.right} ` : '';
      return { state: { ...state, phase: 'retry', tries: 0 }, say: `${lead}${m.correctMethod} ${s.letRetry}`, focus: m };
    }
    if (event.type === 'skip') return { state: { ...state, phase: 'retry', tries: 0 }, say: `${m.correctMethod} ${s.letRetry}`, focus: m };
  }
  if (event.type === 'evaluation' && state.phase === 'retry' && state.mistake) {
    const still = event.evaluation.mistakes.some((m) => m.stepId === state.mistake!.stepId && m.category === state.mistake!.category);
    const gone = !still && !event.evaluation.steps.some((st) => st.id === state.mistake!.stepId && st.status === 'incomplete');
    if (gone) return { state: { phase: 'watching', mistake: null, tries: 0, handled: [...state.handled, state.mistake.id] }, say: `${s.resolved} ${s.keepGoing}`, focus: null };
  }
  return { state };
}
