/**
 * The one evaluation contract for written work. Maths is checked by exact calculation
 * (src/lib/work/check.ts). Nothing here guesses: a line that could not be read is
 * "unreadable", a line still being written is "incomplete", and neither is ever a mistake.
 */
import type { LanguageId } from '../languages';
import { checkWork, tidyLine, valueOf, type CheckedLine } from '../work/check';
import { Evaluation, Mistake, type Mistake as MistakeT, type Step, type StepClass } from './schema';
import { ACTION, askPrompt, concept, explain, langOf, methodText, type Ctx, type Lang } from './teaching';
import { bboxOf, isUnfinished, segmentSteps, stepId, type RawLine } from './steps';

export interface EvaluateInput {
  lines: RawLine[];
  question?: string;
  language?: LanguageId | string;
  version?: number;
  /** Merge pieces on one row and order top to bottom. Typed steps are left as they are. */
  segment?: boolean;
}

const TWO = /^(\d+)\s*([+\-×÷])\s*(\d+)$/;
const NUM = /^\d+(?:\.\d+)?$/;

function operandsOf(text: string): number[] | null {
  const t = tidyLine(text);
  const found = t.match(/\d+(?:\.\d+)?/g);
  return found && /[+\-×÷]/.test(t.replace(/^[+\-×÷]\s*/, '+')) ? found.map(Number) : null;
}
const compute = (a: number, op: string, b: number): number | null => {
  const v = op === '+' ? a + b : op === '-' ? a - b : op === '×' ? a * b : b ? a / b : null;
  return v !== null && Number.isFinite(v) ? v : null;
};

/** Why a wrong step is wrong, from the numbers alone. */
export function classifyWrong(detail: { sum: string; right: string; wrote: string }): { category: MistakeT['category']; usedOp?: string; a?: number; b?: number; op?: string } {
  const two = TWO.exec(tidyLine(detail.sum).replace(/\s+/g, ' ').replace(/\s*([+\-×÷])\s*/, '$1'));
  const wrote = NUM.test(detail.wrote) ? Number(detail.wrote) : null;
  const right = NUM.test(detail.right) ? Number(detail.right) : null;
  if (!two || wrote === null || right === null) return { category: 'calculation' };
  const a = Number(two[1]);
  const op = two[2];
  const b = Number(two[3]);
  const base = { a, b, op };
  for (const other of ['+', '-', '×', '÷'].filter((o) => o !== op)) if (compute(a, other, b) === wrote) return { category: 'operation_sign', usedOp: other, ...base };
  const diff = Math.abs(wrote - right);
  if ((op === '+' || op === '-') && [10, 100, 1000].includes(diff)) return { category: 'carry_borrow', ...base };
  if (String(Math.trunc(wrote)).length !== String(Math.trunc(right)).length) return { category: 'place_value', ...base };
  return { category: 'calculation', ...base };
}

function questionAsk(lang: Lang, category: MistakeT['category'], info: ReturnType<typeof classifyWrong>, ctx: Ctx): MistakeT['question'] {
  const { a, b, op } = info;
  if (category === 'copying') return { prompt: askPrompt(lang, 'numbers', {}), expected: null };
  if (category === 'operation_sign') return { prompt: askPrompt(lang, 'sign', { sum: ctx.sum }), expected: ctx.right };
  if (a !== undefined && b !== undefined && (op === '+' || op === '-') && Number.isInteger(a) && Number.isInteger(b) && (category === 'carry_borrow' || category === 'calculation')) {
    const x = a % 10;
    const y = b % 10;
    if (op === '+') return { prompt: askPrompt(lang, 'part', { x: String(x), y: String(y), op }), expected: String(x + y) };
    if (b <= a) { const top = x >= y ? x : x + 10; return { prompt: askPrompt(lang, 'part', { x: String(top), y: String(y), op }), expected: String(top - y) }; }
  }
  return { prompt: askPrompt(lang, 'again', { sum: ctx.sum }), expected: ctx.right };
}

/** The student's own line with the wrong number put right. */
function corrected(text: string, category: MistakeT['category'], ctx: Ctx): string {
  if (category === 'copying') return ctx.sum;
  if (category === 'comparison' || !ctx.right) return '';
  const line = tidyLine(text);
  const at = category === 'rubric' ? -1 : line.lastIndexOf(ctx.wrote);
  return (at < 0 ? ctx.right : line.slice(0, at) + ctx.right + line.slice(at + ctx.wrote.length)).slice(0, 200);
}

