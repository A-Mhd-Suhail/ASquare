/**
 * Maths papers made on this device, with every answer calculated here, so they
 * need no AI and no permission. Sentences are in the learner's language; topic
 * names are the syllabus's English ones.
 */
import { CURRICULUM, type Topic } from '../curriculum';
import { isUpperSchool, type GradeId } from '../grades';
import type { LanguageId } from '../languages';
import type { Paper, Question } from './types';

type Lang = 'en' | 'ta' | 'te';
type Words = Record<Lang, string>;

const TITLE: Words = { en: 'Mathematics test', ta: 'கணிதத் தேர்வு', te: 'గణిత పరీక్ష' };
const AFTER = (n: number): Words => ({ en: `Which number comes after ${n}?`, ta: `${n} க்கு அடுத்து வரும் எண் எது?`, te: `${n} తర్వాత వచ్చే సంఖ్య ఏది?` });
const BIGGER: Words = { en: 'Which number is the biggest?', ta: 'எது மிகப் பெரிய எண்?', te: 'ఏది అతి పెద్ద సంఖ్య?' };
const TENS = (n: number): Words => ({ en: `How many full tens are in ${n}?`, ta: `${n} இல் எத்தனை முழுப் பத்துகள் உள்ளன?`, te: `${n} లో ఎన్ని పూర్తి పదులు ఉన్నాయి?` });
const HALF = (n: number): Words => ({ en: `What is half of ${n}?`, ta: `${n} இல் பாதி எவ்வளவு?`, te: `${n} లో సగం ఎంత?` });
const SAME_AS = (f: string): Words => ({ en: `Which fraction is equal to ${f}?`, ta: `${f} க்குச் சமமான பின்னம் எது?`, te: `${f} కి సమానమైన భిన్నం ఏది?` });
const REMAINDER = (a: number, b: number): Words => ({ en: `${a} ÷ ${b}: what is the remainder?`, ta: `${a} ÷ ${b}: மீதி எவ்வளவு?`, te: `${a} ÷ ${b}: శేషం ఎంత?` });
const PERIMETER = (a: number, b: number): Words => ({ en: `A rectangle is ${a} cm long and ${b} cm wide. What is its perimeter in cm?`, ta: `ஒரு செவ்வகத்தின் நீளம் ${a} செ.மீ, அகலம் ${b} செ.மீ. அதன் சுற்றளவு எத்தனை செ.மீ?`, te: `ఒక దీర్ఘచతురస్రం పొడవు ${a} సెం.మీ, వెడల్పు ${b} సెం.మీ. దాని చుట్టుకొలత ఎన్ని సెం.మీ?` });
const AREA = (a: number, b: number): Words => ({ en: `A rectangle is ${a} cm long and ${b} cm wide. What is its area in square cm?`, ta: `ஒரு செவ்வகத்தின் நீளம் ${a} செ.மீ, அகலம் ${b} செ.மீ. அதன் பரப்பளவு எத்தனை சதுர செ.மீ?`, te: `ఒక దీర్ఘచతురస్రం పొడవు ${a} సెం.మీ, వెడల్పు ${b} సెం.మీ. దాని వైశాల్యం ఎన్ని చదరపు సెం.మీ?` });
const SIDES: [number, Words][] = [
  [3, { en: 'How many sides does a triangle have?', ta: 'ஒரு முக்கோணத்திற்கு எத்தனை பக்கங்கள் உள்ளன?', te: 'త్రిభుజానికి ఎన్ని భుజాలు ఉంటాయి?' }],
  [4, { en: 'How many sides does a square have?', ta: 'ஒரு சதுரத்திற்கு எத்தனை பக்கங்கள் உள்ளன?', te: 'చతురస్రానికి ఎన్ని భుజాలు ఉంటాయి?' }],
];
const FACTOR = (n: number): Words => ({ en: `Which of these is a factor of ${n}?`, ta: `இவற்றில் ${n} இன் காரணி எது?`, te: `వీటిలో ${n} యొక్క కారణాంకం ఏది?` });

type Random = () => number;
type Made = Pick<Question, 'prompt' | 'explanation'> & ({ type: 'written'; answer: string } | { type: 'choice'; choices: string[]; answerIndex: number });

const between = (r: Random, low: number, high: number) => low + Math.floor(r() * (high - low + 1));
const pick = <T,>(r: Random, list: T[]) => list[between(r, 0, list.length - 1)];

function shuffle<T>(r: Random, list: T[]) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) { const j = between(r, 0, i); [copy[i], copy[j]] = [copy[j], copy[i]]; }
  return copy;
}

