/**
 * Checks arithmetic a student wrote, line by line, with exact calculation. The
 * words come from reading a photo, so anything doubtful is "unclear", never wrong.
 */
import type { LanguageId } from '../languages';
import { checkStatement } from '../scene/math';
import { judgeAlgebra } from './algebra';
import type { LearnerRecord } from '../storage/types';

export interface SeenLine {
  text: string;
  confidence: number;
  /** Place on the picture: x, y, width, height from 0 to 1. */
  box?: [number, number, number, number];
  /** The student looked at the words and says this is what they wrote. */
  confirmed?: boolean;
}
/** "noted" lines make no claim that could be right or wrong. */
export type LineVerdict = 'correct' | 'wrong' | 'unclear' | 'noted';
/** For a wrong step: the sum, what it really comes to, and what was written. */
export interface WrongDetail { sum: string; right: string; wrote: string }
export interface CheckedLine extends SeenLine { verdict: LineVerdict; why?: string; detail?: WrongDetail }
export interface WorkResult { lines: CheckedLine[]; result: 'correct' | 'mistake' | 'unclear'; firstWrong: number | null; final?: string }

/** What is kept of a check. The picture is not. */
export interface WorkRecord extends LearnerRecord { question?: string; lines: { text: string; verdict: LineVerdict; why?: string }[]; result: WorkResult['result']; reader: 'device' | 'ai' | 'typed' }

type Lang = 'en' | 'ta' | 'te';
const SAY: Record<Lang, { step(n: number, sum: string, right: string, wrote: string): string; compare(n: number): string; unclear: string; final(sum: string, right: string, wrote: string): string }> = {
  en: {
    step: (n, sum, right, wrote) => `Line ${n}: ${sum} = ${right}, not ${wrote}.`,
    compare: (n) => `Line ${n}: that step is not true.`,
    unclear: 'I could not read this line clearly. Correct the words, or take the picture again.',
    final: (sum, right, wrote) => `The answer to ${sum} is ${right}, but your last number is ${wrote}. Check each number you copied.`,
  },
  ta: {
    step: (n, sum, right, wrote) => `வரி ${n}: ${sum} = ${right}. நீங்கள் எழுதியது ${wrote}.`,
    compare: (n) => `வரி ${n}: இந்தப் படி சரியல்ல.`,
    unclear: 'இந்த வரியைத் தெளிவாகப் படிக்க முடியவில்லை. சொற்களைத் திருத்தவும் அல்லது மீண்டும் படம் எடுக்கவும்.',
    final: (sum, right, wrote) => `${sum} இன் விடை ${right}. உங்கள் கடைசி எண் ${wrote}. நகலெடுத்த எண்களைச் சரிபார்க்கவும்.`,
  },
  te: {
    step: (n, sum, right, wrote) => `${n}వ వరుస: ${sum} = ${right}. మీరు రాసింది ${wrote}.`,
    compare: (n) => `${n}వ వరుస: ఈ దశ సరికాదు.`,
    unclear: 'ఈ వరుసను స్పష్టంగా చదవలేకపోయాను. పదాలను సరిచేయండి లేదా మళ్ళీ ఫోటో తీయండి.',
    final: (sum, right, wrote) => `${sum} సమాధానం ${right}. మీ చివరి సంఖ్య ${wrote}. మీరు రాసుకున్న సంఖ్యలను సరిచూడండి.`,
  },
};

export function tidyLine(text: string): string {
  return text.normalize('NFC')
    .replace(/^\s*(ans(wer)?|sol(ution)?)\b\s*[:.\-=]*\s*/i, '')
    .replace(/[✕✖*]/g, '×')
    // "3 x 4" and "3 x (4 + 5)" are multiplication; "3x(x + 1)" is algebra and keeps its x.
    .replace(/(?<=[\d)]\s*)[xX](?=\s*\d)|(?<=[\d)]\s+)[xX](?=\s*\()/g, '×')
    .replace(/[−–—]/g, '-')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/\s*([+×÷=<>])\s*/g, ' $1 ')
    .replace(/(?<=[\d)])\s*-\s*(?=[\d(])/g, ' - ')
    .replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim();
}

const RULE = /^[-_=\s.]{2,}$/;
const SUM = /^[\d\s.+\-×÷/()=<>]+$/;
const NUMBER = /^\d+(?:\.\d+)?(?:\/\d+)?$/;
const OPERATION = /[+×÷]| - /;

