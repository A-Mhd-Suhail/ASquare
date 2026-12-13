/** Reads the numbers a picture needs out of a question or sentence. */
import { wordsToDigits } from '../scene/math';
import { GRADES, type GradeId } from '../grades';
import type { Params } from './types';

const plain = (text: string) => wordsToDigits(text.toLowerCase())
  .replace(/\b(plus|added to)\b/g, '+')
  .replace(/\b(minus|take away)\b/g, '-')
  .replace(/\b(multiplied by|times)\b/g, '×')
  .replace(/\bdivided by\b/g, '÷')
  .replace(/−/g, '-')
  .replace(/(\d)\s*[x*]\s*(?=\d)/g, '$1 × ');

/** The two numbers of a single sum with this sign. */
function pair(text: string, sign: '+' | '-' | '×' | '÷'): [number, number] | null {
  const found = new RegExp(`(?<![\\d./^√])(?<!-\\s*)(\\d{1,5})\\s*\\${sign}\\s*(\\d{1,5})(?![\\d./])(?!\\s*[+\\-×÷])`).exec(plain(text));
  return found ? [Number(found[1]), Number(found[2])] : null;
}

const countable = (grade: GradeId) => Math.min(20, GRADES[grade].objectLimit);

export function addition(text: string, grade: GradeId): Params | null {
  const found = pair(text, '+');
  return found && found[0] + found[1] <= countable(grade) && found[0] > 0 ? { numbers: found } : null;
}

export function subtraction(text: string, grade: GradeId): Params | null {
  const found = pair(text, '-');
  return found && found[0] <= countable(grade) && found[1] <= found[0] && found[0] > 0 ? { numbers: found } : null;
}

/** Sums too big to draw as objects are written out in columns. */
export function column(sign: '+' | '-') {
  return (text: string, grade: GradeId): Params | null => {
    const found = pair(text, sign);
    if (!found || Math.max(...found) > 99999) return null;
    const small = sign === '+' ? found[0] + found[1] <= countable(grade) : found[0] <= countable(grade);
    return !small && (sign === '+' || found[0] >= found[1]) ? { numbers: found } : null;
  };
}

/** [groups, in each]. */
export function groups(text: string): Params | null {
  const said = /(\d{1,2}) (?:equal )?(?:groups|plates|bags|baskets|rows|boxes) (?:of|with) (\d{1,2})/.exec(plain(text));
  // A times table is shown as three groups of its number.
  const table = /(?:table of|tables? for) (\d{1,2})|(\d{1,2}) (?:× )?table/.exec(plain(text));
  const found = said ? [Number(said[1]), Number(said[2])] : pair(text, '×') ?? (table ? [3, Number(table[1] ?? table[2])] : null);
  return found && found[0] >= 1 && found[0] <= 5 && found[1] >= 1 && found[1] <= 6 ? { numbers: found } : null;
}

/** [total, groups]. */
export function sharing(text: string): Params | null {
  const value = plain(text);
  const said = /(\d{1,2}) [a-z ]{0,20}?(?:among|between|into) (\d{1,2})/.exec(value);
  const found = said ? [Number(said[1]), Number(said[2])] : pair(text, '÷');
  return found && found[0] >= 1 && found[0] <= 40 && found[1] >= 1 && found[1] <= 6 ? { numbers: found } : null;
}

export function fraction(text: string): Params | null {
  const value = plain(text);
  // A sum of fractions is not one fraction: no picture is better than half of it.
  if (/\d\/\d+\s*[+\-×÷]\s*\d/.test(value)) return null;
  const found = /(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/.exec(value);
  if (found) {
    const [n, d] = [Number(found[1]), Number(found[2])];
    return d >= 1 && d <= 12 && n <= d ? { numbers: [n, d] } : null;
  }
  if (/\bquarters?\b/.test(value)) return { numbers: [1, 4] };
  if (/\b(half|halves)\b/.test(value)) return { numbers: [1, 2] };
  return null;
}

export function within(min: number, max: number) {
  return (text: string): Params | null => {
    const found = /(?<![\d./])(\d{1,6})(?![\d./])/.exec(plain(text));
    const value = found ? Number(found[1]) : NaN;
    return value >= min && value <= max ? { numbers: [value] } : null;
  };
}

/** The number counted up to: "1 to 10" counts ten. */
export function upTo(max: number) {
  return (text: string): Params | null => {
    const value = plain(text);
    const found = /\bto (\d{1,3})\b/.exec(value) ?? /(?<![\d./])(\d{1,3})(?![\d./])/.exec(value);
    const count = found ? Number(found[1]) : 0;
    return count >= 1 && count <= max ? { numbers: [count] } : null;
  };
}

/** Sides of a rectangle or box, as in "4 by 6". */
export function sides(count: 2 | 3, longest: number, widest: number) {
  return (text: string): Params | null => {
    const gap = String.raw`\s*(?:cm|m|units?)?\s*(?:by|×|and)\s*`;
    const found = new RegExp(String.raw`(?<![\d.])(\d{1,2})` + `${gap}(\\d{1,2})`.repeat(count - 1)).exec(plain(text));
    const values = found?.slice(1).map(Number);
    return values?.every((v, i) => v >= 1 && v <= (i ? widest : longest)) ? { numbers: values } : null;
  };
}
