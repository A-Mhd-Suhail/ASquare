import { ICON_NAMES, iconNoun, type IconName } from './icons';
import type { StepInput } from './schema';

/**
 * The facts a child states about a group of things, as deterministic code reads them. They are the one source of
 * truth for what the board shows and what the teacher says: nothing here is guessed. A colour nobody gave stays
 * unknown, and a count nobody gave is never made up.
 */
export const PAINTS = ['red', 'green', 'yellow', 'orange', 'brown', 'blue', 'pink', 'purple', 'white', 'black'] as const;
export type Paint = (typeof PAINTS)[number];
/** What one thing looks like: a stated colour, or `unknown` when nobody said. */
export type Look = Paint | 'unknown';

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
};
const NUM = `\\d{1,2}|${Object.keys(NUMBER_WORDS).join('|')}`;
const COLOUR = PAINTS.join('|');
const NOUNS = new Map<string, IconName>();
for (const name of ICON_NAMES) {
  if (['check', 'cross', 'question', 'dot', 'redDot', 'top', 'block'].includes(name)) continue;
  NOUNS.set(iconNoun(name, 1), name);
  NOUNS.set(iconNoun(name, 2), name);
}
const NOUN = [...NOUNS.keys()].sort((a, b) => b.length - a.length).join('|');
const num = (word: string) => (/^\d+$/.test(word) ? Number(word) : NUMBER_WORDS[word]!);

export interface FactStep {
  /** Every thing there is now, in order, with what is known about its colour. */
  items: Look[];
  /** What happened to get here, in the child's terms. */
  did?: { op: 'add' | 'remove'; count: number; colour?: Paint };
}
export type Facts =
  | { ok: true; object: IconName; steps: FactStep[] }
  | { ok: false; reason: 'contradiction' | 'missing' | 'not_enough'; question: string };

const ADD = new RegExp(`\\b(?:add|put|bring|buy|get|get me|give me)\\s+(${NUM})\\s+(?:more\\s+|other\\s+|new\\s+)?(?:(${COLOUR})\\s+)?(${NOUN})\\b`, 'i');
const REMOVE = new RegExp(`\\b(?:remove|take away|take|eat|eats|ate|lose|lost|give away|delete)\\s+(${NUM})\\s+(?:(${COLOUR})\\s+)?(${NOUN})\\b`, 'i');
const WITH_NOUN = new RegExp(`\\b(${NUM})\\s+(?:(${COLOUR})\\s+)?(${NOUN})\\b`, 'gi');
const COLOUR_ONLY = new RegExp(`\\b(${NUM})\\s+(?:(?:of them|of these|of those)\\s+)?(?:are\\s+|were\\s+|is\\s+|was\\s+)?(${COLOUR})\\b(?!\\s+(?:${NOUN})\\b)`, 'gi');

/**
 * Reads the numbers, the kind of thing and the colours a child has stated, in order, over several messages.
 * Returns null when the last message states nothing of the kind, so ordinary questions are left alone.
 */