function buildMistake(lang: Lang, step: Step, category: MistakeT['category'], info: ReturnType<typeof classifyWrong>, ctx: Ctx, confidence: number): MistakeT {
  return Mistake.parse({
    id: `m-${step.id}-${category}`, stepId: step.id, page: step.page, recognizedText: step.text, category, confidence, bbox: step.bbox,
    explanation: explain(lang, category, ctx), correction: corrected(step.text, category, ctx), correctMethod: methodText(lang, category, ctx), concept: concept(lang, category),
    nextAction: ACTION[category], question: questionAsk(lang, category, info, ctx),
  });
}

/**
 * True when every written line with a number is a whole sum of the student's own ("9 - 3 = 5" while the board asks
 * 47 + 38): no number is the board's, nor a round part of one. Such work is checked as written, not against the board.
 */
function ownSums(texts: string[], question: number[]): boolean {
  const written = texts.map(tidyLine).filter((t) => /\d/.test(t));
  return written.length > 0 && written.every((t) => {
    const [left, answer, ...more] = t.split('=');
    const numbers = operandsOf(left);
    if (more.length || !NUM.test(answer?.trim() ?? '') || numbers?.length !== 2) return false;
    return numbers.every((n) => !question.includes(n) && !question.some((q) => [10, 100, 1000].some((p) => n % p === 0 && q - n >= 0 && q - n < p)));
  });
}

const status = (v: CheckedLine['verdict']): StepClass => (v === 'wrong' ? 'wrong' : v === 'unclear' ? 'unreadable' : v === 'correct' ? 'correct' : 'noted');

