import type { BoardElement } from '@/lib/scene/reduce';
import type { Visual, VisualKind } from '@/lib/scene/schema';
import { CHALK } from './chalk';
import { ArrayGrid, Compare, Equation, Fraction, Letter, NumberCard, NumberLine, Objects, Pattern, Shape, Sharing, WordPicture, type VisualProps } from './visuals-basic';
import { chalkText } from './latex';
import { Stage } from './visuals-stage';
import { Code } from './visuals-code';
import { GeometryFigure, Graph, Table, Working } from './visuals-upper';
import { Animal, BarChart, Body, Clock, ColumnMath, Flow, IconRow, Money, Note, PlaceValue, Plant, Ruler, WaterCycle } from './visuals-world';

/** The component registry: every visual the teacher can draw. */
export const REGISTRY: { [K in VisualKind]: (props: VisualProps<K>) => React.ReactNode } = {
  letter: Letter, word_picture: WordPicture, number: NumberCard, objects: Objects, equation: Equation,
  number_line: NumberLine, array: ArrayGrid, sharing: Sharing, fraction: Fraction, shape: Shape, pattern: Pattern,
  compare: Compare, clock: Clock, money: Money, ruler: Ruler, place_value: PlaceValue, column_math: ColumnMath,
  bar_chart: BarChart, flow: Flow, plant: Plant, water_cycle: WaterCycle, body: Body, animal: Animal,
  icon_row: IconRow, note: Note, stage: Stage,
  graph: Graph, geometry: GeometryFigure, working: Working, table: Table, code: Code,
};

const WIDE: VisualKind[] = ['number_line', 'note', 'flow', 'stage', 'working', 'table', 'code'];
/** These show their own highlighted part; the others are ringed as a whole. */
const HAS_PARTS: VisualKind[] = ['plant', 'water_cycle', 'body', 'flow', 'stage', 'graph', 'geometry', 'working', 'table'];
const OWN_LABELS: VisualKind[] = ['fraction'];

export function ElementView({ element, cursor, compact }: { element: BoardElement; cursor: number; compact?: boolean }) {
  const View = REGISTRY[element.visual.kind] as (props: { v: Visual; element: BoardElement }) => React.ReactNode;
  const kind = element.visual.kind;
  const highlighted = element.highlight?.step === cursor;
  const ring = highlighted && !(HAS_PARTS.includes(kind) && element.highlight?.part);
  const wide = WIDE.includes(kind) && !(element.visual.kind === 'note' && element.visual.style === 'note' && element.visual.text.length < 24);
  // Beside a teaching animation, a written sentence stays small so the picture leads.
  const small = compact && element.visual.kind === 'note' && element.visual.style === 'note';
  return (
    <div
      data-element={element.id}
      data-kind={kind}
      data-born={element.bornAt}
      data-compact={small || undefined}
      className={`flex min-w-0 max-w-full flex-col items-center justify-center ${wide ? 'basis-full' : ''} ${small ? 'opacity-80 [&_[data-anim]]:!text-base' : ''}`}
    >
      <div
        data-hl={highlighted ? element.highlight!.step : undefined}
        className="relative flex max-w-full flex-col items-center rounded-3xl p-2"
      >
        <View v={element.visual} element={element} />
        {ring && (
          <span key={element.highlight!.step} data-born={element.highlight!.step} data-ghost className="board-circle-host" aria-hidden="true">
            <span data-anim="ring" className="board-circle" />
          </span>
        )}
      </div>
      {!OWN_LABELS.includes(kind) && element.labels.map((label, i) => (
        <div key={i} data-born={label.step}><div data-anim="write" className="text-lg" style={{ color: CHALK.yellow }}>{chalkText(label.text)}</div></div>
      ))}
    </div>
  );
}