type Fraction = [number, number];
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a) || 1);
const make = (n: number, d: number): Fraction => { const g = gcd(n, d) * Math.sign(d || 1); return [n / g, d / g]; };

/** The value of a plain sum, as a whole number, decimal or fraction. Null if it is not one. */
export function valueOf(source: string): string | null {
  const tokens = source.match(/\d+\/\d+|\d+(?:\.\d+)?|[+\-×÷/()]/g);
  if (!tokens || tokens.join('') !== source.replace(/\s/g, '')) return null;
  let at = 0;
  const factor = (): Fraction => {
    const token = tokens[at++];
    if (token === '-') { const [n, d] = factor(); return make(-n, d); }
    if (token === '(') { const inner = expression(); if (tokens[at++] !== ')') throw new Error('open bracket'); return inner; }
    if (!token || !/^\d/.test(token)) throw new Error('number expected');
    if (token.includes('/')) { const [n, d] = token.split('/').map(Number); if (!d) throw new Error('zero'); return make(n, d); }
    const places = token.split('.')[1]?.length ?? 0;
    return make(Number(token.replace('.', '')), 10 ** places);
  };
  const term = (): Fraction => {
    let [n, d] = factor();
    while (['×', '÷', '/'].includes(tokens[at])) {
      const times = tokens[at++] === '×';
      const [a, b] = factor();
      if (!times && !a) throw new Error('zero');
      [n, d] = make(n * (times ? a : b), d * (times ? b : a));
    }
    return [n, d];
  };
  const expression = (): Fraction => {
    let [n, d] = term();
    while (tokens[at] === '+' || tokens[at] === '-') {
      const sign = tokens[at++] === '+' ? 1 : -1;
      const [a, b] = term();
      [n, d] = make(n * b + sign * a * d, d * b);
    }
    return [n, d];
  };
  try {
    const [n, d] = expression();
    if (at !== tokens.length || !Number.isSafeInteger(n) || !Number.isSafeInteger(d)) return null;
    if (d === 1) return String(n);
    return source.includes('.') ? String(Number((n / d).toFixed(6))) : `${n}/${d}`;
  } catch {
    return null;
  }
}

const PLAIN = /^-?\d+(?:\.\d+)?$/;

/**
 * A link of a statement that does not hold, but may still be right work: a decimal rounded off, or a
 * chain written on one line ("2 + 3 = 5 + 4 = 9") where each step carries the last result forward.
 */
function benefitOfDoubt(left: string, right: string): boolean {
  const before = valueOf(left);
  if (before === null) return false;
  const places = /^-?\d+\.(\d+)$/.exec(right.trim())?.[1].length;
  if (places) {
    const [n, d = 1] = before.split('/').map(Number);
    if (Number((n / d).toFixed(places)) === Number(right)) return true;
  }
  const carried = /^\s*(-?\d+(?:\.\d+)?)\s*([+×÷]|-\s)/.exec(right);
  return OPERATION.test(left) && carried !== null && checkStatement(`${carried[1]} = ${before}`) === 'true';
}

