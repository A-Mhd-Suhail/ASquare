/**
 * Exact arithmetic used to check what the teacher says. Generated explanations
 * are never trusted for calculations: every equation on the board and every
 * simple sum in the narration is evaluated here.
 *
 * The one rule: "false" is said only when it is certain. Anything this cannot
 * read, and any algebra that is not an identity (an equation to be solved), is
 * "unknown", so a true statement is never thrown away.
 */

interface Rational { n: bigint; d: bigint }
/** Exact where it can be; a float only for irrational values such as √2 and π. */
type Value = Rational | number;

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

/** Numbers past this size are not school sums, and would only tie up the board. */
const MAX_BITS = 4000;
const bits = (x: bigint) => (x < 0n ? -x : x).toString(2).length;

const float = (v: Value) => (typeof v === 'number' ? v : Number(v.n) / Number(v.d));
function finite(x: number): number {
  if (!Number.isFinite(x)) throw new Error('not a number');
  return x;
}
type Op = '+' | '-' | '*' | '/';
function apply(op: Op, a: Value, b: Value): Value {
  if (typeof a === 'number' || typeof b === 'number') {
    const [x, y] = [float(a), float(b)];
    return finite(op === '+' ? x + y : op === '-' ? x - y : op === '*' ? x * y : x / y);
  }
  const value = op === '+' ? rat(a.n * b.d + b.n * a.d, a.d * b.d)
    : op === '-' ? rat(a.n * b.d - b.n * a.d, a.d * b.d)
      : op === '*' ? rat(a.n * b.n, a.d * b.d)
        : rat(a.n * b.d, a.d * b.n);
  if (bits(value.n) > MAX_BITS || bits(value.d) > MAX_BITS) throw new Error('too large');
  return value;
}

/** The whole-number k-th root of a whole number, or null when it has none. */
function exactRoot(value: bigint, k: number): bigint | null {
  if (value < 2n) return value;
  if (bits(value) > 1000) return null;
  const guess = BigInt(Math.round(Number(value) ** (1 / k)));
  for (let candidate = guess - 2n; candidate <= guess + 2n; candidate++) {
    if (candidate > 0n && candidate ** BigInt(k) === value) return candidate;
  }
  return null;
}

function root(value: Value, k: number): Value {
  const negative = float(value) < 0;
  // An even root of a negative number is not a real number: left unjudged.
  if (negative && k % 2 === 0) throw new Error('not real');
  if (typeof value !== 'number') {
    const n = exactRoot(negative ? -value.n : value.n, k);
    const d = exactRoot(value.d, k);
    if (n !== null && d !== null) return rat(negative ? -n : n, d);
  }
  return finite((negative ? -1 : 1) * Math.abs(float(value)) ** (1 / k));
}

function power(base: Value, exponent: Value): Value {
  if (typeof exponent === 'number') {
    if (float(base) < 0) throw new Error('not real');
    return finite(float(base) ** exponent);
  }
  const { n, d } = exponent;
  if (d > 6n || n > 200n || n < -200n) throw new Error('too large');
  const from = d === 1n ? base : root(base, Number(d));
  const times = n < 0n ? -n : n;
  if (times === 0n) {
    if (float(from) === 0) throw new Error('undefined');
    return rat(1n);
  }
  let value: Value;
  if (typeof from === 'number') value = finite(from ** Number(times));
  else {
    if (BigInt(Math.max(bits(from.n), bits(from.d))) * times > BigInt(MAX_BITS)) throw new Error('too large');
    value = rat(from.n ** times, from.d ** times);
  }
  return n < 0n ? apply('/', rat(1n), value) : value;
}

const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const GREEK = 'αβγδεζηθικλμνξορστυφχψωΓΔΘΛΞΣΦΨΩ';
/** Two letters that are a function or a word, never two variables multiplied. */
const NOT_PRODUCTS = new Set(['ln', 'lg', 'tg', 'or', 'of', 'is', 'to', 'in']);

interface Token { kind: 'number' | 'fraction' | 'name' | 'op'; text: string; spaced: boolean }

