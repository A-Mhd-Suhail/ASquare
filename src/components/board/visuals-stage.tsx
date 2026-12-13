import type { StageObject } from '@/lib/scene/schema';
import { iconChar } from '@/lib/scene/icons';
import { CHALK } from './chalk';
import { Emoji, Label, TravelDot, type VisualProps } from './visuals-basic';

/** The stage is 100 by 60 units; one unit is this many drawing pixels. */
const U = 6;
const W = 100 * U;
const H = 60 * U;

const colour = (o: StageObject, fallback: string) => (o.color ? CHALK[o.color] : fallback);

function polygon(sides: number, r: number, turn = -Math.PI / 2) {
  return Array.from({ length: sides }, (_, i) => `${(r * Math.cos(turn + (2 * Math.PI * i) / sides)).toFixed(1)},${(r * Math.sin(turn + (2 * Math.PI * i) / sides)).toFixed(1)}`).join(' ');
}

function Shape({ o, size }: { o: Extract<StageObject, { type: 'shape' }>; size: number }) {
  const r = size / 2;
  const stroke = { fill: 'none', stroke: colour(o, CHALK.yellow), strokeWidth: 4, strokeLinejoin: 'round' as const };
  switch (o.shape) {
    case 'circle': return <circle r={r} {...stroke} />;
    case 'square': return <rect x={-r} y={-r} width={size} height={size} {...stroke} />;
    case 'rectangle': return <rect x={-r * 1.4} y={-r * 0.8} width={size * 1.4} height={size * 0.8} {...stroke} />;
    case 'oval': return <ellipse rx={r * 1.3} ry={r * 0.8} {...stroke} />;
    case 'triangle': return <polygon points={polygon(3, r * 1.1)} {...stroke} />;
    case 'pentagon': return <polygon points={polygon(5, r)} {...stroke} />;
    case 'hexagon': return <polygon points={polygon(6, r, 0)} {...stroke} />;
    case 'rhombus': return <polygon points={`0,${-r} ${r * 0.8},0 0,${r} ${-r * 0.8},0`} {...stroke} />;
    case 'semicircle': return <path d={`M${-r} ${r * 0.4} A${r} ${r} 0 0 1 ${r} ${r * 0.4} Z`} {...stroke} />;
    case 'star': return <polygon points={Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (Math.PI * i) / 5; const d = i % 2 ? r * 0.45 : r * 1.05; return `${(d * Math.cos(a)).toFixed(1)},${(d * Math.sin(a)).toFixed(1)}`; }).join(' ')} {...stroke} />;
  }
}

/** Shaded parts from `from` onwards fill one after another; those before it are already full. */
function Pie({ o, r, from }: { o: Extract<StageObject, { type: 'pie' }>; r: number; from?: number }) {
  const fill = colour(o, CHALK.pink);
  const at = (i: number) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / o.parts; return [r * Math.cos(a), r * Math.sin(a)] as const; };
  const slice = (i: number) => { const [x1, y1] = at(i); const [x2, y2] = at(i + 1); return `M0 0 L${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`; };
  const filling = (i: number) => (from !== undefined && i >= from ? 'fill' : undefined);
  const line = { fill: 'none', stroke: CHALK.white, strokeWidth: 3, strokeLinejoin: 'round' as const };
  if (o.parts === 1) return <g>{o.filled > 0 && <circle data-anim={filling(0)} data-origin="0 0" r={r} fill={fill} fillOpacity={0.55} />}<circle r={r} {...line} /></g>;
  return (
    <g>
      {Array.from({ length: o.filled }, (_, i) => <path key={i} data-anim={filling(i)} data-origin="0 0" d={slice(i)} fill={fill} fillOpacity={0.55} />)}
      {Array.from({ length: o.parts }, (_, i) => <path key={`line${i}`} d={slice(i)} {...line} />)}
    </g>
  );
}

function Bar({ o, w, from }: { o: Extract<StageObject, { type: 'bar' }>; w: number; from?: number }) {
  const h = w / 4;
  const fill = colour(o, CHALK.green);
  const x = (i: number) => -w / 2 + (w / o.parts) * i;
  return (
    <g>
      {Array.from({ length: o.filled }, (_, i) => <rect key={i} data-anim={from !== undefined && i >= from ? 'fill' : undefined} data-axis="x" data-origin={`${x(i)} 0`} x={x(i)} y={-h / 2} width={w / o.parts} height={h} fill={fill} fillOpacity={0.55} />)}
      {Array.from({ length: o.parts }, (_, i) => <rect key={`line${i}`} x={x(i)} y={-h / 2} width={w / o.parts} height={h} fill="none" stroke={CHALK.white} strokeWidth={3} />)}
    </g>
  );
}

