/**
 * Animation planning, kept apart from teaching. A step's drawing instructions
 * come either from the teaching model or from this local planner, which reads
 * the teacher's words and uses no AI. Either way they pass the same validator
 * before the board draws them; nothing here or there runs code.
 */
import { ActionSchema, SHAPES, VisualSchema, type Visual } from '../scene/schema';
import { checkStatement, wordsToDigits } from '../scene/math';
import { ICON_NAMES, iconNoun, type IconName } from '../scene/icons';
import { validateStep, type SectionIndex, type StepResult } from '../scene/validate';

export type PlannerMode = 'model' | 'local';

const NEGATED = /\b(not|never|wrong|incorrect|mistake|wrote|said|thought)\b/i;
/** A whole sum only: never the middle of "-3 + 5 = 2", "x^2 + 3 = 7" or "2 + 3 = 1 + 4". */
const SUM = /(?<![\d./^√∛²³A-Za-z])(?<![+\-−×÷^(√]\s*)\d+(?:\/\d+)?(?:\s*[+\-−×÷]\s*\d+(?:\/\d+)?)+\s*=\s*\d+(?:\/\d+)?(?![\d/^²³A-Za-z(])(?!\s*[+\-−×÷^])/;
const NOUNS = new Map<string, IconName>(ICON_NAMES.flatMap((name) => [[iconNoun(name, 1), name], [iconNoun(name, 2), name]] as [string, IconName][]));

function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max / 2)).trim()}…`;
}

/** A picture of what the sentence is about, falling back to writing it on the board. */
export function drawingFor(say: string): Visual | null {
  const sum = SUM.exec(say)?.[0];
  if (sum && sum.length <= 60 && !NEGATED.test(say) && checkStatement(sum) === 'true') return { kind: 'equation', expression: sum };

  const fraction = /(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/.exec(say);
  if (fraction) {
    const [numerator, denominator] = [Number(fraction[1]), Number(fraction[2])];
    if (denominator >= 1 && denominator <= 12 && numerator <= denominator * 2) return { kind: 'fraction', numerator, denominator, model: 'circle' };
  }

  for (const [, digits, noun] of wordsToDigits(say).toLowerCase().matchAll(/\b(\d{1,2}) ([a-z]+)\b/g)) {
    const object = NOUNS.get(noun);
    if (object && Number(digits) >= 1 && Number(digits) <= 30) return { kind: 'objects', object, count: Number(digits) };
  }

  const shape = SHAPES.find((name) => new RegExp(`\\b${name}s?\\b`, 'i').test(say));
  if (shape) return { kind: 'shape', shape, color: 'yellow', showSides: true, showCorners: true, label: shape };

  const sentence = say.split(/(?<=[.!?।])\s+/)[0]?.trim();
  return sentence ? { kind: 'note', text: shorten(sentence, 120), style: 'note' } : null;
}

const VERBS = new Set<string>(ActionSchema.options.map((o) => o.shape.do.value));
const KINDS = new Set<string>(VisualSchema.options.map((o) => o.shape.kind.value));

function onlyKnown(raw: Raw): boolean {
  if (!Array.isArray(raw.actions)) return false;
  return raw.actions.every((action: { do?: string; visual?: { kind?: string } } | null) =>
    VERBS.has(action?.do ?? '') && (action!.do !== 'show' || KINDS.has(action!.visual?.kind ?? '')));
}

type Raw = { say: string; actions?: unknown; check?: unknown; focus?: unknown };
const spoken = (raw: unknown): raw is Raw => Boolean(raw) && typeof (raw as Raw).say === 'string';

/** The things the sentence names that the board has pictures of, in the order it names them. No counts are claimed. */
function namedThings(say: string): Visual | null {
  const found: IconName[] = [];
  for (const word of say.toLowerCase().match(/[a-z]+/g) ?? []) {
    const name = NOUNS.get(word);
    if (name && !found.includes(name) && !['check', 'cross', 'question', 'dot', 'block', 'top', 'watch', 'hand'].includes(name)) found.push(name);
  }
  return found.length ? { kind: 'icon_row', items: found.slice(0, 4).map((icon) => ({ icon, label: iconNoun(icon, 1).slice(0, 18) })) } : null;
}

/**
 * The sentence itself, written on the board. Used instead of a drawing that could not be trusted.
 * With `pictures`, the things the sentence names are drawn too, so a child who hears "rabbit" sees one.
 */
function noteStep(raw: Raw, section: SectionIndex, pictures = false): StepResult {
  let n = 1;
  while (section.has(`words${n}`)) n++;
  const named = pictures ? namedThings(raw.say) : null;
  return validateStep({ say: raw.say, check: raw.check, focus: raw.focus, actions: [
    ...(named ? [{ do: 'show', id: `things${n}`, visual: named }] : []),
    { do: 'show', id: `words${n}`, visual: { kind: 'note', text: shorten(raw.say.split(/(?<=[.!?।])\s+/)[0]?.trim() || raw.say, 120), style: 'note' } },
  ] }, section);
}

/** The sentence changes the count (adds, takes away, totals), so a count in it is not the count drawn. */
const CHANGES = /\b(more|another|add|adds|added|plus|take|takes|taken|away|left|remain|altogether|in all|total|together|join|joins|joined|eat|eats|ate|give|gives|gave|lose|lost|fly|flew)\b/i;

/**
 * The picture and the words must say the same thing. When the narration states how many of
 * something there are and the picture shows a different number, the picture would teach the
 * wrong thing, so it is not used.
 */
export function pictureDisagrees(step: { say: string; actions: { do: string; visual?: Visual }[] }): string | null {
  if (CHANGES.test(step.say)) return null;
  const words = wordsToDigits(step.say).toLowerCase();
  const drawn = step.actions.flatMap((a) => (a.do === 'show' && a.visual?.kind === 'objects' ? [a.visual.object] : []));
  const names = (object: IconName) => new RegExp(`\\b(${iconNoun(object, 1)}|${iconNoun(object, 2)})\\b`).test(words);
  // "3 apples" over a picture of only bananas is the wrong picture, however right the number is.
  const counted = [...words.matchAll(/\b\d{1,2} ([a-z]+)\b/g)].flatMap((m) => NOUNS.get(m[1]!) ?? []);
  if (drawn.length && counted.length && !drawn.some(names) && !counted.some((object) => drawn.includes(object))) {
    return `the words count ${iconNoun(counted[0]!, 2)} but the picture shows ${iconNoun(drawn[0]!, 2)}`;
  }
  for (const action of step.actions) {
    if (action.do !== 'show' || action.visual?.kind !== 'objects') continue;
    const noun = iconNoun(action.visual.object, 2);
    const mentioned = [...words.matchAll(new RegExp(`\\b(\\d{1,2}) ${noun}\\b`, 'g'))].map((m) => Number(m[1]));
    if (mentioned.length === 1 && mentioned[0] !== action.visual.count) return `the words say ${mentioned[0]} ${noun} but the picture shows ${action.visual.count}`;
  }
  return null;
}

/** A step whose picture is planned locally. */
export function localStep(raw: Raw, section: SectionIndex): StepResult {
  const visual = drawingFor(raw.say);
  let n = 1;
  while (section.has(`auto${n}`)) n++;
  return validateStep({ say: raw.say, check: raw.check, focus: raw.focus, actions: visual ? [{ do: 'show', id: `auto${n}`, visual }] : [] }, section);
}

/** Turns one step of a reply into board instructions. `replaced` means the model's drawing could not be used. */
export function stepFromReply(raw: unknown, section: SectionIndex, mode: PlannerMode): StepResult & { replaced?: boolean } {
  if (mode === 'local') return spoken(raw) ? localStep(raw, section) : validateStep(raw, section);
  const trial: SectionIndex = new Map(section);
  const result = validateStep(raw, trial);
  if (result.ok) {
    // A picture that disagrees with its own sentence is replaced by the sentence, not shown.
    if (spoken(raw) && pictureDisagrees(result.step)) {
      const rescued = noteStep(raw, section);
      return rescued.ok ? { ...rescued, replaced: true } : result;
    }
    // The very first sentence names a thing and nothing is on the board yet: show the thing.
    const named = spoken(raw) && !result.step.actions.length && !section.size ? namedThings(raw.say) : null;
    if (named) {
      const shown = validateStep({ ...(raw as Raw), actions: [{ do: 'show', id: 'things1', visual: named }] }, section);
      if (shown.ok) return shown;
    }
    for (const [id, kind] of trial) section.set(id, kind);
    return result;
  }
  // Only a known drawing with a mistake in it is rescued. Wrong sums, links, wrong
  // answer keys and anything the board never offers stay rejected.
  if (!spoken(raw) || !result.reason.startsWith('invalid step: actions') || !onlyKnown(raw)) return result;
  // The model's drawing could not be used. Guessing another picture from the sentence could show something that
  // is not what is being said, so only the things it names are drawn, with the sentence written under them.
  const rescued = noteStep(raw, section, true);
  return rescued.ok ? { ...rescued, replaced: true } : result;
}
