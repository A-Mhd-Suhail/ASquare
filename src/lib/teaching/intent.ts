import { isEarlyYears, isUpperSchool, type GradeId } from '../grades';
import { wordsToDigits } from '../scene/math';
import { SHAPES, type Focus } from '../scene/schema';
import { alphabetLesson, ALPHABET, letterAgain } from './builtin/literacy';
import { countingLesson, numberAgain } from './builtin/numbers';
import { canTeachSum, operationLesson, sumAgain, sumDoubt, timesTable, type Op, type Sum } from './builtin/arithmetic';
import { compareShapes, shapesLesson, type ShapeName } from './builtin/shapes';
import { fractionLesson, fractionsIntro } from './builtin/fractions';
import type { BuiltinLesson } from './builtin/types';

export type Intent =
  /** A request the verified built-in teaching logic fully covers. */
  | { kind: 'builtin'; topic: string; lesson: BuiltinLesson }
  /** Too little to go on: ask a simple question back. */
  | { kind: 'clarify'; question: string; options: string[] }
  /** Needs the AI teacher. */
  | { kind: 'open' };

interface UnderstandInput {
  message: string;
  grade: GradeId;
  mode: 'lesson' | 'doubt';
  focus?: Focus;
}

/**
 * Words that carry no extra meaning around a recognised topic. If anything else
 * is left over, the question is richer than the built-in logic can honestly
 * answer, and it goes to the AI.
 */
const FILLER = new Set(('a an and the me my us i we you please can could would will do does did to of about on in for with how what why is are am it its this that these those ' +
  'teach learn show explain tell say write read count counting solve calculate find work out give gives make makes get got mean means ' +
  'lesson topic number numbers letter letters alphabet alphabets sum answer equal equals result much many some all more again ' +
  'from till until between let lets want like know understand difference different vs versus shape shapes fraction fractions table tables times multiplication ' +
  'kids child today now hi hello teacher ma\'am maam sir miss right correct wrong true so then also use using uses first start begin basics basic simple').split(/\s+/));

