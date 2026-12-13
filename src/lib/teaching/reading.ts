/**
 * A first reading of a half question ("why 4", "minus why", "ithu epdi vanthuchu"), made
 * without the AI: what kind of confusion it is, and which number or word on screen it
 * matches. It travels with the doubt as a guide, so it only says what it actually found.
 */
import { wordsToDigits } from '../scene/math';

/** Somewhere the child could be pointing: a name the model understands, and the words there. */
export interface Place { where: string; text: string }

const KINDS: [RegExp, string][] = [
  [/\b(puriy\w*|theriy\w*|ar?dham kaa?l\w*|artham kaa?l\w*|understand|confus\w*|doubt|not clear)\b|புரிய|தெரியல|అర్థం కాలేదు|అర్థంకాలేదు/i, 'they did not understand this part'],
  [/\b(why|y|yen|yean|aen|en ipp?adi|y?end(h)?uku)\b|ஏன்|ఎందుకు/i, 'asking WHY (the reason for it)'],
  [/\b(vanth?uchu\w*|vandh?uchu\w*|vanth?uchi|vandhadhu|vanthathu|vac?chindi|came|come from|got)\b|வந்த|వచ్చింది/i, 'asking HOW IT WAS GOT (which steps gave that)'],
  [/\b(how|y?epp?[au]di|y?ela)\b|எப்படி|ఎలా/i, 'asking HOW (the method, step by step)'],
  [/\b(what|wat|y?enna|enti|emiti|yenti|meaning|means?|ante)\b|என்ன|ఏమిటి|ఏంటి/i, 'asking WHAT it is or means'],
  [/\b(which|where|enga|ekkada|y?endha|y?edhu)\b|எங்க|எது|ఎక్కడ|ఏది/i, 'asking WHICH one or WHERE'],
  [/\b(correct|right|wrong)\s*[?.!]*$|\bis (it|this|that) (right|correct|wrong)\b|\b(sariya|thappa|thappu)\b|சரியா|தப்பா|సరైనదా/i, 'asking whether something is RIGHT'],
];

const POINTING = /\b(that|this|it|there|here|those|these|adhu|athu|adh?i|idhu|ithu|idi|ivi|avi|andha|indha)\b|(^|\s)(இது|அது|இந்த|அந்த|ఇది|అది)(?=\s|[?.!,]|$)/i;

/** Words that point at one thing. "It" and "there" are left out: statements use them too. */
const THAT_ONE = /\b(that|this|those|these|adhu|athu|idhu|ithu|idi|andha|indha)\b|(^|\s)(இது|அது|இந்த|அந்த|ఇది|అది)(?=\s|[?.!,]|$)/i;

/** Whether the words point or ask, rather than state something. */
export const asksSomething = (message: string) => THAT_ONE.test(message) || KINDS.some(([pattern]) => pattern.test(message));

const NUMBERS: Record<string, string> = {
  onnu: '1', okati: '1', rendu: '2', moonu: '3', moodu: '3', naalu: '4', naalugu: '4', nalugu: '4', anju: '5', aidu: '5', aaru: '6', ezhu: '7', ettu: '8', enimidi: '8', ombodhu: '9', tommidi: '9', pathu: '10', padi: '10',
};
/** What speech recognition writes for a number. Only believed straight after "why". */
const HEARD: Record<string, string> = { for: '4', to: '2', too: '2', won: '1', ate: '8' };

/** A child's word for a sign or a part, and what it looks like on screen. */
const TERMS: [RegExp, string, RegExp][] = [
  [/\b(minus|subtract\w*|take away|kazhi\w*|teesive\w*)\b|கழி|తీసివే/i, 'the minus (take away) step', /−|\bminus\b|subtract|take away|\d\s*-\s*\d/i],
  [/\b(plus|add|adding|addition|kootal|kalipi)\b|கூட்ட|కూడిక/i, 'the plus (adding) step', /\+|\bplus\b|\badd/i],
  [/\b(times|into|multipl\w*|perukk\w*)\b|×|பெருக்|గుణి|గుణకార/i, 'the multiplying step', /×|\btimes\b|multipl/i],
  [/\b(divide\w*|division|vagu\w*)\b|÷|வகு|భాగ/i, 'the dividing step', /÷|divid/i],
  [/\b(equals?|equal to)\b/i, 'the equals sign', /=|\bequal/i],
  [/\b(bottom|keezha|keela)\b|கீழ|కింద/i, 'the bottom number (denominator)', /\d\s*\/\s*\d|denominator|bottom/i],
  [/\b(top|mela|paina)\b|மேல|పైన/i, 'the top number (numerator)', /\d\s*\/\s*\d|numerator|top/i],
  [/\b(carry\w*|carried)\b/i, 'the carrying', /carr/i],
  [/\b(borrow\w*|kadan|appu)\b|கடன்|అప్పు/i, 'the borrowing', /borrow/i],
];

