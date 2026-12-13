/**
 * The words the teacher uses about a mistake, built from the real numbers in it.
 * English is the reference. Tamil and Telugu follow the same shapes and still need a
 * native speaker's review, as the other Tamil and Telugu lines in the app do.
 */
import type { LanguageId } from '../languages';
import type { MistakeCategory, TeachingAction } from './schema';

export type Lang = 'en' | 'ta' | 'te';
export const langOf = (l?: LanguageId | string): Lang => (l === 'ta' || l === 'te' ? l : 'en');

export interface Ctx { sum: string; wrote: string; right: string; line: number; a?: number; b?: number; op?: string; usedOp?: string; expectedNumbers?: string }

const OPS: Record<string, string> = { '+': '+', '-': '−', '×': '×', '÷': '÷' };
export const opName = (lang: Lang, op: string) => ({
  en: { '+': 'add', '-': 'subtract', '×': 'multiply', '÷': 'divide' },
  ta: { '+': 'கூட்டு', '-': 'கழி', '×': 'பெருக்கு', '÷': 'வகு' },
  te: { '+': 'కూడండి', '-': 'తీసివేయండి', '×': 'గుణించండి', '÷': 'భాగించండి' },
}[lang] as Record<string, string>)[op] ?? op;
export const sign = (op: string) => OPS[op] ?? op;

const EXPLAIN: Record<Lang, Record<MistakeCategory, (c: Ctx) => string>> = {
  en: {
    calculation: (c) => `${c.sum} comes to ${c.right}, but you wrote ${c.wrote}.`,
    carry_borrow: (c) => `${c.sum} comes to ${c.right}, but you wrote ${c.wrote}. It is a different amount by a whole ten or more, so look at the carrying or borrowing.`,
    operation_sign: (c) => `You wrote ${c.wrote}, which is what you get when you ${opName('en', c.usedOp ?? '+')}. The sign in ${c.sum} is ${sign(c.op ?? '+')}.`,
    copying: (c) => `The question has ${c.expectedNumbers}, but this line has different numbers.`,
    place_value: (c) => `${c.sum} comes to ${c.right}. Your ${c.wrote} has a different number of digits, so a digit is in the wrong place.`,
    final_answer: (c) => `Your steps add up, but the last number is ${c.wrote}. The answer to ${c.sum} is ${c.right}.`,
    comparison: (c) => `Line ${c.line} is not true. Check that step again.`,
    rubric: (c) => `This answer does not match the answer key. ${c.wrote}`,
  },
  ta: {
    calculation: (c) => `${c.sum} = ${c.right}. நீங்கள் எழுதியது ${c.wrote}.`,
    carry_borrow: (c) => `${c.sum} = ${c.right}. நீங்கள் எழுதியது ${c.wrote}. ஒரு பத்து வித்தியாசம் உள்ளது. கைமாற்றம் அல்லது கடன் வாங்குவதைப் பாருங்கள்.`,
    operation_sign: (c) => `நீங்கள் எழுதிய ${c.wrote} வேறு குறியால் வரும் விடை. ${c.sum} இல் உள்ள குறி ${sign(c.op ?? '+')}.`,
    copying: (c) => `கேள்வியில் ${c.expectedNumbers} உள்ளன. இந்த வரியில் வேறு எண்கள் உள்ளன.`,
    place_value: (c) => `${c.sum} = ${c.right}. உங்கள் ${c.wrote} இல் இலக்கங்களின் எண்ணிக்கை வேறு. ஓர் இலக்கம் தவறான இடத்தில் உள்ளது.`,
    final_answer: (c) => `உங்கள் படிகள் சரி, ஆனால் கடைசி எண் ${c.wrote}. ${c.sum} இன் விடை ${c.right}.`,
    comparison: (c) => `வரி ${c.line} சரியல்ல. அந்தப் படியை மீண்டும் பாருங்கள்.`,
    rubric: (c) => `இந்த விடை விடைக் குறிப்புடன் பொருந்தவில்லை. ${c.wrote}`,
  },
  te: {
    calculation: (c) => `${c.sum} = ${c.right}. మీరు రాసింది ${c.wrote}.`,
    carry_borrow: (c) => `${c.sum} = ${c.right}. మీరు రాసింది ${c.wrote}. ఒక పది తేడా ఉంది. చేతి సంఖ్య లేదా అప్పు తీసుకోవడం చూడండి.`,
    operation_sign: (c) => `మీరు రాసిన ${c.wrote} వేరే గుర్తుతో వచ్చే సమాధానం. ${c.sum} లో గుర్తు ${sign(c.op ?? '+')}.`,
    copying: (c) => `ప్రశ్నలో ${c.expectedNumbers} ఉన్నాయి. ఈ వరుసలో వేరే సంఖ్యలు ఉన్నాయి.`,
    place_value: (c) => `${c.sum} = ${c.right}. మీ ${c.wrote} లో అంకెల సంఖ్య వేరు. ఒక అంకె తప్పు స్థానంలో ఉంది.`,
    final_answer: (c) => `మీ దశలు సరైనవే, కానీ చివరి సంఖ్య ${c.wrote}. ${c.sum} సమాధానం ${c.right}.`,
    comparison: (c) => `${c.line}వ వరుస సరికాదు. ఆ దశను మళ్ళీ చూడండి.`,
    rubric: (c) => `ఈ సమాధానం సమాధాన కీతో సరిపోలలేదు. ${c.wrote}`,
  },
};
export const explain = (lang: Lang, category: MistakeCategory, c: Ctx) => EXPLAIN[lang][category](c);