export function readFacts(messages: string[]): Facts | null {
  // A question, a sum or two kinds of things is the teacher's to answer, not a statement to draw: drawing only part of it would mislead.
  const lastMessage = messages.at(-1) ?? '';
  if (/\?|\bhow (many|much)\b|\bwhat\b|\bwhich\b|\bwhy\b|\bleft\b|\bremain|\btotal\b|\baltogether\b|\bin all\b|\bplus\b|\bminus\b|\bsolve\b|\bfind\b|[+×÷=]|\d\s*-\s*\d/i.test(lastMessage)) return null;
  const kinds = new Set([...lastMessage.matchAll(new RegExp(`\\b(?:${NUM})\\s+(?:(?:${COLOUR})\\s+)?(${NOUN})\\b`, 'gi'))].map((m) => NOUNS.get(m[1]!.toLowerCase())));
  if (kinds.size > 1) return null;
  let object: IconName | null = null;
  let total: number | null = null;
  const stated = new Map<Paint, number>();
  let items: Look[] | null = null;
  const steps: FactStep[] = [];
  let touchedLast = false;
  let problem: Extract<Facts, { ok: false }> | null = null;

  const fail = (reason: 'contradiction' | 'missing' | 'not_enough', question: string) => { problem ??= { ok: false, reason, question }; };
  const settle = () => {
    if (items || (total === null && !stated.size)) return;
    const sum = [...stated.values()].reduce((a, b) => a + b, 0);
    const all = total ?? sum;
    if (sum > all) return fail('contradiction', `You said ${all} in all, but the colours add up to ${sum}. How many are there in all, and how many of each colour?`);
    items = [...[...stated].flatMap(([colour, n]) => Array<Look>(n).fill(colour)), ...Array<Look>(all - sum).fill('unknown')];
    steps.push({ items: [...items] });
  };

  messages.forEach((message, index) => {
    const last = index === messages.length - 1;
    for (const sentence of message.toLowerCase().split(/[.;!?\n]+/)) {
      const add = ADD.exec(sentence);
      const remove = add ? null : REMOVE.exec(sentence);
      if (add || remove) {
        const found = (add ?? remove)!;
        const kind = NOUNS.get(found[3]!)!;
        object ??= kind;
        if (last) touchedLast = true;
        settle();
        if (!items || (object && kind !== object)) { fail('missing', `How many ${iconNoun(kind, 2)} are there now, and what colour is each?`); continue; }
        const count = num(found[1]!);
        const colour = found[2] as Paint | undefined;
        if (add) {
          items = [...items, ...Array<Look>(count).fill(colour ?? 'unknown')];
        } else {
          const from = colour ?? (items.every((i) => i === items![0]) ? items[0]! : null);
          if (from === null) { fail('missing', `Which ${iconNoun(kind, 2)} should go: the ${items.filter((i) => i !== 'unknown').length ? 'ones of a colour you named, or the ones whose colour we do not know' : 'ones'}?`); continue; }
          const have = items.filter((i) => i === from).length;
          if (have < count) { fail('not_enough', `There ${have === 1 ? 'is' : 'are'} only ${have} ${from === 'unknown' ? '' : `${from} `}${iconNoun(kind, have)}, so ${count} cannot be taken away. What should we do?`); continue; }
          let left = count;
          items = items.filter((i) => (i === from && left > 0 ? (left--, false) : true));
        }
        steps.push({ items: [...items], did: { op: add ? 'add' : 'remove', count, colour } });
        continue;
      }
      // A statement: a total, some coloured things, or both.
      const covered: [number, number][] = [];
      for (const m of sentence.matchAll(WITH_NOUN)) {
        const kind = NOUNS.get(m[3]!)!;
        if (object && kind !== object) continue;
        if (items) { fail('contradiction', `We are already counting ${iconNoun(object!, 2)}. Do you want to change how many there are?`); continue; }
        object = kind;
        if (last) touchedLast = true;
        covered.push([m.index!, m.index! + m[0].length]);
        const count = num(m[1]!);
        const colour = m[2] as Paint | undefined;
        if (colour) {
          if (stated.has(colour) && stated.get(colour) !== count) fail('contradiction', `You said ${stated.get(colour)} ${colour} and also ${count} ${colour}. Which is right?`);
          stated.set(colour, count);
        } else if (total === null) total = count;
        else if (total !== count) fail('contradiction', `You said ${total} and also ${count}. How many ${iconNoun(kind, 2)} are there?`);
      }
      for (const m of sentence.matchAll(COLOUR_ONLY)) {
        if (covered.some(([a, b]) => m.index! >= a && m.index! < b)) continue;
        if (!object) continue;
        if (last) touchedLast = true;
        const count = num(m[1]!);
        const colour = m[2] as Paint;
        if (items) { fail('contradiction', 'Do you want to change the colours we already have?'); continue; }
        if (stated.has(colour) && stated.get(colour) !== count) fail('contradiction', `You said ${stated.get(colour)} ${colour} and also ${count} ${colour}. Which is right?`);
        stated.set(colour, count);
      }
    }
  });
  if (!touchedLast || !object) return null;
  settle();
  if (problem) return problem;
  if (!items) return null;
  return { ok: true, object, steps };
}

