/**
 * Chooses and paces the teaching animations of one board section, from the
 * class, subject, topic, question and the teacher's own words. It is a pure
 * function of the steps seen so far, so replaying, pausing or resuming a lesson
 * always gives the same board. It asks no AI and adds no request.
 */
import { findTopic } from '../curriculum';
import type { SubjectId, Topic } from '../curriculum/types';
import { CLASS_IDS, isGradeId, isUpperSchool, type GradeId } from '../grades';
import type { Step, VisualKind } from '../scene/schema';
import { wordsToDigits } from '../scene/math';
import { ICONS, iconFor, type IconName } from '../scene/icons';
import { STYLES, styleById } from './catalog';
import type { Area, Card, Params, Style } from './types';

export type QuestionType = 'calculate' | 'why' | 'how' | 'what' | 'story' | 'teach' | 'other';
export type BoardLanguage = 'en' | 'ta' | 'te';

/** At most this many pictures in one section, so the board is never crowded. */
const MAX_CARDS = 3;

export function questionType(question: string): QuestionType {
  if (/\d\s*[+\-−×÷*]\s*\d|\bhow (many|much)\b/i.test(question)) return 'calculate';
  if (/\bwhy\b|ஏன்|ఎందుకు/i.test(question)) return 'why';
  if (/\bhow\b|எப்படி|ఎలా/i.test(question)) return 'how';
  if (/\bstory\b|கதை|కథ/i.test(question)) return 'story';
  if (/\bwhat\b|என்ன|ఏమిటి|అంటే/i.test(question)) return 'what';
  return /\bteach\b|\blearn\b|\bexplain\b/i.test(question) ? 'teach' : 'other';
}

export function languageOf(text: string): BoardLanguage {
  return /[஀-௿]/.test(text) ? 'ta' : /[ఀ-౿]/.test(text) ? 'te' : 'en';
}

// The ready-made pictures are drawn for the early classes: the subjects of Class 6 and above have none.
const AREAS: Record<SubjectId, Area[]> = {
  literacy: ['english'], english: ['english'], maths: ['maths'], evs: ['science', 'evs'],
  science: [], social: [], physics: [], chemistry: [], biology: [], computer: [], accountancy: [], business: [], economics: [],
};

export interface Question {
  request: string;
  /** The lesson title the teacher gave. */
  title?: string;
  topicId?: string;
  grade?: GradeId;
}

export interface Selection {
  grade: GradeId;
  type: QuestionType;
  topic?: Topic;
  /** The style the question itself calls for, if any. */
  style?: Style;
  params?: Params;
}

const allowed = (style: Style, topic?: Topic) => !topic || AREAS[topic.subject].includes(style.area);

/** A style with the values it will draw, or nothing if it needs values nobody gave. */
function ready(style: Style, text: string, grade: GradeId): Params | undefined {
  return style.params?.(text, grade) ?? style.example ?? (style.params ? undefined : {});
}

function match(text: string, grade: GradeId, topic?: Topic): { style: Style; params: Params } | undefined {
  for (const style of STYLES) {
    if (!allowed(style, topic) || !style.ask.test(text)) continue;
    // With numbers in the question, a stock example would contradict it: only exactly those will do.
    const exact = style.area === 'maths' && /\d/.test(text) && (style.params || style.example);
    const params = exact ? style.params?.(text, grade) ?? undefined : ready(style, text, grade);
    if (params) return { style, params };
  }
  return undefined;
}

export function selectStyle({ request, title, topicId, grade }: Question): Selection {
  const topic = topicId ? findTopic(topicId) : undefined;
  const prefix = topicId?.split('.')[0];
  const level: GradeId = grade ?? (isGradeId(prefix) ? prefix : 'c1');
  // Class 6 and above are never shown a ready-made primary picture: the AI teacher draws its own.
  if (isUpperSchool(level)) return { grade: level, type: questionType(request), topic };
  // The child's own words first, then the curriculum topic, then the teacher's title.
  const texts = [request, topic ? `${topic.title}. ${topic.prompt}` : '', title && title !== request ? title : ''];
  for (const text of texts) {
    const found = text ? match(text, level, topic) : undefined;
    if (found) return { grade: level, type: questionType(request), topic, ...found };
  }
  return { grade: level, type: questionType(request), topic };
}