function onlyFiller(text: string, extra: string[] = []): boolean {
  return text.toLowerCase().split(/[^a-z']+/).filter(Boolean).every((word) => FILLER.has(word) || extra.includes(word));
}

const VAGUE = /^(wait[,!. ]*)?(but )?(why|how|what)?[\s,]*(is this|is that|does this|does that|do we|did we|did that|did it)?[\s,]*(happening|happen|so|like that|that|this|it|work|works)?[?.! ]*$|^(wait[,!. ]*)?(i (do not|don't|dont|didn't|didnt|did not) (understand|get( it| that| this)?)|i am confused|i'm confused|confused|explain( (it|this|that))?( (again|once more|another way|slowly))?|(say|show)( (it|this|that|me))? (again|once more|one more time)|again|one more time|repeat( (it|this|that|please))?|what do you mean|can you repeat( (it|this|that))?|not clear)[?.! ]*$/i;

/** The commonest ways a Tamil or Telugu child says they did not understand, or asks for it again, with nothing else. */
const LOCAL_VAGUE = /^(?:(?:எனக்கு(?:த்|ப்)?|இது|அது)\s*)*(?:புரியல(?:ை)?|புரியவில்லை|தெரியல(?:ை)?|தெரியவில்லை|(?:மறுபடியும்|மீண்டும்) சொல்(?:லு|லுங்கள்)?)[?.! ]*$|^(?:(?:నాకు|ఇది)\s*)*(?:అర్థం కాలేదు|అర్థంకాలేదు|తెలియదు|(?:మళ్ళీ|మళ్లీ) చెప్పండి|(?:మళ్ళీ|మళ్లీ) చెప్పు)[?.! ]*$/;

export function isVagueDoubt(message: string): boolean {
  const value = message.trim().replace(/\bplease\b/gi, '').replace(/\s+/g, ' ').trim();
  return value.length > 0 && (VAGUE.test(value) || LOCAL_VAGUE.test(value));
}

/** What to ask a Tamil or Telugu child who says "I don't understand" when no lesson is open. Nothing is guessed. */
export function localClarify(language: 'ta' | 'te', early: boolean, upper = false): { question: string; options: string[] } {
  if (upper) return language === 'ta'
    ? { question: 'எந்தப் பாடத்தை விளக்க வேண்டும்?', options: ['எனக்கு இயற்கணிதம் கற்றுக்கொடு', 'எனக்கு ஒளிச்சேர்க்கையை விளக்கு', 'எனக்கு நியூட்டனின் விதிகளை விளக்கு'] }
    : { question: 'ఏ పాఠం వివరించాలి?', options: ['నాకు బీజగణితం నేర్పించు', 'నాకు కిరణజన్య సంయోగక్రియ వివరించు', 'నాకు న్యూటన్ నియమాలు వివరించు'] };
  if (language === 'ta') return { question: 'எந்தப் பாடத்தை விளக்க வேண்டும்?', options: early ? ['எனக்கு A, B, C கற்றுக்கொடு', 'எனக்கு 1 முதல் 10 வரை கற்றுக்கொடு', 'எனக்கு வடிவங்கள் கற்றுக்கொடு'] : ['எனக்குக் கூட்டல் கற்றுக்கொடு', 'எனக்குப் பின்னங்கள் கற்றுக்கொடு', 'எனக்கு வடிவங்கள் கற்றுக்கொடு'] };
  return { question: 'ఏ పాఠం వివరించాలి?', options: early ? ['నాకు A, B, C నేర్పించు', 'నాకు 1 నుంచి 10 వరకు నేర్పించు', 'నాకు ఆకారాలు నేర్పించు'] : ['నాకు కూడిక నేర్పించు', 'నాకు భిన్నాలు నేర్పించు', 'నాకు ఆకారాలు నేర్పించు'] };
}

/** Re-explains whatever is on the board, using a different picture. */
export function builtinReexplain(focus: Focus, grade: GradeId): BuiltinLesson {
  const context = { grade };
  switch (focus.type) {
    case 'math': return sumAgain({ a: focus.a, b: focus.b, op: focus.op }, context);
    case 'letter': return letterAgain(focus.letter);
    case 'number': return numberAgain(focus.value);
    case 'shape': return shapesLesson([focus.shape], context);
    case 'fraction': return fractionLesson(focus.numerator, focus.denominator, context);
  }
}

function normalise(message: string): string {
  return wordsToDigits(message.toLowerCase())
    .replace(/[“”"]/g, '')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseSum(text: string): { sum: Sum; claimed?: number; rest: string } | null {
  const phrased = text
    .replace(/\b(plus|added to)\b/g, '+')
    .replace(/\b(minus|take away|takeaway)\b/g, '-')
    .replace(/\b(multiplied by|into|times)\b/g, '×')
    .replace(/\b(divided by)\b/g, '÷')
    .replace(/(\d)\s*[x*]\s*(?=\d)/g, '$1 × ')
    .replace(/(\d)\s*\/\s*(?=\d)(?=.*\bdivide)/g, '$1 ÷ ');
  const match = /(?<![\d./])(\d{1,6})\s*([+\-−×÷])\s*(\d{1,6})(?![\d./])/.exec(phrased);
  if (!match) return null;
  let rest = phrased.slice(0, match.index) + ' ' + phrased.slice(match.index + match[0].length);
  // More operators or operands mean a longer expression.
  if (/\d\s*[+\-−×÷]|[+\-−×÷]\s*\d/.test(rest)) return null;
  let claimed: number | undefined;
  const claim = /(?:=|\bequals?(?: to)?\b|\bis\b|\bmakes?\b|\bgives?\b|\bnot\b)\s*(\d{1,6})(?![\d./])/.exec(rest);
  if (claim) {
    claimed = Number(claim[1]);
    rest = rest.slice(0, claim.index) + ' ' + rest.slice(claim.index + claim[0].length);
  }
  if (/\d/.test(rest)) return null;
  const op = match[2] === '−' ? '-' : (match[2] as Op);
  return { sum: { a: Number(match[1]), b: Number(match[3]), op }, claimed, rest };
}

const OPERATION_WORDS: [RegExp, Op][] = [
  [/\b(addition|adding|add)\b/, '+'],
  [/\b(subtraction|subtracting|subtract|take away)\b/, '-'],
  [/\b(multiplication|multiplying|multiply)\b/, '×'],
  [/\b(division|dividing|divide)\b/, '÷'],
];

const TEACHING = /\b(teach|learn|show|explain|start|practise|practice|count|write)\b/;

function understandLetters(text: string, original: string, grade: GradeId): Intent | null {
  const mentionsAlphabet = /\b(alphabets?|abc|letters?)\b/.test(text);
  const single = /\bletter\s+([a-z])\b/.exec(text);
  const range = /\b(?:letters?|alphabets?)?\s*(?:from\s+)?\b([a-z])\s*(?:to|-)\s*([a-z])\b/.exec(text);
  // "A, B, C" or "a b c": three or more single letters in a row.
  const list = /(?<![a-z'])([a-z](?:\s*(?:,|and|\s)\s*(?:and\s+)?[a-z](?![a-z'])){2,})(?![a-z'])/.exec(text);
  const asks = TEACHING.test(text) || /^(abc|a b c|alphabets?)[.!? ]*$/.test(text);
  if (!asks) return null;

  let letters: string[] | null = null;
  let consumed = '';
  if (list) {
    letters = list[1].replace(/\band\b/g, ' ').match(/[a-z]/g);
    consumed = list[1];
    // "teach me a" style fragments must not swallow the article "a".
    if (letters && letters.length < 3) letters = null;
  }
  if (!letters && range && (mentionsAlphabet || /\bfrom\b/.test(range[0]) || TEACHING.test(text))) {
    const start = ALPHABET.indexOf(range[1].toUpperCase());
    const end = ALPHABET.indexOf(range[2].toUpperCase());
    if (start >= 0 && end > start) { letters = ALPHABET.slice(start, end + 1); consumed = range[0]; }
  }
  if (!letters && single) { letters = [single[1]]; consumed = single[0]; }
  if (!letters && /\babc\b/.test(text)) { letters = /\babcd\b/.test(text) ? ['a', 'b', 'c', 'd'] : ['a', 'b', 'c']; consumed = 'abc'; }
  if (!letters && /\b(alphabets?)\b/.test(text)) {
    letters = /\b(whole|full|all|entire|a to z)\b/.test(original.toLowerCase()) ? ALPHABET : ALPHABET.slice(0, grade === 'prek' ? 3 : 5);
  }
  if (!letters) return null;
  const rest = text.replace(consumed, ' ');
  if (!onlyFiller(rest, ['english', 'whole', 'full', 'entire', 'capital', 'small', 'abc', 'abcd', 'sound', 'sounds', 'phonics', 'trace', 'tracing', 'z'])) return null;
  const upper = [...new Set(letters.map((l) => l.toUpperCase()))];
  return { kind: 'builtin', topic: 'letters', lesson: alphabetLesson(upper, { grade }) };
}

function understandCounting(text: string, grade: GradeId): Intent | null {
  const about = /\b(numbers?|count|counting)\b/.test(text);
  if (!about || !TEACHING.test(text)) return null;
  const range = /(\d{1,3})\s*(?:to|-|till|until|and)\s*(\d{1,3})/.exec(text);
  const upTo = /\b(?:to|till|until|upto|up to)\s+(\d{1,3})\b/.exec(text);
  const one = /\bnumber\s+(\d{1,3})\b/.exec(text);
  let from: number, to: number, consumed = '';
  if (range) { from = Number(range[1]); to = Number(range[2]); consumed = range[0]; }
  else if (upTo) { from = 1; to = Number(upTo[1]); consumed = upTo[0]; }
  else if (one) { from = to = Number(one[1]); consumed = one[0]; }
  else {
    // "Teach me numbers" for older classes means number systems, which is the AI's job.
    if (!isEarlyYears(grade)) return null;
    from = 1; to = grade === 'prek' ? 5 : grade === 'lkg' ? 10 : 20; consumed = '';
  }
  if (Math.abs(to - from) > 29 || Math.max(from, to) > 100) return null;
  if (!onlyFiller(text.replace(consumed, ' '), ['up', 'upto', 'trace', 'tracing'])) return null;
  return { kind: 'builtin', topic: 'counting', lesson: countingLesson(from, to, { grade }) };
}

/** What Class 6 and above are offered when they have not said what to learn. */
const UPPER_OPTIONS = ['Explain integers', 'How do I solve an equation?', 'How does photosynthesis work?'];

/**
 * Class 6 and above are always taught by the AI teacher. The built-in lessons, pictures of mangoes and
 * column sums are for the early classes, and would answer a different question from the one asked.
 */
function understandUpper(message: string, mode: 'lesson' | 'doubt', focus?: Focus): Intent {
  const bare = /^(teach( me)?|i want to learn|help( me)?|learn|teach me something|start( a)? lesson)[?!. ]*$/i.test(message.trim());
  if (bare || (isVagueDoubt(message) && !focus && mode === 'lesson')) return { kind: 'clarify', question: 'What would you like to learn about?', options: UPPER_OPTIONS };
  return { kind: 'open' };
}

export function understand({ message, grade, mode, focus }: UnderstandInput): Intent {
  if (isUpperSchool(grade)) return understandUpper(message, mode, focus);
  const context = { grade };

  if (isVagueDoubt(message)) {
    if (focus) return { kind: 'builtin', topic: 'again', lesson: builtinReexplain(focus, grade) };
    if (mode === 'doubt') return { kind: 'open' };
    return { kind: 'clarify', question: 'What would you like to learn about?', options: isEarlyYears(grade) ? ['Teach me A, B, C', 'Teach me numbers 1 to 10', 'Teach me shapes'] : ['Teach me addition', 'Teach me fractions', 'Teach me shapes'] };
  }

  const text = normalise(message).replace(/[?!.]+$/g, '').replace(/[?!]/g, ' ');

  if (/^(teach( me)?|i want to learn|help( me)?|learn|teach me something|start( a)? lesson)$/.test(text)) {
    return { kind: 'clarify', question: 'Happy to teach you! Which one shall we start with?', options: isEarlyYears(grade) ? ['Teach me A, B, C', 'Teach me numbers 1 to 10', 'Teach me shapes'] : ['Teach me multiplication', 'Teach me fractions', 'Teach me shapes'] };
  }

  const table = /\b(?:table of|multiplication table (?:of|for))\s+(\d{1,2})\b|\b(\d{1,2})\s*(?:times table|multiplication table)\b|\b(\d{1,2})\s+(?:ka )?table\b/.exec(text);
  if (table) {
    const n = Number(table[1] ?? table[2] ?? table[3]);
    if (n >= 1 && n <= 20 && onlyFiller(text.replace(table[0], ' '))) return { kind: 'builtin', topic: 'table', lesson: timesTable(n, context) };
  }

  const sum = parseSum(text);
  if (sum && onlyFiller(sum.rest, ['by', 'step', 'steps', 'not', 'question', 'doubt', 'wait', 'but', 'minus', 'plus']) && canTeachSum(sum.sum)) {
    return { kind: 'builtin', topic: 'sum', lesson: sumDoubt(sum.sum, context, sum.claimed) };
  }
  if (sum) return { kind: 'open' };

  const fraction = /(?<![\d./])(\d{1,2})\s*\/\s*(\d{1,2})(?![\d./])/.exec(text);
  if (fraction && (/\bfraction/.test(text) || /^(what is|show( me)?|teach( me)?|explain)\b/.test(text))) {
    const [n, d] = [Number(fraction[1]), Number(fraction[2])];
    if (d >= 1 && d <= 12 && n <= d && onlyFiller(text.replace(fraction[0], ' '))) return { kind: 'builtin', topic: 'fraction', lesson: fractionLesson(n, d, context) };
  }
  if (/\b(fractions?|half|halves|quarters?)\b/.test(text) && TEACHING.test(text) && !/\d/.test(text) && onlyFiller(text, ['half', 'halves', 'quarter', 'quarters', 'introduction'])) {
    return { kind: 'builtin', topic: 'fractions', lesson: fractionsIntro(context) };
  }

  const named = SHAPES.filter((shape) => new RegExp(`\\b${shape}s?\\b`).test(text)) as ShapeName[];
  const compares = /\b(difference|different|compare|vs|versus)\b/.test(text);
  if (named.length === 2 && compares && onlyFiller(text.replace(new RegExp(`\\b(${SHAPES.join('|')})s?\\b`, 'g'), ' '))) {
    const order = [...named].sort((a, b) => text.indexOf(a) - text.indexOf(b));
    return { kind: 'builtin', topic: 'shapes', lesson: compareShapes(order[0], order[1], context) };
  }
  const asksShape = TEACHING.test(text) || /^what (is|are) (a |an )?/.test(text);
  if (asksShape && !compares && (named.length > 0 || /\bshapes\b/.test(text)) && !/\d/.test(text)
    && onlyFiller(text.replace(new RegExp(`\\b(${SHAPES.join('|')})s?\\b`, 'g'), ' '), ['draw', 'basic', 'different', 'types', 'kinds'])) {
    return { kind: 'builtin', topic: 'shapes', lesson: shapesLesson(named, context) };
  }

  for (const [pattern, op] of OPERATION_WORDS) {
    if (pattern.test(text) && TEACHING.test(text) && !/\d/.test(text)) {
      if (onlyFiller(text.replace(pattern, ' '), ['sums'])) return { kind: 'builtin', topic: 'operation', lesson: operationLesson(op, context) };
    }
  }

  return understandCounting(text, grade) ?? understandLetters(text, message, grade) ?? { kind: 'open' };
}
