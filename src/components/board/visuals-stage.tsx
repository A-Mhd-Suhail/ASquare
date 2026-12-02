import type { StageObject } from '@/lib/scene/schema';
import { iconChar } from '@/lib/scene/icons';
import { CHALK } from './chalk';
import { Emoji, Label, type VisualProps } from './visuals-basic';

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

function Pie({ o, r }: { o: Extract<StageObject, { type: 'pie' }>; r: number }) {
  const fill = colour(o, CHALK.pink);
  const at = (i: number) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / o.parts; return [r * Math.cos(a), r * Math.sin(a)] as const; };
  if (o.parts === 1) return <circle r={r} fill={o.filled ? fill : 'none'} fillOpacity={0.55} stroke={CHALK.white} strokeWidth={3} />;
  return (
    <g>
      {Array.from({ length: o.parts }, (_, i) => {
        const [x1, y1] = at(i);
        const [x2, y2] = at(i + 1);
        return <path key={i} d={`M0 0 L${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`} fill={i < o.filled ? fill : 'none'} fillOpacity={0.55} stroke={CHALK.white} strokeWidth={3} strokeLinejoin="round" />;
      })}
    </g>
  );
}

function Bar({ o, w }: { o: Extract<StageObject, { type: 'bar' }>; w: number }) {
  const h = w / 4;
  const fill = colour(o, CHALK.green);
  return (
    <g>
      {Array.from({ length: o.parts }, (_, i) => <rect key={i} x={-w / 2 + (w / o.parts) * i} y={-h / 2} width={w / o.parts} height={h} fill={i < o.filled ? fill : 'none'} fillOpacity={0.55} stroke={CHALK.white} strokeWidth={3} />)}
    </g>
  );
}

/** Specks laid out the same way every time, so a replay looks like the first showing. */
function Dots({ o, area }: { o: Extract<StageObject, { type: 'dots' }>; area: number }) {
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
        return <circle key={i} cx={x} cy={y} r={r} fill={fill} fillOpacity={0.85} className={o.motion === 'still' ? undefined : `stage-${o.motion}`} style={{ animationDelay: `${(i % 7) * 0.11}s` }} />;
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
    case 'pie': return (size || 16) * U * 0.5 + 6;
    case 'bar': return (size || 24) * U * 0.125 + 8;
    case 'dots': return (size || 18) * U * 0.5 + 6;
    default: return 10;
  }
}

function Drawing({ o }: { o: StageObject }) {
  switch (o.type) {
    case 'icon': return <Emoji x={0} y={0} size={(o.size ?? 11) * U} char={iconChar(o.icon)} />;
    case 'shape': return <Shape o={o} size={(o.size ?? 14) * U} />;
    case 'pie': return <Pie o={o} r={((o.size ?? 16) * U) / 2} />;
    case 'bar': return <Bar o={o} w={(o.size ?? 24) * U} />;
    case 'dots': return <Dots o={o} area={(o.size ?? 18) * U} />;
    case 'text': return <Label x={0} y={0} size={Math.max(14, Math.min(40, (o.size ?? 7) * U * 0.5))} color={colour(o, CHALK.white)} weight={600}>{o.text}</Label>;
    case 'box': return <rect x={(-o.w * U) / 2} y={(-o.h * U) / 2} width={o.w * U} height={o.h * U} rx={14} fill="none" stroke={colour(o, CHALK.blue)} strokeWidth={3} strokeDasharray="9 7" />;
    case 'arrow': return null;
  }
}

function Arrow({ o }: { o: Extract<StageObject, { type: 'arrow' }> }) {
  const [x1, y1, x2, y2] = [o.x * U, o.y * U, o.toX * U, o.toY * U];
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = [[0, 0], [-14, -7], [-14, 7]].map(([a, b]) => `${(x2 + a * Math.cos(angle) - b * Math.sin(angle)).toFixed(1)},${(y2 + a * Math.sin(angle) + b * Math.cos(angle)).toFixed(1)}`).join(' ');
  const stroke = colour(o, CHALK.yellow);
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2 - 12 * Math.cos(angle)} y2={y2 - 12 * Math.sin(angle)} stroke={stroke} strokeWidth={4} strokeLinecap="round" />
      <polygon points={head} fill={stroke} />
      {o.label && <Label x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 14} size={17} color={CHALK.yellow}>{o.label}</Label>}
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
      {order.map((o) => {
        const earlier = before?.objects.find((p) => p.id === o.id);
        const arrives = lastStep !== first && !earlier;
        const moved = earlier && (earlier.x !== o.x || earlier.y !== o.y) && o.type !== 'arrow';
        const changed = earlier && !moved && !same(earlier, o) ? true : earlier && moved && !same(earlier, o);
        const body = o.type === 'arrow' ? <Arrow o={o} /> : (
          <g transform={`translate(${o.x * U} ${o.y * U})`}>
            <Drawing o={o} />
            {o.label && o.type !== 'text' && o.type !== 'box' && <Label x={0} y={reach(o)} size={16} color={CHALK.yellow}>{o.label}</Label>}
            {o.label && o.type === 'box' && <Label x={(-o.w * U) / 2 + 12} y={(-o.h * U) / 2 + 14} size={16} color={CHALK.yellow} anchor="start">{o.label}</Label>}
          </g>
        );
        const dx = earlier ? (earlier.x - o.x) * U : 0;
        const dy = earlier ? (earlier.y - o.y) * U : 0;
        const animated = lastStep === first
          ? <g data-anim="pop">{body}</g>
          : arrives ? <g data-born={lastStep}><g data-anim="pop">{body}</g></g>
            : moved ? <g data-born={lastStep}><g data-anim="glide" data-dx={dx} data-dy={dy}>{body}</g></g>
              : changed ? <g data-born={lastStep}><g data-anim="fade">{body}</g></g>
                : body;
        return (
          <g key={o.id} data-stage-object={o.id} data-hl={now.focus.includes(o.id) ? lastStep : element.highlight?.part === o.id ? element.highlight.step : undefined}>{animated}</g>
        );
      })}
    </svg>
  );
}