/** Where in the sentence a part is mentioned, 0 to 1. */
function mentionedAt(say: string, cue?: RegExp): number | null {
  const found = cue?.exec(say);
  return found ? found.index / Math.max(1, say.length) : null;
}

/** Draws the next parts of a picture during one step, following the teacher's words. */
function advance(card: Card, style: Style, say: string, step: number) {
  const beats = style.beats;
  const at = beats.map((beat) => mentionedAt(say, beat.cue));
  const shown = card.shown.length;
  let furthest = -1;
  at.forEach((value, i) => { if (value !== null) furthest = i; });
  let upTo: number;
  if (furthest >= shown) upTo = furthest + 1;
  // Going back over a drawn part: point at it and draw nothing new.
  else if (furthest >= 0 && shown > 0) { card.focus = { beat: furthest, step }; return; }
  // Nothing recognised: move on steadily, so a short lesson still completes the picture.
  else upTo = Math.min(beats.length, shown + Math.max(1, Math.ceil(beats.length / 3)));
  let last = 0;
  for (let i = shown; i < upTo; i++) {
    last = Math.max(last, at[i] ?? ((i - shown) / Math.max(1, upTo - shown)) * 0.7);
    card.shown.push({ step, at: Math.round(last * 100) / 100 });
  }
}

export interface Story extends Question {
  steps: Step[];
  cursor: number;
  /** Where the lesson came from. Built-in lessons and safety messages are already drawn. */
  source?: 'builtin' | 'ai' | 'safety';
}

const ANIMALS = new Set<IconName>(['cat', 'dog', 'cow', 'goat', 'hen', 'duck', 'parrot', 'peacock', 'fish', 'frog', 'butterfly', 'bee', 'ant', 'snake', 'elephant', 'lion', 'tiger', 'monkey', 'horse', 'rabbit', 'camel', 'deer', 'owl', 'turtle', 'spider', 'earthworm', 'whale', 'iguana', 'zebra', 'fox', 'wolf', 'bear', 'panda', 'pig', 'sheep', 'mouse', 'squirrel', 'bat', 'giraffe', 'kangaroo', 'eagle', 'swan', 'penguin', 'rooster', 'chick', 'dolphin', 'shark', 'octopus', 'crab', 'crocodile', 'snail', 'caterpillar', 'grasshopper', 'ladybug']);
const animalIn = (word: string): IconName | undefined => {
  const name = iconFor(word === 'mice' ? 'mouse' : word === 'foxes' ? 'fox' : word);
  return name && ANIMALS.has(name) ? name : undefined;
};

/** A message about a child's safety is never decorated. */
const SAFETY = /\b1098\b|childline|not your fault|trusted (grown|adult)/i;
/** Styles redrawn when the teacher moves on to different numbers. */
const NUMBERED = ['add', 'subtract', 'multiply', 'divide', 'fraction', 'perimeter', 'area', 'volume'];