export function evaluateWork(input: EvaluateInput): Evaluation {
  const lang = langOf(input.language);
  const version = input.version ?? 0;
  const raw = (input.segment === false ? input.lines : segmentSteps(input.lines)).filter((l) => l.text.trim() || l.box);
  const asked = input.question ? tidyLine(input.question).replace(/\s*=\s*\??$/, '').replace(/\s*\?$/, '') : '';
  const askedNumbers = asked ? operandsOf(asked) : null;
  const question = askedNumbers && ownSums(raw.map((l) => l.text), askedNumbers) ? '' : asked;

  // Lines still being written are held back from the check, and never judged.
  const unfinished = raw.map((l) => isUnfinished(tidyLine(l.text)) || isUnfinished(l.text));
  const checked = checkWork(raw.map((l, i) => (unfinished[i] ? { ...l, text: '---', confidence: 1 } : { text: l.text, confidence: l.confidence, confirmed: l.confirmed, box: l.box })), { question: question || undefined, language: input.language as LanguageId });

  const steps: Step[] = raw.map((l, i) => ({
    id: stepId(l.page ?? 0, i), index: i, page: l.page ?? 0, text: l.text.slice(0, 200), confidence: Math.max(0, Math.min(1, l.confirmed ? 1 : l.confidence)),
    bbox: bboxOf(l), status: unfinished[i] ? 'incomplete' : status(checked.lines[i].verdict),
  }));
  const mistakes: MistakeT[] = [];
  // Algebra is rearranged, not copied number for number, so only plain sums are compared with the question.
  const questionNumbers = question && !/[a-z]/i.test(question) ? operandsOf(question) : null;
  let copyChecked = false;

  raw.forEach((line, i) => {
    const step = steps[i];
    const done = checked.lines[i];
    if (step.status === 'incomplete' || step.status === 'unreadable') return;
    const text = tidyLine(line.text);
    // The first line that has a sum in it must copy the question.
    if (!copyChecked && questionNumbers && /[+\-×÷]/.test(text.replace(/^[+\-×÷]\s*/, '')) && !/^[+\-×÷]\s*\d+$/.test(text)) {
      copyChecked = true;
      const written = operandsOf(text.split('=')[0]);
      const same = written && written.length === questionNumbers.length && written.every((n, k) => n === questionNumbers[k]);
      // 40 + 30 for 47 + 38 is a way of splitting the numbers, not a slip in copying.
      const splits = written?.every((n, k) => { const q = questionNumbers[k]; return [10, 100, 1000].some((p) => n % p === 0 && q - n >= 0 && q - n < p); });
      // Another way to the same value ("37 + 48", or a later line that reaches the right answer) is not a slip.
      const target = valueOf(question);
      const reaches = target !== null && (valueOf(tidyLine(text.split('=')[0])) === target || raw.slice(i).some((l) => tidyLine(l.text).split('=').at(-1)!.trim() === target));
      if (written && written.length === questionNumbers.length && !same && !splits && !reaches) {
        step.status = 'wrong';
        mistakes.push(buildMistake(lang, step, 'copying', { category: 'copying' }, { sum: question, wrote: text, right: question, line: i + 1, expectedNumbers: questionNumbers.join(', ') }, step.confidence));
        return;
      }
    }
    if (done.verdict === 'wrong') {
      if (done.detail) {
        const info = classifyWrong(done.detail);
        mistakes.push(buildMistake(lang, step, info.category, info, { ...done.detail, line: i + 1, a: info.a, b: info.b, op: info.op, usedOp: info.usedOp }, step.confidence));
      } else mistakes.push(buildMistake(lang, step, 'comparison', { category: 'comparison' }, { sum: text, wrote: text, right: '', line: i + 1 }, step.confidence));
    } else if (done.verdict === 'correct' && questionNumbers) {
      // Right work done a different way: not a mistake.
      const ops = operandsOf(text.split('=')[0]);
      const qv = valueOf(question);
      const stepValue = valueOf(tidyLine(text.split('=')[0]));
      if (ops && ops.some((n) => !questionNumbers.includes(n)) && stepValue !== qv) step.status = 'alternate';
    }
  });

  if (checked.final) {
    const last = [...steps].reverse().find((s) => NUM.test(tidyLine(s.text)) || /=\s*\d+\s*$/.test(s.text) || /\d\s*$/.test(s.text));
    if (last) {
      last.status = 'wrong';
      const wrote = (tidyLine(last.text).match(/-?\d+(?:\.\d+)?$/) ?? [''])[0];
      mistakes.push(buildMistake(lang, last, 'final_answer', { category: 'final_answer' }, { sum: question, wrote, right: valueOf(question) ?? '', line: last.index + 1 }, last.confidence));
    }
  }

  const count = (s: StepClass) => steps.filter((x) => x.status === s).length;
  const counts = { correct: count('correct'), wrong: count('wrong'), unreadable: count('unreadable'), incomplete: count('incomplete'), alternate: count('alternate') };
  let overall: Evaluation['status'];
  if (mistakes.length) overall = 'has_mistakes';
  else if (!steps.length || (counts.unreadable === steps.length)) overall = 'unreadable';
  else if (counts.incomplete) overall = 'incomplete';
  else if (counts.unreadable || checked.result !== 'correct') overall = 'partial';
  else overall = counts.correct + counts.alternate ? 'correct' : 'partial';
  // Several wrong lines may be one slip: the first one is explained first, in order of writing.
  mistakes.sort((a, b) => steps.findIndex((s) => s.id === a.stepId) - steps.findIndex((s) => s.id === b.stepId));
  return Evaluation.parse({ version, status: overall, steps, mistakes, counts });
}