/** Specks laid out the same way every time, so a replay looks like the first showing. */
function Dots({ o, area, enter }: { o: Extract<StageObject, { type: 'dots' }>; area: number; enter: boolean }) {
  const side = Math.ceil(Math.sqrt(o.count));
  const cell = area / side;
  const r = Math.max(3, Math.min(9, cell / 3));
  const fill = colour(o, CHALK.blue);
  return (
    <g className={o.motion === 'still' ? undefined : `stage-${o.motion}`}>
      {Array.from({ length: o.count }, (_, i) => {
        const jitter = ((i * 37) % 11) / 11 - 0.5;
        const x = -area / 2 + (i % side) * cell + cell / 2 + jitter * cell * 0.3;
        const y = -area / 2 + Math.floor(i / side) * cell + cell / 2 - jitter * cell * 0.3;
        const speck = <circle cx={x} cy={y} r={r} fill={fill} fillOpacity={0.85} className={o.motion === 'still' ? undefined : `stage-${o.motion}`} style={{ animationDelay: `${(i % 7) * 0.11}s` }} />;
        // Arriving specks come one by one; the wrapper keeps that apart from their own jiggling.
        return <g key={i} data-anim={enter ? 'pop' : undefined}>{speck}</g>;
      })}
    </g>
  );
}

/** How far an object reaches below its centre, so its label sits clear of it. */
function reach(o: StageObject): number {
  const size = o.size ?? 0;
  switch (o.type) {
    case 'icon': return (size || 11) * U * 0.6;
    case 'shape': return (size || 14) * U * 0.55;
    case 'pie': return (size || 16) * U * 0.5 + 13;
    case 'bar': return (size || 24) * U * 0.125 + 8;
    case 'dots': return (size || 18) * U * 0.5 + 6;
    default: return 10;
  }
}

function Drawing({ o, from, enter = false }: { o: StageObject; from?: number; enter?: boolean }) {
  switch (o.type) {
    case 'icon': return <Emoji x={0} y={0} size={(o.size ?? 11) * U} char={iconChar(o.icon)} />;
    case 'shape': return <Shape o={o} size={(o.size ?? 14) * U} />;
    case 'pie': return <Pie o={o} r={((o.size ?? 16) * U) / 2} from={from} />;
    case 'bar': return <Bar o={o} w={(o.size ?? 24) * U} from={from} />;
    case 'dots': return <Dots o={o} area={(o.size ?? 18) * U} enter={enter} />;
    case 'text': return <Label x={0} y={0} size={Math.max(14, Math.min(40, (o.size ?? 7) * U * 0.5))} color={colour(o, CHALK.white)} weight={600}>{o.text}</Label>;
    case 'box': return <rect x={(-o.w * U) / 2} y={(-o.h * U) / 2} width={o.w * U} height={o.h * U} rx={14} fill="none" stroke={colour(o, CHALK.blue)} strokeWidth={3} strokeDasharray="9 7" />;
    case 'arrow': return null;
  }
}

/** An arriving arrow is drawn from its tail to its head; a bead then keeps showing which way it points. */
function Arrow({ o, enter = false, flow = true }: { o: Extract<StageObject, { type: 'arrow' }>; enter?: boolean; flow?: boolean }) {
  const [x1, y1, x2, y2] = [o.x * U, o.y * U, o.toX * U, o.toY * U];
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = [[0, 0], [-14, -7], [-14, 7]].map(([a, b]) => `${(x2 + a * Math.cos(angle) - b * Math.sin(angle)).toFixed(1)},${(y2 + a * Math.sin(angle) + b * Math.cos(angle)).toFixed(1)}`).join(' ');
  const stroke = colour(o, CHALK.yellow);
  return (
    <g>
      <line data-anim={enter ? 'draw' : undefined} x1={x1} y1={y1} x2={x2 - 12 * Math.cos(angle)} y2={y2 - 12 * Math.sin(angle)} stroke={stroke} strokeWidth={4} strokeLinecap="round" />
      <g data-anim={enter ? 'fade' : undefined}>
        <polygon points={head} fill={stroke} />
        {flow && <TravelDot x1={x1} y1={y1} x2={x2 - 12 * Math.cos(angle)} y2={y2 - 12 * Math.sin(angle)} color={CHALK.white} />}
        {o.label && <Label x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 14} size={17} color={CHALK.yellow}>{o.label}</Label>}
      </g>
    </g>
  );
}

