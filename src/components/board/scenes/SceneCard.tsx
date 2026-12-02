import { styleById } from '@/lib/animation/catalog';
import type { BoardLanguage } from '@/lib/animation/storyboard';
import type { Card, Layout } from '@/lib/animation/types';
import type { BoardElement } from '@/lib/scene/reduce';
import type { Visual } from '@/lib/scene/schema';
import { REGISTRY } from '../ElementView';
import { Svg } from '../visuals-basic';
import * as english from './english';
import { CHALK, type Draw } from './kit';
import * as maths from './maths';
import * as science from './science';
import * as world from './world';

/** The composition behind every layout name. `board` reuses the board's own drawings. */
export const LAYOUTS: Record<Exclude<Layout, 'board'>, Draw> = { ...maths, ...science, ...world, ...english };

/** One of the board's own drawings, built from local values. */
function Own({ card, visual, jump }: { card: Card; visual: Visual; jump?: [number, number] }) {
  const element: BoardElement = {
    id: `scene-${card.bornAt}`, visual, bornAt: card.bornAt, additions: [], removals: [], labels: [], highlight: null,
    jumps: jump ? [{ from: jump[0], to: jump[1], step: card.bornAt }] : [],
  };
  const View = REGISTRY[visual.kind] as (props: { v: Visual; element: BoardElement }) => React.ReactNode;
  return <View v={visual} element={element} />;
}

/**
 * A teaching animation. It deliberately carries no `data-element`: it is the
 * board's illustration of the lesson, not one of the teacher's drawings.
 */
export function SceneCard({ card, cursor, language }: { card: Card; cursor: number; language: BoardLanguage }) {
  const style = styleById(card.styleId);
  if (!style) return null;
  const en = language === 'en';
  const frame = (children: React.ReactNode) => (
    <div data-card={card.key} data-style={style.id} data-born={card.bornAt} data-parts={`${card.shown.length}/${style.beats.length}`} className="flex w-full min-w-0 flex-col items-center gap-1">
      {en && <p data-anim="fade" className="text-base" style={{ color: CHALK.yellow }}>{style.title}</p>}
      {children}
    </div>
  );
  if (style.layout === 'board') {
    const own = style.visual!(card.params);
    return frame(<Own card={card} visual={own.visual} jump={own.jump} />);
  }
  const drawing = LAYOUTS[style.layout]({ beats: style.beats, params: card.params, en, shown: card.shown.length, styleId: style.id });
  const names = style.beats.slice(0, card.shown.length).map((beat) => beat.label ?? beat.id);
  return frame(
    <Svg w={drawing.w} h={drawing.h} label={`${style.title}: ${names.join(', ')}`} max={Math.round(drawing.w * 1.15)} style={{ maxHeight: '34dvh' }}>
      {drawing.back}
      {card.shown.map((part, i) => (
        <g key={i} data-born={part.step} data-at={part.at} data-beat={style.beats[i].id}>
          <g data-hl={card.focus?.beat === i && card.focus.step === cursor ? cursor : undefined}>{drawing.parts[i]}</g>
        </g>
      ))}
    </Svg>,
  );
}