/** Subjects other than maths: compared to an answer key the grown-up or teacher typed. Without a key nothing is judged. */
export function evaluateWithKey(input: { lines: RawLine[]; key: string[]; language?: LanguageId | string; version?: number }): Evaluation {
  const lang = langOf(input.language);
  const norm = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const key = input.key.map(norm).filter(Boolean);
  const raw = input.lines.filter((l) => l.text.trim());
  const steps: Step[] = raw.map((l, i) => ({ id: stepId(l.page ?? 0, i), index: i, page: l.page ?? 0, text: l.text.slice(0, 200), confidence: l.confirmed ? 1 : l.confidence, bbox: bboxOf(l), status: 'noted' }));
  const mistakes: MistakeT[] = [];
  if (!key.length) return Evaluation.parse({ version: input.version ?? 0, status: steps.length ? 'needs_review' : 'unreadable', steps, mistakes, counts: { correct: 0, wrong: 0, unreadable: 0, incomplete: 0, alternate: 0 } });
  const used = new Set<number>();
  for (const step of steps) {
    const text = norm(step.text);
    if (step.confidence < 0.5) { step.status = 'unreadable'; continue; }
    const at = key.findIndex((k, i) => !used.has(i) && (text === k || (k.length > 2 && text.includes(k))));
    if (at >= 0) { used.add(at); step.status = 'correct'; }
  }
  // A written line is wrong only if it sits at the same place as a key answer it does not match.
  // Place alone cannot judge working: a paper with more lines than the key, an equation, or a quantity
  // that may be written in another unit ("0.5 kg" for "500 g") is left for a grown-up.
  const working = (value: string) => /[=+×÷^√²³]|\d\s*[*/]|[*/]\s*\d/.test(value) || (/\d/.test(value) && /\p{L}/u.test(value));
  steps.forEach((step, i) => {
    if (step.status !== 'noted' || i >= key.length || used.has(i)) return;
    if (steps.length > input.key.filter((k) => norm(k)).length || working(step.text) || working(input.key.filter((k) => norm(k))[i])) return;
    step.status = 'wrong';
    mistakes.push(buildMistake(lang, step, 'rubric', { category: 'rubric' }, { sum: step.text, wrote: `(${key[i]})`, right: key[i], line: i + 1 }, step.confidence));
  });
  const missing = key.filter((_, i) => !used.has(i)).length;
  const count = (s: StepClass) => steps.filter((x) => x.status === s).length;
  const counts = { correct: count('correct'), wrong: count('wrong'), unreadable: count('unreadable'), incomplete: 0, alternate: 0 };
  const overall: Evaluation['status'] = !steps.length ? 'unreadable' : mistakes.length ? 'has_mistakes' : counts.unreadable ? 'partial' : missing ? 'partial' : 'correct';
  return Evaluation.parse({ version: input.version ?? 0, status: overall, steps, mistakes, counts });
}

/** Whether what a student said answers the teacher's small question. "open" means any reply is accepted. */
export function checkTeachAnswer(expected: string | null, said: string): 'right' | 'wrong' | 'open' | 'empty' {
  if (!said.trim()) return 'empty';
  if (expected === null) return 'open';
  const words: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20 };
  const digits = said.match(/-?\d+(?:\.\d+)?/g);
  const named = said.toLowerCase().match(/[a-z]+/g)?.map((w) => words[w]).filter((n) => n !== undefined);
  const heard = digits?.map(Number) ?? named ?? [];
  return heard.length && heard.at(-1) === Number(expected) ? 'right' : 'wrong';
}

const RANK: Evaluation['status'][] = ['correct', 'needs_review', 'partial', 'unreadable', 'incomplete', 'has_mistakes'];
/** Several pages' evaluations as one paper. Counts are added up; the overall status is the most serious page's. */
export function mergeEvaluations(parts: Evaluation[], version = 0): Evaluation {
  const steps = parts.flatMap((p) => p.steps);
  const mistakes = parts.flatMap((p) => p.mistakes);
  const counts = { correct: 0, wrong: 0, unreadable: 0, incomplete: 0, alternate: 0 };
  for (const p of parts) for (const k of Object.keys(counts) as (keyof typeof counts)[]) counts[k] += p.counts[k];
  let overall: Evaluation['status'] = parts.length ? 'correct' : 'unreadable';
  if (parts.length && parts.every((p) => p.status === 'unreadable')) overall = 'unreadable';
  else for (const p of parts) if (RANK.indexOf(p.status) > RANK.indexOf(overall) && p.status !== 'unreadable') overall = p.status;
  if (parts.some((p) => p.status === 'unreadable') && overall === 'correct') overall = 'partial';
  return Evaluation.parse({ version, status: overall, steps, mistakes, counts });
}

/** A sum with one operation, which has no in-between steps to write down. */
const ONE_STEP = /^\s*\d+(\.\d+)?\s*[+\-−×÷x*\/]\s*\d+(\.\d+)?\s*$/;
const ONLY_A_NUMBER = /^\s*=?\s*(-?\d+(\.\d+)?)\s*$/;

/**
 * A student who writes just the answer to a one-step sum, with or without "=", has finished it:
 * it is judged as the whole sum, not as a first step with more to come.
 */
export function answerOnly<T extends { text: string }>(lines: T[], question: string | undefined): T[] {
  const number = lines.length === 1 ? ONLY_A_NUMBER.exec(lines[0].text)?.[1] : undefined;
  return number !== undefined && question && ONE_STEP.test(question) ? [{ ...lines[0], text: `${question} = ${number}` }] : lines;
}