/** Words that say nothing about which thing is meant. */
const PLAIN = new Set(('a an the and or but is are was were be am it its this that these those there here one ones why how what which where when who does did do done can could will would should ' +
  'i me my we us you your he she they them of to in on at for from with by as if so too very not no yes ok please sir maam miss teacher explain tell show say again understand doubt ' +
  'came come comes get got getting become became like into out than then now just only also some any all more mean means meaning').split(' '));

/** Edits (a letter added, dropped, changed or two swapped) between two words. */
function distance(a: string, b: string): number {
  const table = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      table[i][j] = Math.min(table[i - 1][j] + 1, table[i][j - 1] + 1, table[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) table[i][j] = Math.min(table[i][j], table[i - 2][j - 2] + 1);
    }
  }
  return table[a.length][b.length];
}

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const excerpt = (text: string, at: number) => {
  const from = Math.max(0, at - 30);
  const to = Math.min(text.length, at + 40);
  return `${from ? '…' : ''}${text.slice(from, to).replace(/\s+/g, ' ').trim()}${to < text.length ? '…' : ''}`;
};

/** The two nearest places where the pattern is found: one among the words spoken, and the board before another of those. */
function found(places: Place[], pattern: RegExp): string {
  const hits: string[] = [];
  let spoken = false;
  for (const place of places) {
    const speech = place.where === 'the sentence being spoken' || place.where === 'your current step';
    if (speech && spoken) continue;
    const text = wordsToDigits(place.text);
    const match = pattern.exec(text);
    if (match) {
      spoken ||= speech;
      hits.push(`${place.where} ("${excerpt(text, match.index)}")`);
    }
    if (hits.length === 2) break;
  }
  return hits.join(' and ');
}

/**
 * Lines of notes about the question, or none when there is nothing useful to add.
 * `places` are listed nearest first; `pointed` is what "that one" most likely means.
 */
export function readDoubt(message: string, places: Place[], pointed?: string): string[] {
  const text = message.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!text) return [];
  const words = text.split(/[^\p{L}\p{M}\p{N}']+/u).filter(Boolean);
  const short = words.length <= 7;
  const lines: string[] = [];
  const kind = KINDS.find(([pattern]) => pattern.test(text))?.[1];
  if (kind && short) lines.push(`Kind: ${kind}.`);

  let matched = false;
  const note = (label: string, where: string) => { if (where) { matched = true; lines.push(`${label}: ${where}.`); } };

  // "that one" and "which one" are not the number 1.
  const counted = wordsToDigits(text.replace(/\b(that|this|which|the|a|another|no|any) one\b/g, '$1'));
  const numbers = new Set(counted.match(/\d+(?:\.\d+)?/g) ?? []);
  for (const word of words) if (NUMBERS[word]) numbers.add(NUMBERS[word]);
  for (const number of [...numbers].slice(0, 3)) note(`Their "${number}" is in`, found(places, new RegExp(`(?<![\\d.])${escape(number)}(?![\\d]|\\.\\d)`)));
  const misheard = /\bwhy (for|to|too|won|ate)\b\s*[?.!]*$/.exec(text)?.[1];
  if (misheard) note(`"${misheard}" is probably the number ${HEARD[misheard]} misheard, which is in`, found(places, new RegExp(`(?<![\\d.])${HEARD[misheard]}(?![\\d]|\\.\\d)`)));

  for (const [said, label, onScreen] of TERMS) if (said.test(text)) note(`They mean ${label}, seen in`, found(places, onScreen));

  const vocabulary = new Set(places.flatMap((p) => p.text.toLowerCase().match(/[a-z]{5,}/g) ?? []));
  const own = words.filter((w) => w.length >= 3 && !PLAIN.has(w) && !/^\d+$/.test(w) && !NUMBERS[w] && !KINDS.some(([pattern]) => pattern.test(w)) && !TERMS.some(([said]) => said.test(w)));
  for (const word of own.slice(0, 4)) {
    const exact = found(places, new RegExp(`(?<![\\p{L}])${escape(word)}(?![\\p{L}\\p{M}])`, 'iu'));
    if (exact) { note(`Their word "${word}" is in`, exact); continue; }
    if (!/^[a-z]{5,}$/.test(word)) continue;
    const near = [...vocabulary].find((candidate) => distance(word, candidate) <= (word.length >= 8 ? 2 : 1));
    if (near) note(`Their "${word}" is probably "${near}" (misheard or misspelt), which is in`, found(places, new RegExp(`\\b${near}\\b`, 'i')));
  }

  if (short && pointed) {
    if (POINTING.test(text)) lines.push(`"that / this / it" most likely means ${pointed}.`);
    else if (!matched) lines.push(`None of their words or numbers is on screen. If they name nothing new, they mean ${pointed}.`);
  }
  return lines.map((line) => line.slice(0, 260)).slice(0, 5);
}