const written = (prompt: string, answer: string | number, explanation: string): Made => ({ type: 'written', prompt, answer: String(answer), explanation });
function choice(r: Random, prompt: string, right: string | number, wrong: (string | number)[], explanation: string): Made {
  const choices = shuffle(r, [String(right), ...wrong.map(String)]);
  return { type: 'choice', prompt, choices, answerIndex: choices.indexOf(String(right)), explanation };
}
/** A sum, asked either as a blank to fill or as a choice. */
function sum(r: Random, expression: string, value: number): Made {
  const explanation = `${expression} = ${value}`;
  if (r() < 0.5) return written(`${expression} = ?`, value, explanation);
  const near = shuffle(r, [value + 1, value + 2, value + 10, Math.max(0, value - 1) === value ? value + 3 : Math.max(0, value - 1)]);
  return choice(r, `${expression} = ?`, value, [...new Set(near.filter((n) => n !== value))].slice(0, 3), explanation);
}

/** How large the numbers are in each class, following the syllabus goals. */
const ADD_LIMIT: Partial<Record<GradeId, number>> = { c1: 20, c2: 99, c3: 999, c4: 9999, c5: 99999 };

function maker(topic: Topic, grade: GradeId): ((r: Random, lang: Lang) => Made) | null {
  const title = topic.title.toLowerCase();
  const limit = ADD_LIMIT[grade] ?? 20;
  if (title.startsWith('addition')) return (r) => { const a = between(r, 1, grade === 'c1' ? 10 : Math.floor(limit / 2)); const b = between(r, 1, grade === 'c1' ? 10 : Math.floor(limit / 2)); return sum(r, `${a} + ${b}`, a + b); };
  if (title.startsWith('subtraction')) return (r) => { const a = between(r, 2, limit); const b = between(r, 1, a - 1); return sum(r, `${a} - ${b}`, a - b); };
  if (title.startsWith('table of ')) { const n = Number(title.slice(9)); return (r) => { const b = between(r, 2, 10); return sum(r, `${n} × ${b}`, n * b); }; }
  if (title === 'multiplication') return (r) => { const a = between(r, 2, grade === 'c4' ? 49 : 9); const b = between(r, 2, grade === 'c2' ? 5 : 9); return sum(r, `${a} × ${b}`, a * b); };
  if (title === 'division') return grade === 'c3'
    ? (r) => { const b = between(r, 2, 9); const q = between(r, 2, 9); return sum(r, `${b * q} ÷ ${b}`, q); }
    : (r, lang) => { const b = between(r, 3, 9); const q = between(r, 3, 12); const rest = between(r, 1, b - 1); return written(REMAINDER(b * q + rest, b)[lang], rest, `${b} × ${q} = ${b * q}, ${b * q} + ${rest} = ${b * q + rest}`); };
  if (title.startsWith('numbers 1 to') || title.startsWith('counting')) return (r, lang) => { const n = between(r, 1, 19); return written(AFTER(n)[lang], n + 1, `${n} + 1 = ${n + 1}`); };
  if (title === 'place value') return (r, lang) => { const n = between(r, 11, 99); return written(TENS(n)[lang], Math.floor(n / 10), `${n} = ${Math.floor(n / 10) * 10} + ${n % 10}`); };
  if (title.startsWith('numbers to') || title === 'large numbers') return (r, lang) => {
    const high = grade === 'c3' ? 999 : grade === 'c4' ? 9999 : 999999;
    const set = new Set<number>(); while (set.size < 4) set.add(between(r, Math.floor(high / 10), high));
    const list = [...set]; const best = Math.max(...list);
    return choice(r, BIGGER[lang], best, list.filter((n) => n !== best), list.sort((a, b) => b - a).join(' > '));
  };
  if (title === 'fractions' && grade === 'c3') return (r, lang) => { const half = between(r, 2, 12); return written(HALF(half * 2)[lang], half, `${half} + ${half} = ${half * 2}`); };
  if (title === 'fractions' && grade === 'c4') return (r, lang) => {
    const [base, bottom] = pick(r, [[1, 2], [1, 3], [1, 4], [2, 3], [3, 4]]); const k = between(r, 2, 4);
    return choice(r, SAME_AS(`${base}/${bottom}`)[lang], `${base * k}/${bottom * k}`, [`${base * k + 1}/${bottom * k}`, `${base}/${bottom * k}`, `${base * k}/${bottom * k + 2}`], `${base}/${bottom} = ${base * k}/${bottom * k}`);
  };
  if (title === 'fractions') return (r) => { const d = pick(r, [2, 3, 4]); const a = between(r, 1, d - 1); const b = between(r, 1, d * 2 - 1); const top = a * 2 + b; return written(`${a}/${d} + ${b}/${d * 2} = ?`, `${top}/${d * 2}`, `${a}/${d} = ${a * 2}/${d * 2}, ${a * 2}/${d * 2} + ${b}/${d * 2} = ${top}/${d * 2}`); };
  if (title.startsWith('decimals')) return (r) => { const a = between(r, 11, 89); const b = between(r, 11, 89); const text = (n: number) => (n / 10).toFixed(1); return written(`${text(a)} + ${text(b)} = ?`, text(a + b), `${text(a)} + ${text(b)} = ${text(a + b)}`); };
  if (title === 'percent idea') return (r) => { const p = pick(r, [10, 20, 25, 50, 75]); const n = pick(r, [20, 40, 60, 80, 200]); return written(`${p}% × ${n} = ?`, (p * n) / 100, `${p}/100 × ${n} = ${(p * n) / 100}`); };
  if (title === 'factors and multiples') return (r, lang) => {
    const n = pick(r, [12, 18, 20, 24, 30]); const factors = [2, 3, 4, 5, 6].filter((f) => n % f === 0); const others = [5, 7, 8, 9, 11, 13].filter((f) => n % f !== 0);
    const right = pick(r, factors);
    return choice(r, FACTOR(n)[lang], right, shuffle(r, others).slice(0, 3), `${right} × ${n / right} = ${n}`);
  };
  if (title === 'perimeter') return (r, lang) => { const a = between(r, 3, 20); const b = between(r, 2, a); return written(PERIMETER(a, b)[lang], 2 * (a + b), `2 × (${a} + ${b}) = ${2 * (a + b)}`); };
  if (title === 'area and perimeter') return (r, lang) => { const a = between(r, 3, 15); const b = between(r, 2, a); return written(AREA(a, b)[lang], a * b, `${a} × ${b} = ${a * b}`); };
  if (title === 'shapes') return (r, lang) => { const [sides, words] = pick(r, SIDES); return choice(r, words[lang], sides, [sides + 1, sides + 2, sides - 1], `${sides}`); };
  if (title.includes('money') || title.startsWith('rupees')) return (r) => { const a = pick(r, [1, 2, 5, 10, 20]); const b = pick(r, [1, 2, 5, 10, 50]); return written(`₹${a} + ₹${b} = ?`, a + b, `₹${a} + ₹${b} = ₹${a + b}`); };
  return null;
}