const CONCEPT: Record<Lang, Record<MistakeCategory, string>> = {
  en: {
    calculation: 'Working out a sum one small step at a time', carry_borrow: 'Carrying and borrowing between places', operation_sign: 'Reading the sign before you calculate',
    copying: 'Copying the question exactly', place_value: 'Place value: ones, tens and hundreds', final_answer: 'Checking the final answer against the question',
    comparison: 'Checking that both sides are equal', rubric: 'Matching an answer to what the question asks',
  },
  ta: {
    calculation: 'ஒரு கணக்கைச் சிறு படிகளாகச் செய்தல்', carry_borrow: 'இடங்களுக்கு இடையே கைமாற்றம் மற்றும் கடன் வாங்குதல்', operation_sign: 'கணக்கிடும் முன் குறியைப் படித்தல்',
    copying: 'கேள்வியை அப்படியே எழுதுதல்', place_value: 'இட மதிப்பு: ஒன்றுகள், பத்துகள், நூறுகள்', final_answer: 'இறுதி விடையைக் கேள்வியுடன் சரிபார்த்தல்',
    comparison: 'இரு பக்கமும் சமமா எனப் பார்த்தல்', rubric: 'கேள்வி கேட்பதற்கு ஏற்ற விடை எழுதுதல்',
  },
  te: {
    calculation: 'లెక్కను చిన్న దశలుగా చేయడం', carry_borrow: 'స్థానాల మధ్య చేతి సంఖ్య మరియు అప్పు తీసుకోవడం', operation_sign: 'లెక్క చేసే ముందు గుర్తు చదవడం',
    copying: 'ప్రశ్నను అలాగే రాయడం', place_value: 'స్థాన విలువ: ఒకట్లు, పదులు, వందలు', final_answer: 'చివరి సమాధానాన్ని ప్రశ్నతో సరిచూడటం',
    comparison: 'రెండు వైపులా సమానమో చూడటం', rubric: 'ప్రశ్న అడిగినదానికి తగిన సమాధానం రాయడం',
  },
};
export const concept = (lang: Lang, category: MistakeCategory) => CONCEPT[lang][category];

export const ACTION: Record<MistakeCategory, TeachingAction> = {
  calculation: 'recheck_step', carry_borrow: 'teach_carry', operation_sign: 'point_out_sign', copying: 'recopy', place_value: 'teach_place_value',
  final_answer: 'check_final_answer', comparison: 'recheck_step', rubric: 'review_with_teacher',
};

