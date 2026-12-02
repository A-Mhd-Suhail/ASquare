/**
 * Data for teaching animations. Everything here is fixed, local data: no AI is
 * asked for it, and nothing in it is ever run as code.
 */
import type { Visual, VisualKind } from '../scene/schema';
import type { GradeId } from '../grades';

export type Area = 'maths' | 'science' | 'evs' | 'english';

/** Which composition draws a style. Each looks and moves differently. */
export type Layout =
  | 'board' | 'join' | 'takeaway' | 'groups' | 'grid' | 'volume' | 'angles' | 'transform' | 'percent'
  | 'growth' | 'rain' | 'orbit' | 'daynight' | 'moon' | 'cycle' | 'shadow' | 'magnet' | 'matter' | 'force' | 'machines'
  | 'breathe' | 'separate' | 'photosynthesis' | 'path' | 'nature' | 'map' | 'sort' | 'lanes' | 'panels' | 'air'
  | 'phonics' | 'wordbuild' | 'sentence' | 'actions' | 'describe' | 'swap' | 'plural' | 'preposition' | 'punctuation'
  | 'story' | 'sheet';

/** One thing the picture adds, in teaching order. */
export interface Beat {
  id: string;
  /** Words in the teacher's sentence that call for this part. */
  cue?: RegExp;
  /** Short English name written beside the part. */
  label?: string;
  /** A picture character, for layouts built from data. */
  art?: string;
  items?: { art: string; name: string }[];
}

export interface Params {
  numbers?: number[];
  word?: string;
}

export interface Style {
  id: string;
  area: Area;
  layout: Layout;
  title: string;
  /** What in the child's question or topic calls for this style. */
  ask: RegExp;
  /** A sentence specific enough to bring the picture in when the question was not. */
  said?: RegExp;
  /** Styles that may follow in the same lesson, when the teacher moves on to them. */
  then?: string[];
  /** Drawings from the teacher that already show this idea; then nothing is added. */
  covers?: VisualKind[];
  beats: Beat[];
  /** Reads the numbers or word to draw. Null means this text does not give them. */
  params?: (text: string, grade: GradeId) => Params | null;
  /** Used when no text gives them. Without it the style waits for real values. */
  example?: Params;
  /** For `board` layout: one of the board's own drawings, built locally. */
  visual?: (params: Params) => { visual: Visual; jump?: [number, number] };
}

/** One animation on a section of the board. */
export interface Card {
  key: string;
  styleId: string;
  params: Params;
  bornAt: number;
  /** For each part shown so far: the step that draws it, and where in that sentence (0 to 1). */
  shown: { step: number; at: number }[];
  /** An earlier part the teacher has come back to. */
  focus?: { beat: number; step: number };
}
