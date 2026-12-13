/**
 * What a child can see and hear at the moment they ask a doubt, in as few words as
 * will still say it exactly. The free AI allowance is small, so everything is cut to
 * size at the end of a sentence or a line, never in the middle of one.
 */
import { boardAt, type BoardElement } from '../scene/reduce';
import type { StageObject, Step, Visual } from '../scene/schema';
import { splitSentences } from '../speech/narrators';

/** Cut at the last sentence that fits, or else the last word. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const room = text.slice(0, max - 1);
  const sentence = Math.max(...['. ', '? ', '! ', '। '].map((end) => room.lastIndexOf(end)));
  if (sentence >= max / 3) return room.slice(0, sentence + 1);
  const space = room.lastIndexOf(' ');
  return `${space > 0 ? room.slice(0, space) : room}…`;
}

/** The sentence being said, when a step has more than one and was not finished. */
export function spokenSentence(say: string, progress: number): string | undefined {
  const sentences = splitSentences(say);
  if (sentences.length < 2 || progress >= 1) return undefined;
  return sentences[Math.min(sentences.length - 1, Math.floor(Math.max(0, progress) * sentences.length + 0.001))];
}

/** Settings of a drawing that say nothing about what it shows. */
const DECORATION = new Set(['kind', 'color', 'trace', 'paint', 'case', 'showSides', 'showCorners', 'isWrongExample', 'x', 'y', 'size', 'style']);

function plain(value: unknown): string {
  if (Array.isArray(value)) return value.map(plain).filter(Boolean).join(', ');
  if (value && typeof value === 'object') {
    return Object.entries(value).filter(([key]) => !DECORATION.has(key)).map(([key, v]) => [key, plain(v)]).filter(([, v]) => v !== '').map(([key, v]) => `${key} ${v}`).join(' ');
  }
  return value === false || value === undefined ? '' : String(value);
}

function stageObject(o: StageObject): string {
  const name = o.label ? ` "${o.label}"` : '';
  switch (o.type) {
    case 'icon': return `${o.icon}${name}`;
    case 'shape': return `${o.shape}${name}`;
    case 'pie': case 'bar': return `${o.type}${name} ${o.filled} of ${o.parts} equal parts shaded`;
    case 'dots': return `${o.count} dots${o.motion === 'still' ? '' : ` (${o.motion})`}${name}`;
    case 'text': return `words "${o.text}"`;
    default: return `${o.type}${name}`;
  }
}

function shown(element: BoardElement): string {
  const v: Visual = element.visual;
  const now = element.frames?.at(-1);
  if (now) return `picture of ${now.objects.map(stageObject).join(', ')}`;
  switch (v.kind) {
    case 'fraction': return `fraction ${v.numerator}/${v.denominator} (${v.model} cut in ${v.denominator} equal parts, ${v.numerator} shaded)`;
    case 'equation': return `${v.isWrongExample ? 'wrong example ' : ''}${v.expression}`;
    case 'column_math': return `column sum ${v.a} ${v.op} ${v.b}`;
    case 'objects': {
      const count = v.count + element.additions.reduce((n, a) => n + a.count, 0) - element.removals.reduce((n, r) => n + r.count, 0);
      const changes = [...element.additions.map((a) => `${a.count} added`), ...element.removals.map((r) => `${r.count} crossed out`)];
      return `${Math.max(0, count)} ${v.object}${changes.length ? ` (${v.count} at first, ${changes.join(', ')})` : ''}${v.label ? ` "${v.label}"` : ''}`;
    }
    case 'number_line': return `number line ${v.min} to ${v.max} in steps of ${v.step}${element.jumps.map((j) => `, jump ${j.from} to ${j.to}`).join('')}`;
    case 'working': return `working: ${[v.lines, ...(element.writes ?? []).map((w) => w.lines)].flat().map((l, i) => `${i + 1}) ${l.math}${l.why ? ` [${l.why}]` : ''}`).slice(-6).join('; ')}`;
    case 'note': return `words "${v.text}"`;
    default: return `${v.kind.replace('_', ' ')} ${plain(v)}`.trim();
  }
}

/**
 * The board as it looks at this step, one line for each thing with its values. What the
 * teacher is pointing at or has just drawn is marked. The oldest lines go first.
 */
export function describeScene(steps: Step[], cursor: number, max = 1_200): string {
  if (cursor < 0) return '';
  const lines = boardAt(steps, cursor).map((e) => {
    const labels = e.labels.length ? ` (labelled ${e.labels.map((l) => l.text).join(', ')})` : '';
    const mark = e.highlight ? ` <- pointing at this${e.highlight.part ? ` (part ${e.highlight.part})` : ''}` : e.bornAt === cursor ? ' <- just drawn' : '';
    return `${e.id}: ${clip(`${shown(e)}${labels}`, 240)}${mark}`;
  });
  while (lines.join('\n').length > max && lines.length > 1) lines.shift();
  return lines.join('\n').slice(0, max);
}