const COLUMN: Record<Lang, { ones: string; tens: string; hundreds: string; thousands: string; write: string; carry: string; borrow: string; answer: string }> = {
  en: { ones: 'Ones', tens: 'Tens', hundreds: 'Hundreds', thousands: 'Thousands', write: 'write', carry: 'carry', borrow: 'borrow 1 ten, so', answer: 'So the answer is' },
  ta: { ones: 'ஒன்றுகள்', tens: 'பத்துகள்', hundreds: 'நூறுகள்', thousands: 'ஆயிரங்கள்', write: 'எழுது', carry: 'கைமாற்று', borrow: '1 பத்தைக் கடன் வாங்கி,', answer: 'எனவே விடை' },
  te: { ones: 'ఒకట్లు', tens: 'పదులు', hundreds: 'వందలు', thousands: 'వేలు', write: 'రాయండి', carry: 'చేతికి', borrow: '1 పది అప్పు తీసుకొని,', answer: 'కాబట్టి సమాధానం' },
};

/** The column method for adding or subtracting two whole numbers, with their real digits. Null if it is not that kind of sum. */
export function columnMethod(lang: Lang, a: number, op: string, b: number): string | null {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a > 99_999 || b > 99_999) return null;
  if (op === '-' && b > a) return null;
  if (op !== '+' && op !== '-') return null;
  const w = COLUMN[lang];
  const names = [w.ones, w.tens, w.hundreds, w.thousands];
  const da = String(a).split('').reverse().map(Number);
  const db = String(b).split('').reverse().map(Number);
  const places = Math.max(da.length, db.length);
  const parts: string[] = [];
  let carry = 0;
  for (let i = 0; i < places; i++) {
    const x = da[i] ?? 0;
    const y = db[i] ?? 0;
    const name = names[i] ?? `×10^${i}`;
    if (op === '+') {
      const total = x + y + carry;
      const expr = carry ? `${x} + ${y} + ${carry}` : `${x} + ${y}`;
      parts.push(total >= 10 && i < places - 1 ? `${name}: ${expr} = ${total}, ${w.write} ${total % 10}, ${w.carry} 1.` : `${name}: ${expr} = ${total}${total >= 10 ? `, ${w.write} ${total}` : ''}.`);
      carry = total >= 10 ? 1 : 0;
    } else {
      const xs = x - carry;
      if (xs < y) { parts.push(`${name}: ${w.borrow} ${xs + 10} − ${y} = ${xs + 10 - y}.`); carry = 1; }
      else { parts.push(`${name}: ${xs} − ${y} = ${xs - y}.`); carry = 0; }
    }
  }
  return `${parts.join(' ')} ${w.answer} ${op === '+' ? a + b : a - b}.`;
}

export function methodText(lang: Lang, category: MistakeCategory, c: Ctx): string {
  const col = c.a !== undefined && c.b !== undefined && c.op ? columnMethod(lang, c.a, c.op, c.b) : null;
  if (col && (category === 'calculation' || category === 'carry_borrow' || category === 'place_value')) return col;
  const lines: Record<Lang, string> = {
    en: category === 'operation_sign' ? `Look at the sign first: ${c.sum}. Then ${opName('en', c.op ?? '+')}. That gives ${c.right}.`
      : category === 'copying' ? `Write the question again exactly: ${c.expectedNumbers}. Then work from there.`
      : `Work it out again slowly: ${c.sum} = ${c.right}.`,
    ta: category === 'operation_sign' ? `முதலில் குறியைப் பாருங்கள்: ${c.sum}. பிறகு ${opName('ta', c.op ?? '+')}. விடை ${c.right}.`
      : category === 'copying' ? `கேள்வியை அப்படியே மீண்டும் எழுதுங்கள்: ${c.expectedNumbers}. பிறகு தொடருங்கள்.`
      : `மெதுவாக மீண்டும் செய்யுங்கள்: ${c.sum} = ${c.right}.`,
    te: category === 'operation_sign' ? `ముందు గుర్తు చూడండి: ${c.sum}. తర్వాత ${opName('te', c.op ?? '+')}. సమాధానం ${c.right}.`
      : category === 'copying' ? `ప్రశ్నను అలాగే మళ్ళీ రాయండి: ${c.expectedNumbers}. తర్వాత కొనసాగించండి.`
      : `నెమ్మదిగా మళ్ళీ చేయండి: ${c.sum} = ${c.right}.`,
  };
  return lines[lang];
}