const same = (a: StageObject, b: StageObject) => JSON.stringify({ ...a, x: 0, y: 0 }) === JSON.stringify({ ...b, x: 0, y: 0 });

/**
 * A teaching stage. Each object appears in the step that first gave it; one that has moved
 * glides from where it was; one whose look changed fades in its new look. Only what changed
 * in this step is animated, so pausing, replaying and resuming always give the same picture.
 */
export function Stage({ v, element }: VisualProps<'stage'>) {
  const frames = element.frames ?? [{ step: element.bornAt, objects: v.objects, focus: v.focus }];
  const now = frames[frames.length - 1];
  const before = frames[frames.length - 2];
  const first = element.bornAt;
  const lastStep = now.step;
  // Boxes and arrows sit behind the things they join.
  const order = [...now.objects].sort((a, b) => Number(b.type === 'box') - Number(a.type === 'box'));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={v.title ?? 'Teaching picture'} style={{ width: 720, maxWidth: '100%', height: 'auto', maxHeight: '46dvh', overflow: 'visible' }}>
      {v.title && <Label x={W / 2} y={16} size={20} color={CHALK.yellow} weight={600}>{v.title}</Label>}
      {/* What was taken away is seen leaving. Designed unseen. */}
      {lastStep !== first && before?.objects.filter((p) => !now.objects.some((o) => o.id === p.id)).map((gone) => (
        <g key={`gone:${gone.id}:${lastStep}`} data-born={lastStep} data-ghost aria-hidden="true">
          <g data-anim="out" data-dx={0} data-dy={-60} opacity={0}>
            {gone.type === 'arrow' ? <Arrow o={{ ...gone, label: undefined }} flow={false} /> : <g transform={`translate(${gone.x * U} ${gone.y * U})`}><Drawing o={gone} /></g>}
          </g>
        </g>
      ))}
      {order.map((o) => {
        const earlier = before?.objects.find((p) => p.id === o.id);
        const arrives = lastStep !== first && !earlier;
        const entering = lastStep === first || arrives;
        const moved = earlier && (earlier.x !== o.x || earlier.y !== o.y) && o.type !== 'arrow';
        // More parts shaded than before: only the new parts fill; the rest stays as it was.
        const more = earlier && (o.type === 'pie' || o.type === 'bar') && earlier.type === o.type && earlier.parts === o.parts && o.filled > earlier.filled && same({ ...earlier, filled: o.filled } as StageObject, o);
        const changed = earlier && !more && !same(earlier, o);
        const from = entering ? 0 : more ? (earlier as { filled: number }).filled : undefined;
        const body = o.type === 'arrow' ? <Arrow o={o} enter={entering} /> : (
          <g transform={`translate(${o.x * U} ${o.y * U})`}>
            <Drawing o={o} from={from} enter={entering} />
            {o.label && o.type !== 'text' && o.type !== 'box' && <Label x={0} y={reach(o)} size={16} color={CHALK.yellow}>{o.label}</Label>}
            {o.label && o.type === 'box' && <Label x={(-o.w * U) / 2 + 12} y={(-o.h * U) / 2 + 14} size={16} color={CHALK.yellow} anchor="start">{o.label}</Label>}
          </g>
        );
        const dx = earlier ? (earlier.x - o.x) * U : 0;
        const dy = earlier ? (earlier.y - o.y) * U : 0;
        // Keyed by step, so that no motion left on an element is carried into the next one.
        const step = `${lastStep}`;
        const enter = o.type === 'arrow' ? body : <g data-anim="pop">{body}</g>;
        const animated = lastStep === first
          ? <g key={step}>{enter}</g>
          : arrives ? <g key={step} data-born={lastStep}>{enter}</g>
            : moved ? <g key={step} data-born={lastStep}><g data-anim="glide" data-dx={dx} data-dy={dy}>{body}</g></g>
              : changed ? <g key={step} data-born={lastStep}><g data-anim="fade">{body}</g></g>
                : more ? <g key={step} data-born={lastStep}>{body}</g>
                  : <g key="still">{body}</g>;
        return (
          <g key={o.id} data-stage-object={o.id} data-hl={now.focus.includes(o.id) ? lastStep : element.highlight?.part === o.id ? element.highlight.step : undefined}>{animated}</g>
        );
      })}
    </svg>
  );
}
