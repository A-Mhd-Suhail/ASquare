/**
 * Class 6 and above: algebra, powers and roots in a student's working, checked by putting numbers in
 * for the letters. A line is called wrong only when that is certain; otherwise nothing is said (null).
 */
import { checkStatement } from '../scene/math';

export type AlgebraVerdict = 'correct' | 'wrong' | null;

const lettersOf = (text: string) => new Set(text.replace(/\b(?:or|and|sqrt)\b/gi, ' ').match(/[a-z]/gi) ?? []);
const clean = (text: string) => text.normalize('NFC').replace(/^[\s∴]*(?:(?:ans(?:wer)?|sol(?:ution)?)\b\s*[:.=-]*\s*)?/i, '').replace(/[−–—]/g, '-').replace(/[\s.,;]+$/, '');
const put = (text: string, values: Map<string, string>) => text.replace(/[a-z]/gi, (c) => (values.has(c) ? `(${values.get(c)})` : c));
const settle = (verdict: ReturnType<typeof checkStatement>): AlgebraVerdict => (verdict === 'true' ? 'correct' : verdict === 'false' ? 'wrong' : null);

/** The whole numbers and simple fractions that make an equation in one letter true. */
function roots(equation: string, letter: string): string[] {
  const found = new Map<number, string>();
  const attempt = (n: number, d: number) => {
    if (found.has(n / d)) return;
    const value = d === 1 ? String(n) : `${n}/${d}`;
    if (checkStatement(put(equation, new Map([[letter, value]]))) === 'true') found.set(n / d, value);
  };
  for (let n = -100; n <= 100; n++) attempt(n, 1);
  for (let d = 2; d <= 10; d++) for (let n = -40; n <= 40; n++) attempt(n, d);
  return [...found.values()];
}

/** The values in a last line such as "x = 4", "x = 2 or x = 3" or "x = ±3". Null if it is not one. */
function claimed(line: string, letter: string): string[] | null {
  const rest = new RegExp(`^${letter}\\s*=\\s*(.+)$`).exec(line)?.[1];
  if (!rest) return null;
  const parts = rest.split(new RegExp(`\\s*(?:,|\\bor\\b|\\band\\b)\\s*(?:${letter}\\s*=\\s*)?`)).flatMap((p) => (p.startsWith('±') ? [p.slice(1), `-${p.slice(1)}`] : [p]));
  return parts.every((p) => p && !lettersOf(p).size && !p.includes('=')) ? parts : null;
}

/**
 * Judges one line of working against the question. `above` is the expression the line carries on
 * from, for a chain written as "= …" under an expression.
 */
export function judgeAlgebra(question: string, written: string, above: string): AlgebraVerdict {
  const line = clean(written);
  if (!line.includes('=')) return null;
  const asked = clean(question);
  const names = lettersOf(asked);
  const used = lettersOf(line);
  if (!names.size) return !used.size && /[\^√∛²³]/.test(line) ? settle(checkStatement(line)) : null;
  // A new letter (D = b² − 4ac, a unit, a word) is the student's own working: not judged.
  if ([...used].some((letter) => !names.has(letter))) return null;

  if (asked.includes('=')) {
    if (names.size !== 1) return null;
    const [letter] = names;
    const answers = claimed(line, letter);
    if (answers) {
      const verdicts = answers.map((a) => checkStatement(put(asked, new Map([[letter, a]]))));
      return verdicts.includes('false') ? 'wrong' : verdicts.every((v) => v === 'true') ? 'correct' : null;
    }
    if (checkStatement(line) === 'true') return 'correct';
    const solutions = roots(asked, letter);
    const verdicts = solutions.map((s) => checkStatement(put(line, new Map([[letter, s]]))));
    if (verdicts.includes('true')) return 'correct';
    // Wrong only when every solution is known: one for a simple equation, two for one with a square.
    const all = solutions.length >= (/\^|²/.test(asked) ? 2 : 1);
    return all && verdicts.every((v) => v === 'false') ? 'wrong' : null;
  }

  // An expression being simplified: each side must have the same value, whatever the letters are.
  const [first, ...rest] = line.split('=');
  const sides = [first.trim() || above || asked, ...rest.map((s) => s.trim())];
  if (sides.some((s) => !s)) return null;
  const values = new Map([...names].map((name, i) => [name, String(7 + 6 * i)]));
  let sure = true;
  for (let i = 1; i < sides.length; i++) {
    const statement = `${sides[i - 1]} = ${sides[i]}`;
    if (checkStatement(statement) === 'true') continue;
    if (checkStatement(put(statement, values)) === 'false') return 'wrong';
    sure = false;
  }
  return sure ? 'correct' : null;
}
