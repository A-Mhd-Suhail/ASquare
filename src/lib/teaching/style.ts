import type { Step } from '../scene/schema';
import type { TeachEvent } from './protocol';

/**
 * How a student likes to be taught. One setting, remembered per student, used by the prompt (one short line),
 * by the engine (what a step may contain) and by the classroom (whether sound is played).
 *  - animation: drawings, animation and speech (the original behaviour).
 *  - writing: only written text on the board, nothing drawn, no speech.
 *  - audio: a spoken, conversational explanation; almost nothing on the board.
 */
export const LEARNING_STYLES = ['animation', 'writing', 'audio'] as const;
export type LearningStyle = (typeof LEARNING_STYLES)[number];
export const DEFAULT_STYLE: LearningStyle = 'animation';

export const asStyle = (value: unknown): LearningStyle => (LEARNING_STYLES as readonly unknown[]).includes(value) ? (value as LearningStyle) : DEFAULT_STYLE;

export const STYLE_NAMES: Record<LearningStyle, { en: string; ta: string; te: string; hint: string }> = {
  animation: { en: 'Animation', ta: 'அனிமேஷன்', te: 'యానిమేషన్', hint: 'Drawings, animation and the teacher’s voice' },
  writing: { en: 'Writing only', ta: 'எழுத்து மட்டும்', te: 'రాత మాత్రమే', hint: 'Written explanation on the board, no pictures, no sound' },
  audio: { en: 'Audio / Podcast', ta: 'ஆடியோ / பாட்காஸ்ட்', te: 'ఆడియో / పాడ్‌కాస్ట్', hint: 'A spoken talk, like a podcast, with very little on the board' },
};

/** One short line for the per-request prompt. The system prompt is not touched (it is kept small on purpose). */
export function styleLine(style: LearningStyle | undefined): string | null {
  switch (style) {
    case 'writing': return 'Style: written only. Write each "say" as a clear written explanation (no speech is played). Use only "note" or "equation" visuals; no pictures; never say "look at the picture".';
    case 'audio': return 'Style: audio podcast. Talk like a friendly podcast host, conversational, with warm links between ideas. Nothing is drawn, so describe in words; leave "actions" empty; do not say "look at the board".';
    default: return null;
  }
}

/** Plays no sound at all. */
export const isSilent = (style: LearningStyle | undefined) => style === 'writing';

const WRITTEN = new Set(['note', 'equation']);
const sentences = (say: string) => say.split(/(?<=[.!?।])\s+/).map((s) => s.trim()).filter(Boolean);
const clip = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max - 1).trim()}…`);

/**
 * Makes one step fit the style, whatever the model or the built-in lessons produced. Writing keeps only typed text and
 * equations and puts the explanation itself on the board; audio keeps nothing but one heading; animation is unchanged.
 */
export function shapeStep(step: Step, style: LearningStyle | undefined, tag: string, title?: string, first = false): Step {
  if (style === 'writing') {
    const kept = step.actions.filter((a) => a.do === 'show' && WRITTEN.has(a.visual.kind));
    const hasNote = kept.some((a) => a.do === 'show' && a.visual.kind === 'note');
    const extra = hasNote ? [] : sentences(step.say).slice(0, Math.max(0, 5 - kept.length)).map((s, i) => ({
      do: 'show' as const, id: `${tag}w${i}`, visual: { kind: 'note' as const, text: clip(s, 120), style: 'note' as const },
    }));
    return { ...step, actions: [...kept, ...extra].slice(0, 5), focus: undefined };
  }
  if (style === 'audio') {
    const heading = first && title ? [{ do: 'show' as const, id: `${tag}h`, visual: { kind: 'note' as const, text: clip(title, 120), style: 'heading' as const } }] : [];
    return { ...step, actions: heading, focus: undefined };
  }
  return step;
}

/** Applies the style to a whole event stream, so every source of steps (AI, built-in, cached) is treated alike. */
export async function* shapeEvents(events: AsyncIterable<TeachEvent>, style: LearningStyle | undefined, tag = `s${Date.now().toString(36).slice(-4)}`): AsyncGenerator<TeachEvent> {
  if (!style || style === 'animation') { yield* events; return; }
  let title: string | undefined;
  let index = 0;
  for await (const event of events) {
    if (event.type === 'meta') title = event.title;
    if (event.type === 'step') {
      yield { type: 'step', step: shapeStep(event.step, style, `${tag}${index}`, title, index === 0) };
      index += 1;
    } else yield event;
  }
}