export function storyboard({ steps, cursor, source, ...question }: Story): Card[] {
  if (source === 'builtin' || source === 'safety') return [];
  const seen = steps.slice(0, cursor + 1);
  if (seen.some((step) => SAFETY.test(step.say) || step.actions.some((a) => a.do === 'show' && a.id === 'safety'))) return [];
  // When the teacher built its own picture for this question, no prepared one is laid over it.
  if (steps.some((step) => step.actions.some((a) => a.do === 'show' && a.visual.kind === 'stage'))) return [];
  const ownFlow = steps.some((step) => step.actions.some((a) => a.do === 'show' && a.visual.kind === 'flow'));
  const spokenAnimals = [...new Set((steps.map((step) => step.say).join(' ').toLowerCase().match(/[a-z]+/g) ?? []).map(animalIn).filter((a) => a !== undefined))];
  const selected = selectStyle(question);
  if (isUpperSchool(selected.grade)) return [];
  const cards: Card[] = [];
  const drawn = new Set<VisualKind>();
  const covered = (style: Style) => Boolean(style.covers?.some((kind) => drawn.has(kind)));
  // A numbered picture must agree with the numbers the teacher actually speaks. A stock example
  // (3 + 2) laid over a lesson about 23 and 45 would contradict the narration, so it is never drawn.
  const lessonNumbers = new Set((wordsToDigits(steps.map((step) => step.say).join(' ')).match(/\d+/g) ?? []).map(Number));
  // Only a stock example is held to this: every number the teacher speaks must be one the picture can show.
  const agrees = (style: Style, params: Params) => {
    if (style.area !== 'maths' || !params.numbers || params !== style.example) return true;
    // A stock counting example is for the early classes. Older children are shown the teacher's own numbers or nothing.
    if (['add', 'subtract'].includes(style.id) && CLASS_IDS.indexOf(selected.grade) > CLASS_IDS.indexOf('c2')) return false;
    if (!lessonNumbers.size) return true;
    const [a, b = a] = params.numbers;
    const shown = new Set([a, b, a + b, Math.abs(a - b), a * b, ...(b ? [a / b] : [])]);
    for (let n = 0; n <= Math.max(a, b, a + b); n++) shown.add(n);
    return [...lessonNumbers].every((n) => shown.has(n));
  };
  // A ready-made picture of fixed things must not stand under words about other things: a lesson
  // about a rabbit and a fox is never shown a chain of frogs and snakes.
  const sameThings = (style: Style) => {
    const art = style.beats.flatMap((beat) => [beat.art, ...(beat.items?.map((item) => item.art) ?? [])]).filter(Boolean);
    if (style.area === 'maths' || !art.length) return true;
    if (ownFlow) return false;
    const pictured = style.beats.map((beat) => `${beat.label ?? ''} ${beat.items?.map((item) => item.name).join(' ') ?? ''}`).join(' ').toLowerCase();
    return spokenAnimals.every((animal) => art.includes(ICONS[animal]) || pictured.includes(animal) || style.beats.some((beat) => beat.cue?.test(animal)));
  };
  const add = (style: Style, params: Params, step: number) => {
    if (!agrees(style, params) || !sameThings(style)) return undefined;
    const key = `${style.id}:${params.numbers?.join(',') ?? params.word ?? ''}`;
    if (cards.length >= MAX_CARDS || covered(style) || cards.some((c) => c.key === key)) return undefined;
    const card: Card = { key, styleId: style.id, params, bornAt: step, shown: [] };
    cards.push(card);
    return card;
  };

  for (let index = 0; index <= Math.min(cursor, steps.length - 1); index++) {
    const { say, actions } = steps[index];
    for (const action of actions) if (action.do === 'show') drawn.add(action.visual.kind);
    let fresh: Card | undefined;
    if (!cards.length) {
      // A bare sentence about something else (a gentle refusal, say) brings no picture.
      if (selected.style && (actions.length || selected.style.beats.some((beat) => beat.cue?.test(say)))) {
        // Numbers the teacher says now are better than a stock example.
        const spoken = selected.style.params?.(question.request, selected.grade) ? null : selected.style.params?.(say, selected.grade);
        fresh = add(selected.style, spoken ?? selected.params!, index);
      } else if (!selected.style) {
        const heard = STYLES.find((s) => s.said?.test(say) && allowed(s, selected.topic));
        const params = heard && ready(heard, say, selected.grade);
        if (heard && params) fresh = add(heard, params, index);
      }
    } else {
      const current = styleById(cards[cards.length - 1].styleId)!;
      const next = current.then?.map((id) => styleById(id)!).find((s) => (s.said ?? s.ask).test(say));
      // A follow-on picture keeps the numbers already being taught.
      const last = cards[cards.length - 1].params;
      const nextParams = next && (next.params?.(say, selected.grade) ?? (next.params && last.numbers ? last : ready(next, say, selected.grade)));
      if (next && nextParams) fresh = add(next, nextParams, index);
      // The teacher gave different numbers: show them, rather than leave an old picture up.
      const spoken = !fresh && NUMBERED.includes(current.id) ? current.params!(say, selected.grade) : null;
      if (spoken?.numbers && spoken.numbers.join() !== cards[cards.length - 1].params.numbers?.join()) fresh = add(current, spoken, index);
    }
    const target = fresh ?? cards[cards.length - 1];
    if (!target) continue;
    // A picture already begun still completes, even if the teacher has since drawn the idea too.
    advance(target, styleById(target.styleId)!, say, index);
  }
  return cards;
}