/** The teacher's lines while helping. */
export const SAY: Record<Lang, {
  notice(line: number): string; ask(prompt: string): string; right: string; notYet: string; letRetry: string; resolved: string; keepGoing: string;
  wait: string; typeHere: string; speak: string; lost: string; mistakeHere: string; instead(wrote: string, right: string): string; shouldBe: string;
}> = {
  en: {
    notice: (n) => `You made a mistake here, on line ${n}.`, ask: (p) => p, right: 'Yes, that is right!', notYet: 'Not quite. Try once more.',
    letRetry: 'Now fix it on your paper. I will watch.', resolved: 'Now it is right. Well done!', keepGoing: 'Keep going with the next step.',
    wait: 'Take your time. I will wait.', typeHere: 'Type your answer', speak: 'Say your answer', lost: 'I lost your paper. Show it to me again.', mistakeHere: 'You made a mistake here', instead: (w, r) => `It is not “${w}”. It should be “${r}”.`, shouldBe: 'It should be',
  },
  ta: {
    notice: (n) => `வரி ${n} இல் தவறு செய்துள்ளீர்கள்.`, ask: (p) => p, right: 'ஆம், சரி!', notYet: 'இன்னும் இல்லை. மீண்டும் முயலுங்கள்.',
    letRetry: 'இப்போது உங்கள் தாளில் திருத்துங்கள். நான் பார்க்கிறேன்.', resolved: 'இப்போது சரி. நன்று!', keepGoing: 'அடுத்த படியைத் தொடருங்கள்.',
    wait: 'நிதானமாக செய்யுங்கள். நான் காத்திருக்கிறேன்.', typeHere: 'உங்கள் விடையை எழுதுங்கள்', speak: 'உங்கள் விடையைச் சொல்லுங்கள்', lost: 'தாள் தெரியவில்லை. மீண்டும் காட்டுங்கள்.', mistakeHere: 'இங்கே தவறு செய்துள்ளீர்கள்', instead: (w, r) => `“${w}” இப்படி வராது. “${r}” இப்படி வரணும்.`, shouldBe: 'இப்படி வரணும்',
  },
  te: {
    notice: (n) => `${n}వ వరుసలో తప్పు చేశారు.`, ask: (p) => p, right: 'అవును, సరైనది!', notYet: 'ఇంకా కాదు. మళ్ళీ ప్రయత్నించండి.',
    letRetry: 'ఇప్పుడు మీ కాగితంపై సరిచేయండి. నేను చూస్తాను.', resolved: 'ఇప్పుడు సరైనది. బాగుంది!', keepGoing: 'తర్వాతి దశను కొనసాగించండి.',
    wait: 'తొందర లేదు. నేను ఆగుతాను.', typeHere: 'మీ సమాధానం రాయండి', speak: 'మీ సమాధానం చెప్పండి', lost: 'కాగితం కనిపించలేదు. మళ్ళీ చూపించండి.', mistakeHere: 'ఇక్కడ తప్పు చేశారు', instead: (w, r) => `“${w}” కాదు. “${r}” అని రావాలి.`, shouldBe: 'ఇలా ఉండాలి',
  },
};

export function askPrompt(lang: Lang, kind: 'part' | 'again' | 'sign' | 'numbers', c: { x?: string; y?: string; sum?: string; op?: string }): string {
  const T = {
    en: { part: `What is ${c.x} ${sign(c.op ?? '+')} ${c.y}?`, again: `Try ${c.sum} again. What do you get?`, sign: `Look at the sign. What is ${c.sum}?`, numbers: 'Look at the question again. What numbers does it have?' },
    ta: { part: `${c.x} ${sign(c.op ?? '+')} ${c.y} என்ன?`, again: `${c.sum} ஐ மீண்டும் செய்யுங்கள். விடை என்ன?`, sign: `குறியைப் பாருங்கள். ${c.sum} என்ன?`, numbers: 'கேள்வியை மீண்டும் பாருங்கள். அதில் என்ன எண்கள் உள்ளன?' },
    te: { part: `${c.x} ${sign(c.op ?? '+')} ${c.y} ఎంత?`, again: `${c.sum} మళ్ళీ చేయండి. ఎంత వస్తుంది?`, sign: `గుర్తు చూడండి. ${c.sum} ఎంత?`, numbers: 'ప్రశ్నను మళ్ళీ చూడండి. అందులో ఏ సంఖ్యలు ఉన్నాయి?' },
  };
  return T[lang][kind];
}