function tokenize(source: string): Token[] | null {
  const normalised = source
    .replace(/₹|Rs\.?/g, '')
    .replace(/(\d),(?=\d{2,3}\b)/g, '$1')
    .replace(/\*\*/g, '^')
    .replace(/[×✕✖·⋅]/g, '*')
    .replace(/(?<=\d)\s*x\s*(?=\d)/gi, '*')
    .replace(/[−–]/g, '-')
    // 90° is a number; 32°F is left unread.
    .replace(/°(?![A-Za-z])/g, '')
    .replace(/\bsqrt\b/gi, '√')
    .replace(/\bcbrt\b/gi, '∛')
    .replace(/(⁻)?([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (_match, minus: string | undefined, digits: string) => `^(${minus ? '-' : ''}${[...digits].map((c) => SUPERSCRIPTS.indexOf(c)).join('')})`)
    .replace(/[[{]/g, '(')
    .replace(/[\]}]/g, ')')
    .trim();
  const tokens: Token[] = [];
  const pattern = new RegExp(`(\\s*)(?:(\\d+(?:\\.\\d+)?|\\.\\d+)|([A-Za-z${GREEK}]+|π)|([+\\-*/÷^()√∛]))`, 'y');
  let index = 0;
  while (index < normalised.length) {
    pattern.lastIndex = index;
    const match = pattern.exec(normalised);
    if (!match) return null;
    index = pattern.lastIndex;
    const [, space, number, name, op] = match;
    const spaced = space.length > 0;
    if (number !== undefined) {
      // A fraction written without spaces, like 3/4, is a single value, unless a power or a root binds tighter.
      const rest = /^\/(\d+)(?![\d.^(A-Za-z√π⁰-⁹])/.exec(normalised.slice(index));
      const before = tokens.at(-1)?.text;
      if (rest && !number.includes('.') && before !== '^' && before !== '√' && before !== '∛') {
        tokens.push({ kind: 'fraction', text: `${number}/${rest[1]}`, spaced });
        index += rest[0].length;
      } else tokens.push({ kind: 'number', text: number, spaced });
    } else if (name !== undefined) {
      if (name === 'π' || name.toLowerCase() === 'pi') { tokens.push({ kind: 'name', text: 'π', spaced }); continue; }
      // Words ("area", "apples", "sin") are not algebra.
      if (name.length > 2 || NOT_PRODUCTS.has(name.toLowerCase())) return null;
      [...name].forEach((letter, i) => tokens.push({ kind: 'name', text: letter, spaced: spaced && i === 0 }));
    } else tokens.push({ kind: 'op', text: op, spaced });
  }
  return tokens;
}

function decimal(token: string): Rational {
  const [whole, fraction = ''] = token.split('.');
  if (whole.length + fraction.length > 30) throw new Error('too large');
  return rat(BigInt((whole || '0') + fraction), 10n ** BigInt(fraction.length));
}

/** Evaluates the tokens with these values for the letters. Throws when it cannot be worked out. */
function compute(tokens: Token[], letters: Map<string, Value>): Value {
  let position = 0;
  let depth = 0;
  const peek = () => tokens[position]?.text;
  const next = () => tokens[position++];

  function primary(): Value {
    const token = next();
    if (!token) throw new Error('unfinished');
    if (token.kind === 'number') return decimal(token.text);
    if (token.kind === 'fraction') {
      const [n, d] = token.text.split('/');
      return rat(BigInt(n), BigInt(d));
    }
    if (token.kind === 'name') {
      if (token.text === 'π') return Math.PI;
      const value = letters.get(token.text);
      if (value === undefined) throw new Error('unknown letter');
      return value;
    }
    if (token.text === '(') {
      const value = expression();
      if (next()?.text !== ')') throw new Error('unbalanced');
      return value;
    }
    if (token.text === '√' || token.text === '∛') return root(raised(), token.text === '√' ? 2 : 3);
    throw new Error('expected a value');
  }
  function raised(): Value {
    const base = primary();
    if (peek() !== '^') return base;
    next();
    return power(base, factor());
  }
  function factor(): Value {
    if (++depth > 40) throw new Error('too deep');
    let value: Value;
    if (peek() === '-') { next(); value = apply('-', rat(0n), factor()); }
    else if (peek() === '+') { next(); value = factor(); }
    else value = raised();
    depth--;
    return value;
  }
  function term(): Value {
    let value = factor();
    let divided = false;
    for (;;) {
      const token = tokens[position];
      const sign = token?.text;
      if (sign === '*' || sign === '/' || sign === '÷') {
        next();
        divided ||= sign !== '*';
        value = apply(sign === '*' ? '*' : '/', value, factor());
        continue;
      }
      // 2x, 3(4+1), 2√2 and (a+b)(a-b): multiplication that is written by putting things side by side.
      const previous = tokens[position - 1];
      const beside = token && (token.kind === 'name' || sign === '(' || sign === '√')
        && (!token.spaced || (previous.text === ')' && sign === '('));
      if (!beside) return value;
      // 1/2x and 8 ÷ 2(2+2) can be read two ways, so they are not judged.
      if (divided || previous.kind === 'fraction' && token.kind === 'name') throw new Error('ambiguous');
      value = apply('*', value, raised());
    }
  }
  function expression(): Value {
    let value = term();
    while (peek() === '+' || peek() === '-') {
      const sign = next().text as Op;
      value = apply(sign, value, term());
    }
    return value;
  }
  const value = expression();
  if (position !== tokens.length) throw new Error('left over');
  return value;
}

/** True when the two values are the same number. */
function same(a: Value, b: Value): boolean {
  if (typeof a !== 'number' && typeof b !== 'number') return a.n === b.n && a.d === b.d;
  const [x, y] = [float(a), float(b)];
  return Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y));
}
const relative = (a: Value, b: Value) => Math.abs(float(a) - float(b)) / Math.max(Math.abs(float(a)), Math.abs(float(b)), 1e-9);

/** Whether two sides with letters in them are equal whatever the letters stand for. */
function identity(left: Token[], right: Token[]): boolean {
  const names = [...new Set([...left, ...right].filter((t) => t.kind === 'name' && t.text !== 'π').map((t) => t.text))];
  try {
    for (let sample = 0; sample < 4; sample++) {
      const values = new Map<string, Value>(names.map((name, i) => [name, rat(BigInt(((sample + i) % 2 ? -1 : 1) * (7 + 13 * i + 31 * sample * (i + 1))), BigInt(11 + 2 * sample))]));
      if (!same(compute(left, values), compute(right, values))) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export type Verdict = 'true' | 'false' | 'unknown';

const UNITS = /^\s*(-?\d+(?:\.\d+)?)\s+(?:mm|cm|m|km|mg|g|kg|s|h|N|J|W|V|A|Ω|Hz|Pa|K|mol|mL|L|m\/s|km\/h|m\/s\^?[2²]|(?:cm|m)(?:\^?[23]|[²³])|kg\/m(?:\^?3|³))\.?\s*$/;
/** "2 × 5 = 11 m": the unit is set aside so the number is still checked. */
function withoutUnit(side: string, other: string): string {
  const found = UNITS.exec(side);
  return found && /^[\d\s.+\-−×÷*/^()√]+$/.test(other) && /\d\s*[+\-−×÷*/^]|√/.test(other) ? found[1] : side;
}

function compare(leftText: string, operator: string, rightText: string): Verdict {
  const left = tokenize(withoutUnit(leftText, rightText));
  const right = tokenize(withoutUnit(rightText, leftText));
  if (!left?.length || !right?.length) return 'unknown';
  if ([...left, ...right].some((t) => t.kind === 'name' && t.text !== 'π')) {
    return (operator === '=' || operator === '≈') && identity(left, right) ? 'true' : 'unknown';
  }
  let a: Value;
  let b: Value;
  try {
    a = compute(left, new Map());
    b = compute(right, new Map());
  } catch {
    return 'unknown';
  }
  const equal = same(a, b);
  const holds = (value: boolean): Verdict => (value ? 'true' : 'false');
  switch (operator) {
    case '=':
      if (equal) return 'true';
      // √2 = 1.414 and π × 3² = 28.26 are how these are written in school.
      return (typeof a === 'number' || typeof b === 'number') && relative(a, b) < 0.005 ? 'unknown' : 'false';
    case '≈': return equal || relative(a, b) < 0.01 ? 'true' : relative(a, b) < 0.05 ? 'unknown' : 'false';
    case '≠': return holds(!equal);
    case '<': return holds(!equal && float(apply('-', a, b)) < 0);
    case '>': return holds(!equal && float(apply('-', a, b)) > 0);
    case '≤': return holds(equal || float(apply('-', a, b)) < 0);
    default: return holds(equal || float(apply('-', a, b)) > 0);
  }
}

const combine = (verdicts: Verdict[]): Verdict => (verdicts.includes('false') ? 'false' : verdicts.length && verdicts.every((v) => v === 'true') ? 'true' : 'unknown');

/** Checks statements such as "2 + 3 = 5", "3/4 > 1/2", "(x + 1)^2 = x^2 + 2x + 1" or "4 × 3 = 12 = 6 + 6". */
export function checkStatement(statement: string): Verdict {
  if (/[?□_±∓→⇌]|\.\.\.|->/.test(statement) || statement.length > 200) return 'unknown';
  const pieces = statement.replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/!=/g, '≠')
    .split(/=>|⇒|⟹|∴|∵/).filter((piece) => piece.trim());
  const verdicts = pieces.map((piece): Verdict => {
    const parts = piece.split(/(=|≠|<|>|≤|≥|≈)/);
    if (parts.length < 3) return 'unknown';
    const found: Verdict[] = [];
    for (let i = 1; i < parts.length; i += 2) found.push(compare(parts[i - 1], parts[i], parts[i + 1]));
    return combine(found);
  });
  return combine(verdicts);
}

const ELEMENTS = new Set(('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe '
  + 'Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr').split(' '));

/** The atoms in a formula such as Ca(OH)2 or CuSO4·5H2O, or null when it is not one. */
export function atomsOf(formula: string): Map<string, number> | null {
  const total = new Map<string, number>();
  for (const part of formula.split(/[·.]/)) {
    const lead = /^(\d+)(?=[A-Z([])/.exec(part);
    const times = lead ? Number(lead[1]) : 1;
    const stack: Map<string, number>[] = [new Map()];
    const pattern = /([A-Z][a-z]?)(\d*)|([([])|[)\]](\d*)/y;
    let index = lead?.[0].length ?? 0;
    if (index >= part.length) return null;
    while (index < part.length) {
      pattern.lastIndex = index;
      const match = pattern.exec(part);
      if (!match) return null;
      index = pattern.lastIndex;
      const [, element, count, open, after] = match;
      if (element) {
        if (!ELEMENTS.has(element)) return null;
        const top = stack[stack.length - 1];
        top.set(element, (top.get(element) ?? 0) + Number(count || 1));
      } else if (open) stack.push(new Map());
      else {
        const group = stack.pop();
        const top = stack[stack.length - 1];
        if (!group || !top) return null;
        for (const [name, n] of group) top.set(name, (top.get(name) ?? 0) + n * Number(after || 1));
      }
    }
    if (stack.length !== 1) return null;
    for (const [name, n] of stack[0]) total.set(name, (total.get(name) ?? 0) + n * times);
  }
  return total;
}

/** Whether a chemical equation has the same atoms on both sides. "unknown" when it is not clearly one. */
export function checkChemical(equation: string): 'balanced' | 'unbalanced' | 'unknown' {
  const text = equation
    .replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080))
    .replace(/<=>|<->|->|⟶|⇌|⇋/g, '→')
    .replace(/\((?:s|l|g|aq)\)|[↑↓Δ]/g, '');
  const sides = text.split('→');
  if (sides.length !== 2) return 'unknown';
  // "C → F" alone could be anything: something must look like chemistry.
  let chemical = false;
  const counted = sides.map((side) => {
    const total = new Map<string, number>();
    for (const raw of side.trim().split(/\s+\+\s+|\+(?=\d*\s*[A-Z([e])/)) {
      let term = raw.trim().replace(/(?:\^\{?\d*[+\-−]\}?|[⁰¹²³⁴-⁹]*[⁺⁻]|(?<=[A-Za-z\d)\]])[+\-−])$/, '');
      const coefficient = /^(\d+\/\d+|\d+)\s*/.exec(term);
      let times = 1;
      if (coefficient) {
        const [n, d = '1'] = coefficient[1].split('/');
        times = Number(n) / Number(d);
        term = term.slice(coefficient[0].length);
        chemical = true;
        // 14C and 238U are mass numbers, which are not counted like this.
        if (times > 8 && ELEMENTS.has(term)) return null;
      }
      if (term === 'e') continue;
      const atoms = atomsOf(term);
      if (!atoms) return null;
      if (/\d|[A-Z].*[A-Z]/.test(term)) chemical = true;
      for (const [name, n] of atoms) total.set(name, (total.get(name) ?? 0) + n * times);
    }
    return total;
  });
  const [left, right] = counted;
  if (!left || !right || !chemical) return 'unknown';
  const names = new Set([...left.keys(), ...right.keys()]);
  return [...names].every((name) => Math.abs((left.get(name) ?? 0) - (right.get(name) ?? 0)) < 1e-9) ? 'balanced' : 'unbalanced';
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

/** A run of numbers, signs and single letters: the written part of a sentence that can be checked. */
const MATH_PIECE = /\d+(?:,\d{2,3})*(?:\.\d+)?(?:[A-Za-zα-ω]{1,2}(?![A-Za-z]))?|(?<![A-Za-z])(?:pi|[b-hj-zB-HJ-Zα-ω])(?![A-Za-z])|[+\-−–×÷*/^=()√∛·≠≤≥≈<>²³⁴⁵⁶⁷⁸⁹⁰¹⁻π₹%°|_]|\.\.\./g;

function mathRuns(sentence: string): { text: string; start: number; end: number }[] {
  const runs: { text: string; start: number; end: number }[] = [];
  for (const piece of sentence.matchAll(MATH_PIECE)) {
    const start = piece.index;
    const end = start + piece[0].length;
    const last = runs.at(-1);
    if (last && !sentence.slice(last.end, start).trim()) last.end = end;
    else runs.push({ text: '', start, end });
  }
  return runs.map((run) => ({ ...run, text: sentence.slice(run.start, run.end) }));
}

/**
 * Finds sums spoken in narration ("two plus three makes six") and returns the
 * ones that are false. Deliberately conservative: negated or open questions, and
 * sums that are only part of a longer phrase, are skipped rather than guessed at.
 */
export function findFalseClaims(narration: string): string[] {
  const normalised = wordsToDigits(narration)
    .replace(/\bplus\b/gi, '+')
    .replace(/\bminus\b/gi, '-')
    .replace(/\b(times|multiplied by)\b/gi, '×')
    .replace(/\bdivided by\b/gi, '÷')
    .replace(/\b(is equal to|equals|equal to|makes|gives us|gives)\b/gi, '=')
    .replace(/(?<=\d)\s+x\s+(?=\d)/g, ' × ');
  const wrong: string[] = [];
  for (const sentence of normalised.split(/(?<=[.!?])\s+/)) {
    if (/\b(not|never|wrong|incorrect|mistake|isn't|doesn't|don't|if|think|thought|said|says)\b|\?/i.test(sentence)) continue;
    for (const run of mathRuns(sentence)) {
      // A dash at the end is punctuation, and an unclosed bracket is an aside: "(1 mark)".
      let claim = run.text;
      while (claim.split('(').length > claim.split(')').length) claim = claim.slice(0, claim.lastIndexOf('('));
      claim = claim.replace(/\s*[\-−–]+$/, '').trim();
      if (!claim.includes('=') || !/[+\-−–×÷*/^√∛²³]/.test(claim.slice(0, claim.lastIndexOf('=')))) continue;
      // It starts in the middle of something said in words: "3 squared + 4", "apples - 3".
      if (/^(?:[+×÷*/^=)]|[\-−–](?=\s))/.test(claim)) continue;
      const before = sentence.slice(0, run.start);
      const after = sentence.slice(run.end);
      if (/\b(of|root|sin|cos|tan|cot|sec|cosec|log|ln|than|half|twice|double|triple)\s*$|\d\s*:\s*$/i.test(before)) continue;
      if (/^\s*(remainder|r\s*\d|and\s+\d|\.\d|:\s*\d|tens|hundreds|ones|thousands|squared|cubed|percent|of\b)/i.test(after)) continue;
      if (checkStatement(claim) === 'false') wrong.push(claim);
    }
  }
  return wrong;
}