const noun = (object: IconName, n: number) => iconNoun(object, n);
const list = (parts: string[]) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`);

/** How many of each look there are, most stated first. */
export function tally(items: Look[]): Map<Look, number> {
  const out = new Map<Look, number>();
  for (const i of items) out.set(i, (out.get(i) ?? 0) + 1);
  return out;
}

function describeNow(object: IconName, items: Look[]): string {
  const parts: string[] = [];
  for (const [look, n] of tally(items)) if (look !== 'unknown') parts.push(`${n} ${n === 1 ? 'is' : 'are'} ${look}`);
  const unknown = items.filter((i) => i === 'unknown').length;
  const head = `We have ${items.length} ${noun(object, items.length)}.`;
  if (!parts.length) return `${head} Nobody said what colour ${items.length === 1 ? 'it is' : 'they are'}, so ${items.length === 1 ? 'it is' : 'they are'} drawn as plain outlines.`;
  const rest = unknown ? ` We do not know the colour of the other ${unknown}, so ${unknown === 1 ? 'it is' : 'they are'} drawn as ${unknown === 1 ? 'a plain outline' : 'plain outlines'}.` : '';
  return `${head} ${list(parts).replace(/ (is|are) (\w+)(, | and )/g, ' $1 $2$3')}.${rest}`.replace(/\s+/g, ' ');
}

const COUNT_WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** Counting them aloud, one by one: the teacher points at each thing as its number is said. */
const countAloud = (total: number) => (total >= 3 && total <= COUNT_WORDS.length ? ` Let us count them: ${COUNT_WORDS.slice(0, total).join(', ')}.` : '');

/** The lesson, built from the facts alone: one picture per state, in the same order as the child's story. */
export function factsLesson(facts: Extract<Facts, { ok: true }>): { title: string; steps: StepInput[] } {
  const { object, steps } = facts;
  const out: StepInput[] = steps.map((state, i) => {
    const before = steps[i - 1]?.items.length;
    const did = state.did;
    const say = !did
      ? `${describeNow(object, state.items)}${countAloud(state.items.length)}`
      : `${did.op === 'add' ? `Now we add ${did.count} more ${did.colour ? `${did.colour} ` : ''}${noun(object, did.count)}` : `Now we take away ${did.count} ${did.colour ? `${did.colour} ` : ''}${noun(object, did.count)}`}. ${before} ${did.op === 'add' ? '+' : '-'} ${did.count} = ${state.items.length}. ${describeNow(object, state.items)}`;
    const actions: NonNullable<StepInput['actions']> = [
      { do: 'show', id: `s${i + 1}`, visual: { kind: 'objects', object, count: state.items.length, paint: state.items, label: `${state.items.length} ${noun(object, state.items.length)}` } },
    ];
    if (did) actions.push({ do: 'show', id: `e${i + 1}`, visual: { kind: 'equation', expression: `${before} ${did.op === 'add' ? '+' : '-'} ${did.count} = ${state.items.length}` } });
    return { say, actions };
  });
  return { title: `Our ${noun(object, 2)}`, steps: out };
}

/** The numbers a step may say aloud about this kind of thing: the total now, each colour now, and what was added or taken away. */
function allowedNumbers(facts: Extract<Facts, { ok: true }>, index: number): Set<number> {
  const state = facts.steps[index]!;
  const allowed = new Set<number>([state.items.length, ...tally(state.items).values()]);
  const prev = facts.steps[index - 1];
  if (prev) allowed.add(prev.items.length);
  if (state.did) allowed.add(state.did.count);
  return allowed;
}

/**
 * Checks a finished lesson against the facts, step by step. Returns what is wrong; an empty list means every
 * picture and every sentence says what the child said and nothing else.
 */
export function verifyLesson(facts: Extract<Facts, { ok: true }>, steps: StepInput[]): string[] {
  const issues: string[] = [];
  if (steps.length !== facts.steps.length) issues.push(`expected ${facts.steps.length} steps, found ${steps.length}`);
  const seen = new Set<string>();
  facts.steps.forEach((state, i) => {
    const step = steps[i];
    if (!step) return;
    const pictures = (step.actions ?? []).flatMap((a) => (a.do === 'show' && a.visual.kind === 'objects' ? [a] : []));
    if (pictures.length !== 1) { issues.push(`step ${i + 1}: expected one group of things, found ${pictures.length}`); return; }
    const picture = pictures[0]!;
    if (seen.has(picture.id)) issues.push(`step ${i + 1}: element ${picture.id} is drawn twice`);
    seen.add(picture.id);
    const visual = picture.visual as { object: IconName; count: number; paint?: Look[] };
    if (visual.object !== facts.object) issues.push(`step ${i + 1}: shows ${visual.object}, not ${facts.object}`);
    if (visual.count !== state.items.length) issues.push(`step ${i + 1}: shows ${visual.count}, should be ${state.items.length}`);
    if (!visual.paint) issues.push(`step ${i + 1}: colours are not stated`);
    else {
      if (visual.paint.length !== visual.count) issues.push(`step ${i + 1}: ${visual.paint.length} colours for ${visual.count} things`);
      const want = tally(state.items); const got = tally(visual.paint);
      for (const look of new Set([...want.keys(), ...got.keys()])) if ((want.get(look) ?? 0) !== (got.get(look) ?? 0)) issues.push(`step ${i + 1}: ${got.get(look) ?? 0} ${look}, should be ${want.get(look) ?? 0}`);
    }
    // What is said aloud may name only numbers that belong to this picture.
    const allowed = allowedNumbers(facts, i);
    for (const m of step.say.matchAll(new RegExp(`\\b(${NUM})\\s+(?:(?:${COLOUR})\\s+)?(?:more\\s+)?(?:${NOUN})\\b`, 'gi'))) if (!allowed.has(num(m[1]!.toLowerCase()))) issues.push(`step ${i + 1}: says ${m[1]} but the picture has ${[...allowed].join(', ')}`);
    for (const colour of PAINTS) if (new RegExp(`\\b${colour}\\b`, 'i').test(step.say) && !state.items.includes(colour) && !(state.did?.colour === colour)) issues.push(`step ${i + 1}: names ${colour} but none is stated`);
  });
  return issues;
}