const mathsTopics = (grade: GradeId) => CURRICULUM[grade].subjects.filter((s) => s.id === 'maths').flatMap((s) => s.chapters.flatMap((c) => c.topics));

export function builtinMathsPaper(grade: GradeId, language: LanguageId, options: { count?: number; random?: Random; topicIds?: string[]; id?: string } = {}): Paper {
  const random = options.random ?? Math.random;
  const lang: Lang = language === 'ta' || language === 'te' ? language : 'en';
  // These are primary sums. Class 6 and above get no paper from here: theirs is written by the AI teacher.
  const usable = (isUpperSchool(grade) ? [] : mathsTopics(grade)).filter((t) => !options.topicIds || options.topicIds.includes(t.id)).flatMap((topic) => {
    const make = maker(topic, grade);
    return make ? [{ topic, make }] : [];
  });
  const count = options.count ?? 6;
  const order = shuffle(random, usable);
  const questions: Question[] = [];
  const asked = new Set<string>();
  for (let i = 0; questions.length < count && order.length && i < count * 10; i++) {
    const { topic, make } = order[i % order.length];
    const made = make(random, lang);
    const key = `${made.prompt}|${made.type === 'choice' ? [...made.choices].sort().join() : ''}`;
    if (asked.has(key)) continue;
    asked.add(key);
    questions.push({ id: `q${questions.length + 1}`, topic: topic.title, topicId: topic.id, ...made });
  }
  return { id: options.id ?? crypto.randomUUID(), title: TITLE[lang], subject: 'maths', grade, language: lang, source: 'builtin', questions };
}

/** A sum to solve on paper for Class 6 and above, where the order of operations matters. Checked exactly on this device. */
export function practiceSum(random: Random = Math.random): string {
  const a = between(random, 12, 90); const b = between(random, 3, 12); const c = between(random, 3, 12); const d = between(random, 2, 11);
  return `${a} + ${b} × ${c} - ${d}`;
}