export function checkWork(seen: SeenLine[], options: { question?: string; language?: LanguageId } = {}): WorkResult {
  const say = SAY[options.language === 'ta' || options.language === 'te' ? options.language : 'en'];
  const lines: CheckedLine[] = seen.map((line) => ({ ...line, verdict: 'noted' }));
  /** The last sum or number written, which a following line may continue. */
  let above = '';
  /** The first number of a column sum, then the whole sum once its second row is seen. */
  let column = '';

  const judge = (index: number, statement: string) => {
    const line = lines[index];
    const verdict = checkStatement(statement);
    if (verdict === 'true') line.verdict = 'correct';
    else if (verdict === 'unknown') { line.verdict = 'unclear'; line.why = say.unclear; }
    else {
      line.verdict = 'wrong';
      const parts = statement.split(' = ');
      const at = parts.findIndex((part, i) => i > 0 && checkStatement(`${parts[i - 1]} = ${part}`) === 'false');
      const [left, right] = [parts[at - 1], parts[at]];
      if (at > 0 && benefitOfDoubt(left, right)) { line.verdict = 'unclear'; line.why = say.unclear; return; }
      const leftIsSum = left !== undefined && OPERATION.test(left);
      const sum = leftIsSum ? left : right;
      const value = sum ? valueOf(sum) : null;
      line.why = at > 0 && value !== null ? say.step(index + 1, sum, value, leftIsSum ? right : left) : say.compare(index + 1);
      if (at > 0 && value !== null) line.detail = { sum, right: value, wrote: leftIsSum ? right : left };
    }
  };

  /** Whether more working follows a column sum, as in long multiplication and long division. */
  const goesOn = (index: number) => {
    const next = lines.slice(index + 1).map((l) => tidyLine(l.text)).find((t) => t && !RULE.test(t));
    return next !== undefined && /^([+×÷-]\s*)?\d+(?:\.\d+)?$/.test(next);
  };

  /** The last expression of a chain of algebra. */
  let expression = '';

  for (const [index, line] of lines.entries()) {
    const algebra = line.confidence >= 0.5 || line.confirmed ? judgeAlgebra(options.question ?? '', line.text, expression) : null;
    if (algebra) {
      line.verdict = algebra;
      if (algebra === 'wrong') line.why = say.compare(index + 1);
      expression = line.text.split('=').at(-1)!.trim();
      above = '';
      column = '';
      continue;
    }
    const text = tidyLine(line.text);
    if (!text) { if (!RULE.test(line.text.trim())) { line.verdict = 'unclear'; line.why = say.unclear; above = ''; column = ''; } continue; }
    if (RULE.test(line.text.trim())) continue;
    if ((line.confidence < 0.5 && !line.confirmed) || !SUM.test(text)) { line.verdict = 'unclear'; line.why = say.unclear; above = ''; column = ''; continue; }
    const second = /^([+×÷-])\s*(\d+(?:\.\d+)?)$/.exec(text);
    if (second && NUMBER.test(above)) { column = `${above} ${second[1]} ${second[2]}`; above = column; continue; }
    if (column && NUMBER.test(text)) {
      judge(index, `${column} = ${text}`);
      // "23 × 45" followed by 115 and 920 is a part of the working, not a wrong product.
      if (line.verdict === 'wrong' && goesOn(index)) { line.verdict = 'noted'; delete line.why; delete line.detail; above = ''; } else above = text;
      column = '';
      continue;
    }
    column = '';
    if (text.includes('=')) {
      if (text.startsWith('=')) {
        const rest = text.slice(1).trim();
        if (!above || !rest) { line.verdict = 'unclear'; line.why = say.unclear; continue; }
        judge(index, `${above} = ${rest}`);
        above = rest.split('=').at(-1)!.trim();
      } else if (text.endsWith('=')) {
        const left = text.slice(0, -1).trim();
        if (left.includes('=')) judge(index, left);
        above = left.split('=').at(-1)!.trim();
      } else {
        const sides = text.split('=').map((side) => side.trim());
        // "52 = 25" with no sum on either side is more likely a misread power or unit than a mistake.
        if (sides.length === 2 && sides.every((side) => PLAIN.test(side)) && checkStatement(text) === 'false') { line.verdict = 'unclear'; line.why = say.unclear; above = ''; continue; }
        judge(index, text);
        above = text.split('=').at(-1)!.trim();
      }
      continue;
    }
    // A bare number under a sum is its answer.
    if (NUMBER.test(text) && OPERATION.test(above)) judge(index, `${above} = ${text}`);
    above = text;
  }

  const firstWrong = lines.findIndex((l) => l.verdict === 'wrong');
  const unread = lines.some((l) => l.verdict === 'unclear');
  let final: string | undefined;
  const question = options.question ? tidyLine(options.question).replace(/\s*=\s*\??$/, '').replace(/\s*\?$/, '') : '';
  const expected = question ? valueOf(question) : null;
  const last = valueOf(above);
  // A wrong step already explains a wrong answer; this is for steps that all add up.
  if (firstWrong < 0 && expected !== null && !unread && last !== null && NUMBER.test(above) && checkStatement(`${above} = ${expected}`) === 'false') final = say.final(question, expected, above);
  const answered = expected === null || (NUMBER.test(above) && checkStatement(`${above} = ${expected}`) === 'true');
  const result = firstWrong >= 0 || final ? 'mistake' : !unread && answered && lines.some((l) => l.verdict === 'correct') ? 'correct' : 'unclear';
  return { lines, result, firstWrong: firstWrong >= 0 ? firstWrong : null, final };
}
