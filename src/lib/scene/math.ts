/**
 * Exact arithmetic used to check what the teacher says. Generated explanations
 * are never trusted for calculations: every equation on the board and every
 * simple sum in the narration is evaluated here.
 */

interface Rational { n: bigint; d: bigint }

function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y) [x, y] = [y, x % y];
  return x || 1n;
}

function rat(n: bigint, d: bigint = 1n): Rational {
  if (d === 0n) throw new Error('division by zero');
  const sign = d < 0n ? -1n : 1n;
  const g = gcd(n, d);
  return { n: (sign * n) / g, d: (sign * d) / g };
}

const add = (a: Rational, b: Rational) => rat(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a: Rational, b: Rational) => rat(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a: Rational, b: Rational) => rat(a.n * b.n, a.d * b.d);
const div = (a: Rational, b: Rational) => rat(a.n * b.d, a.d * b.n);

function tokenize(source: string): string[] | null {
  const normalised = source
    .replace(/₹|Rs\.?/g, '')
    .replace(/(\d),(?=\d{2,3}\b)/g, '$1')
    .replace(/[×✕✖]/g, '*')
    .replace(/(?<=\d)\s*x\s*(?=\d)/gi, '*')
    .replace(/÷/g, '/ ')
    .replace(/[−–]/g, '-')
    .trim();
  const tokens: string[] = [];
  // A fraction written without spaces, like 3/4, is a single value.
  const pattern = /\s*(\d+\/\d+|\d+(?:\.\d+)?|[+\-*/()])\s*/y;
  let index = 0;
  while (index < normalised.length) {
    pattern.lastIndex = index;
    const match = pattern.exec(normalised);
    if (!match) return null;
    tokens.push(match[1]);
    index = pattern.lastIndex;
  }
  return tokens;
}

function parseValue(token: string): Rational {
  if (token.includes('/') && token.length > 1) {
    const [n, d] = token.split('/');
    return rat(BigInt(n), BigInt(d));
  }
  const [whole, fraction = ''] = token.split('.');
  return rat(BigInt(whole + fraction), 10n ** BigInt(fraction.length));
}

/** Returns null when the text is not a plain arithmetic expression. */
function evaluate(source: string): Rational | null {
  const tokens = tokenize(source);
  if (!tokens || tokens.length === 0) return null;
  let position = 0;
  const peek = () => tokens[position];
  const next = () => tokens[position++];

  function factor(): Rational {
    const token = next();
    if (token === '(') {
      const value = expression();
      if (next() !== ')') throw new Error('unbalanced');
      return value;
    }
    if (token === '-') return sub(rat(0n), factor());
    if (token === undefined || !/^\d/.test(token)) throw new Error('expected number');
    return parseValue(token);
  }
  function term(): Rational {
    let value = factor();
    while (peek() === '*' || peek() === '/') {
      value = next() === '*' ? mul(value, factor()) : div(value, factor());
    }
    return value;
  }
  function expression(): Rational {
    let value = term();
    while (peek() === '+' || peek() === '-') {
      value = next() === '+' ? add(value, term()) : sub(value, term());
    }
    return value;
  }
  try {
    const value = expression();
    return position === tokens.length ? value : null;
  } catch {
    return null;
  }
}

export type Verdict = 'true' | 'false' | 'unknown';

/** Checks statements such as "2 + 3 = 5", "3/4 > 1/2" or "4 × 3 = 12 = 6 + 6". */
export function checkStatement(statement: string): Verdict {
  if (/[?□_]|\.\.\./.test(statement)) return 'unknown';
  const parts = statement.split(/(=|≠|<|>)/);
  if (parts.length < 3) return 'unknown';
  let sawUnknown = false;
  for (let i = 1; i < parts.length; i += 2) {
    const left = evaluate(parts[i - 1]);
    const right = evaluate(parts[i + 1]);
    if (!left || !right) { sawUnknown = true; continue; }
    const difference = sub(left, right).n;
    const operator = parts[i];
    const holds = operator === '=' ? difference === 0n
      : operator === '≠' ? difference !== 0n
      : operator === '<' ? difference < 0n
      : difference > 0n;
    if (!holds) return 'false';
  }
  return sawUnknown ? 'unknown' : 'true';
}

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

const TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

export function wordsToDigits(textValue: string): string {
  // Compound numbers first, so "twenty-five" is not read as "twenty minus five".
  return textValue
    .replace(/\b(one|a) hundred\b/gi, '100')
    .replace(new RegExp(`\\b(${TENS.join('|')})(?:[- ](${NUMBER_WORDS.slice(1, 10).join('|')}))?\\b`, 'gi'), (_match, tens: string, ones?: string) =>
      String((TENS.indexOf(tens.toLowerCase()) + 2) * 10 + (ones ? NUMBER_WORDS.indexOf(ones.toLowerCase()) : 0)))
    .replace(new RegExp(`\\b(${NUMBER_WORDS.join('|')})\\b`, 'gi'), (word) => String(NUMBER_WORDS.indexOf(word.toLowerCase())));
}

/** Which choice a typed or spoken reply means, or -1 if it is not an answer. */
export function matchChoice(reply: string, choices: string[]): number {
  const tidy = (value: string) => wordsToDigits(value).toLowerCase().replace(/^(it is|it's|i think|the answer is|answer is|is it)\s+/, '').replace(/[^a-z0-9/ ]/g, '').trim();
  const wanted = tidy(reply);
  return wanted ? choices.findIndex((choice) => tidy(choice) === wanted) : -1;
}

export function numberWord(value: number): string {
  if (value >= 0 && value <= 20) return NUMBER_WORDS[value];
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  if (value > 20 && value < 100) return tens[Math.floor(value / 10)] + (value % 10 ? `-${NUMBER_WORDS[value % 10]}` : '');
  if (value === 100) return 'one hundred';
  return String(value);
}

/**
 * Finds sums spoken in narration ("two plus three makes six") and returns the
 * ones that are false. Deliberately conservative: negated or open questions are
 * skipped rather than guessed at.
 */
export function findFalseClaims(narration: string): string[] {
  const normalised = wordsToDigits(narration)
    .replace(/\bplus\b/gi, '+')
    .replace(/\bminus\b/gi, '-')
    .replace(/\b(times|multiplied by)\b/gi, '×')
    .replace(/\bdivided by\b/gi, '÷')
    .replace(/\b(is equal to|equals|equal to|makes|gives us|gives)\b/gi, '=');
  const claim = /(?<![\d./])\d+(?:\.\d+|\/\d+)?(?:\s*(?:[+\-−×÷*]|(?<=\d)\s+x\s+(?=\d))\s*\d+(?:\.\d+|\/\d+)?)+\s*=\s*\d+(?:\.\d+|\/\d+)?(?![\d/])/g;
  const wrong: string[] = [];
  for (const sentence of normalised.split(/(?<=[.!?])\s+/)) {
    if (/\b(not|never|wrong|incorrect|mistake|isn't|doesn't|don't|if|think|thought|said|says)\b|\?/i.test(sentence)) continue;
    for (const match of sentence.matchAll(claim)) {
      const after = sentence.slice((match.index ?? 0) + match[0].length);
      if (/^\s*(remainder|r\s*\d|and\s+\d|\.\d|tens|hundreds|ones|thousands)/i.test(after)) continue;
      const before = sentence.slice(0, match.index);
      // "10 + 2 + 3 = 15" must be matched whole, never from the middle.
      if (/[+\-−×÷*(]\s*$/.test(before)) continue;
      if (checkStatement(match[0].replace(/\s+x\s+/g, ' × ')) === 'false') wrong.push(match[0]);
    }
  }
  return wrong;
}
