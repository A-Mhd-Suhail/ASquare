import { iconChar, iconNoun } from '@/lib/scene/icons';
import { checkChemical } from '@/lib/scene/math';
import type { BoardElement } from '@/lib/scene/reduce';
import type { Visual } from '@/lib/scene/schema';
import { CHALK, CYCLE } from './chalk';
import { chalkText, renderMath } from './latex';
import { STROKES } from './strokes';

export type VisualProps<K extends Visual['kind']> = {
  v: Extract<Visual, { kind: K }>;
  element: BoardElement;
};

export function Svg({ w, h, label, children, max, style }: { w: number; h: number; label: string; children: React.ReactNode; max?: number; style?: React.CSSProperties }) {
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} style={{ width: max ?? w, maxWidth: '100%', height: 'auto', overflow: 'visible', ...style }}>
      {children}
    </svg>
  );
}

export function Label({ x, y, children, size = 15, color = CHALK.white, anchor = 'middle', weight = 400 }: { x: number; y: number; children: React.ReactNode; size?: number; color?: string; anchor?: 'start' | 'middle' | 'end'; weight?: number }) {
  return <text x={x} y={y} fontSize={size} fill={color} textAnchor={anchor} fontWeight={weight} dominantBaseline="middle">{children}</text>;
}

export function Emoji({ x, y, size, char }: { x: number; y: number; size: number; char: string }) {
  return <text x={x} y={y} fontSize={size} textAnchor="middle" dominantBaseline="central" aria-hidden="true">{char}</text>;
}

/** A bead of chalk that keeps travelling the way an arrow points. Unseen when motion is reduced. */
export function TravelDot({ x1, y1, x2, y2, color = CHALK.yellow, delay = 0 }: { x1: number; y1: number; x2: number; y2: number; color?: string; delay?: number }) {
  return <circle className="board-travel" cx={x1} cy={y1} r={4.5} fill={color} style={{ '--tx': `${x2 - x1}px`, '--ty': `${y2 - y1}px`, animationDelay: `${delay}s` } as React.CSSProperties} />;
}

/** Characters written stroke by stroke on a four line notebook ruling. */
function Writing({ chars, trace, label, color }: { chars: string[]; trace: boolean; label: string; color: string }) {
  const width = chars.length * 110 + 10;
  return (
    <Svg w={width} h={145} label={label} max={width * 1.35} style={{ maxHeight: '27dvh' }}>
      {[15, 50, 100, 130].map((y, i) => <line key={y} x1={0} x2={width} y1={y} y2={y} stroke={i === 0 || i === 3 ? CHALK.pink : CHALK.blue} strokeWidth={1} opacity={0.45} />)}
      {chars.map((char, index) => (
        <g key={`${char}${index}`} transform={`translate(${index * 110 + 10} 0)`}>
          {(STROKES[char] ?? []).map((d) => (
            <g key={d}>
              {trace && <path d={d} fill="none" stroke={color} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" opacity={0.16} />}
              <path data-anim={trace ? 'trace' : 'draw'} d={d} fill="none" stroke={color} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          ))}
          {/* Letters with no stroke paths, such as அ or అ, are written as they are. */}
          {!STROKES[char] && <text data-anim="write" x={50} y={100} fontSize={86} textAnchor="middle" fill={color}>{char}</text>}
          {trace && STROKES[char] && <circle data-tip r={7} fill={CHALK.white} style={{ opacity: 0 }} />}
        </g>
      ))}
    </Svg>
  );
}

export function Letter({ v }: VisualProps<'letter'>) {
  const upper = v.letter.toUpperCase();
  // Only English letters have a capital and a small form.
  const chars = !/[A-Z]/.test(upper) ? [upper] : v.case === 'both' ? [upper, upper.toLowerCase()] : [v.case === 'upper' ? upper : upper.toLowerCase()];
  return <Writing chars={chars} trace={v.trace} color={CHALK.yellow} label={`Letter ${upper}`} />;
}

export function NumberCard({ v }: VisualProps<'number'>) {
  const digits = String(v.value).split('');
  return (
    <div className="flex flex-col items-center gap-1">
      {digits.length <= 3
        ? <Writing chars={digits} trace={v.trace} color={CHALK.blue} label={`Number ${v.value}`} />
        : <div data-anim="write" className="text-6xl" style={{ color: CHALK.blue }}>{v.value.toLocaleString('en-IN')}</div>}
      {v.word && <div data-anim="fade" className="text-2xl">{v.word}</div>}
    </div>
  );
}

export function WordPicture({ v }: VisualProps<'word_picture'>) {
  return (
    <Svg w={190} h={170} label={`Picture of ${v.word}`} max={240}>
      <g data-anim="pop"><g className="board-bob"><Emoji x={95} y={62} size={88} char={iconChar(v.icon)} /></g></g>
      <g data-anim="write">
        <text x={95} y={145} fontSize={34} textAnchor="middle" fill={CHALK.white}>
          <tspan fill={CHALK.yellow} fontWeight={700}>{v.word.slice(0, 1)}</tspan>{v.word.slice(1)}
        </text>
      </g>
    </Svg>
  );
}

/** What each stated colour looks like on the dark board. `unknown` is never a colour. */
const PAINT_FILL: Record<string, string> = {
  red: '#e5534b', green: '#3fb950', yellow: '#f2cc3d', orange: '#f0883e', brown: '#8b5a2b', blue: '#4c8dff',
  pink: '#ff7eb6', purple: '#a371f7', white: '#f4f4f4', black: '#1b1b1b',
};

/** Things whose colours were stated: each is a disc of exactly that colour, or a plain dashed outline when nobody said. */
function PaintedObjects({ v, element }: VisualProps<'objects'>) {
  const paint = v.paint!;
  const columns = Math.min(5, Math.max(1, paint.length));
  const rows = Math.max(1, Math.ceil(paint.length / columns));
  const cell = 62;
  const w = Math.max(columns * cell, v.label ? 200 : cell);
  const h = rows * (cell + 20) + (v.label ? 24 : 0);
  const counts = new Map<string, number>();
  for (const p of paint) counts.set(p, (counts.get(p) ?? 0) + 1);
  const spoken = [...counts].map(([p, n]) => `${n} ${p === 'unknown' ? 'of unknown colour' : p}`).join(', ');
  return (
    <Svg w={w} h={h} label={`${paint.length} ${iconNoun(v.object, paint.length)}: ${spoken}`} max={w * 1.2}>
      {paint.map((look, i) => {
        const x = (i % columns) * cell + cell / 2;
        const y = Math.floor(i / columns) * (cell + 20) + cell / 2 - 2;
        const known = look !== 'unknown';
        return (
          <g key={i} data-look={look}>
            <g data-anim="drop" data-anchor={`${element.id}:item:${i + 1}`} data-anchor-kind="item" data-n={i + 1}>
              {known
                ? <circle cx={x} cy={y} r={25} fill={PAINT_FILL[look]} stroke="#ffffff" strokeWidth={look === 'black' ? 2 : 1} strokeOpacity={0.7} />
                : <circle cx={x} cy={y} r={25} fill="none" stroke="#d8d8d8" strokeWidth={2} strokeDasharray="5 5" />}
              <g style={{ filter: known ? 'grayscale(1)' : 'grayscale(1) brightness(2.4)' }} opacity={known ? 0.55 : 0.45}><Emoji x={x} y={y} size={26} char={iconChar(v.object)} /></g>
              <Label x={x} y={y + 38} size={15} color={known ? CHALK.white : CHALK.yellow}>{known ? look : '?'}</Label>
            </g>
            {element.highlight && <g data-born={element.highlight.step}><circle data-anim="draw" cx={x} cy={y} r={29} fill="none" stroke={CHALK.yellow} strokeWidth={3} /></g>}
          </g>
        );
      })}
      {v.label && <Label x={w / 2} y={h - 10} size={16}>{v.label}</Label>}
    </Svg>
  );
}

export function Objects({ v, element }: VisualProps<'objects'>) {
  if (v.paint) return <PaintedObjects v={v} element={element} />;
  type Item = { char: string; born: number | null; removed: number | null; color: boolean };
  const items: Item[] = Array.from({ length: v.count }, () => ({ char: iconChar(v.object), born: null, removed: null, color: false }));
  for (const addition of element.additions) {
    for (let i = 0; i < addition.count; i++) items.push({ char: iconChar(addition.object), born: addition.step, removed: null, color: true });
  }
  let target = items.length - 1;
  for (const removal of element.removals) {
    for (let i = 0; i < removal.count && target >= 0; i++, target--) items[target].removed = removal.step;
  }
  const columns = Math.min(5, Math.max(1, items.length));
  const rows = Math.max(1, Math.ceil(items.length / columns));
  const cell = 62;
  const w = Math.max(columns * cell, v.label || !items.length ? 200 : cell);
  const h = rows * (cell + 8) + (v.label || !items.length ? 24 : 0);
  const remaining = items.filter((i) => i.removed === null).length;
  let counter = 0;
  return (
    <Svg w={w} h={h} label={`${remaining} ${iconNoun(v.object, remaining)}`} max={w * 1.2}>
      {items.map((item, i) => {
        const x = (i % columns) * cell + cell / 2;
        const y = Math.floor(i / columns) * (cell + 8) + cell / 2 - 4;
        const number = item.removed === null ? ++counter : null;
        // Once the teacher asks to look again, each object left is ringed in turn.
        const counting = element.highlight && number !== null;
        return (
          <g key={i} data-born={item.born ?? undefined}>
            {/* Those who join walk in from the side. */}
            <g data-anim={item.born === null ? 'drop' : 'move'} data-dx={item.born === null ? undefined : 150} data-dy={item.born === null ? undefined : -40}>
              {item.color && <circle cx={x} cy={y} r={27} fill="none" stroke={CHALK.green} strokeWidth={2} strokeDasharray="4 4" />}
              <g opacity={item.removed === null ? 1 : 0.45} data-anchor={number !== null ? `${element.id}:item:${number}` : undefined} data-anchor-kind={number !== null ? 'item' : undefined} data-n={number ?? undefined}><Emoji x={x} y={y} size={38} char={item.char} /></g>
              {number !== null && <g data-after><Label x={x} y={y + 31} size={15} color={CHALK.yellow}>{number}</Label></g>}
            </g>
            {counting && <g data-born={element.highlight!.step}><circle data-anim="draw" cx={x} cy={y} r={27} fill="none" stroke={CHALK.yellow} strokeWidth={3} /></g>}
            {item.removed !== null && (
              <g data-born={item.removed}>
                <path data-anim="draw" d={`M${x - 22} ${y - 22} L${x + 22} ${y + 22} M${x + 22} ${y - 22} L${x - 22} ${y + 22}`} stroke={CHALK.pink} strokeWidth={5} strokeLinecap="round" />
                {/* One flies off; the crossed one stays behind, so what was taken can still be counted. */}
                <g data-anim="out" data-dx={50} data-dy={-60} opacity={0} aria-hidden="true"><Emoji x={x} y={y} size={38} char={item.char} /></g>
              </g>
            )}
          </g>
        );
      })}
      {!items.length && <Label x={w / 2} y={28} size={44} color={CHALK.yellow}>0</Label>}
      {v.label && <Label x={w / 2} y={h - 10} size={16}>{v.label}</Label>}
    </Svg>
  );
}

export function Equation({ v }: VisualProps<'equation'>) {
  const html = renderMath(v.expression);
  return (
    <div className="flex items-center gap-3">
      <div data-anim="write" className="board-equation" style={{ color: v.isWrongExample ? CHALK.pink : CHALK.white }} dangerouslySetInnerHTML={{ __html: html }} />
      {v.isWrongExample && <span data-anim="fade" className="text-lg" style={{ color: CHALK.pink }}>{checkChemical(v.expression) === 'unbalanced' ? 'not balanced' : 'not correct'}</span>}
    </div>
  );
}

export function NumberLine({ v, element }: VisualProps<'number_line'>) {
  const marks = Math.floor((v.max - v.min) / v.step);
  const w = Math.max(320, marks * 34 + 40);
  const x = (value: number) => 20 + ((value - v.min) / (v.max - v.min)) * (w - 40);
  return (
    <Svg w={w} h={125} label={`Number line from ${v.min} to ${v.max}${element.jumps.map((j) => `, jump from ${j.from} to ${j.to}`).join('')}`} max={w * 1.1}>
      <path data-anim="draw" d={`M10 85 L${w - 10} 85`} stroke={CHALK.white} strokeWidth={3} strokeLinecap="round" />
      {Array.from({ length: marks + 1 }, (_, i) => v.min + i * v.step).map((value) => (
        <g key={value} data-anim="fade" data-anchor={`${element.id}:tick:${value}`} data-anchor-kind="tick" data-n={value}>
          <line x1={x(value)} x2={x(value)} y1={78} y2={92} stroke={CHALK.white} strokeWidth={2} />
          <Label x={x(value)} y={108} size={marks > 20 ? 11 : 15}>{value}</Label>
        </g>
      ))}
      {element.jumps.map((jump, i) => {
        const from = x(Math.min(v.max, Math.max(v.min, jump.from)));
        const to = x(Math.min(v.max, Math.max(v.min, jump.to)));
        const distance = jump.to - jump.from;
        const steps = Math.abs(distance) / v.step;
        // Small jumps are shown one hop at a time so they can be counted, and only when each hop is a whole step.
        const hops = Number.isInteger(steps) && steps >= 1 && steps <= 10 ? steps : 1;
        const width = (to - from) / hops;
        const control = hops > 1 ? 30 : Math.max(14, 55 - Math.abs(to - from) * 0.1);
        // The size of each hop is written above it; only for the newest jump, so sizes never pile up.
        const inside = [jump.from, jump.to].every((value) => value >= v.min && value <= v.max);
        const size = inside && distance && i === element.jumps.length - 1 ? `${distance > 0 ? '+' : '−'}${Math.abs(distance) / hops}` : '';
        return (
          <g key={i} data-born={jump.step}>
            <g data-anim="hops">
              {Array.from({ length: hops }, (_, h) => (
                <path key={h} data-hop d={`M${from + h * width} 76 Q${from + (h + 0.5) * width} ${control} ${from + (h + 1) * width} 76`} fill="none" stroke={CYCLE[i % CYCLE.length]} strokeWidth={3} strokeLinecap="round" />
              ))}
              {size && Array.from({ length: hops }, (_, h) => (
                <g key={h} data-hop-size><Label x={from + (h + 0.5) * width} y={(76 + control) / 2 - 10} size={hops > 1 && Math.abs(width) < 30 ? 11 : 14} color={CYCLE[i % CYCLE.length]}>{size}</Label></g>
              ))}
              <circle data-marker data-x={to} data-y={85} cx={to} cy={85} r={8} fill={CHALK.yellow} />
            </g>
          </g>
        );
      })}
    </Svg>
  );
}

export function ArrayGrid({ v }: VisualProps<'array'>) {
  const cell = v.cols > 8 || v.rows > 8 ? 30 : 44;
  const w = v.cols * cell + 44;
  const h = v.rows * cell + 34;
  return (
    <Svg w={w} h={h} label={`${v.rows} rows of ${v.cols}`} max={w * 1.15}>
      {Array.from({ length: v.rows }, (_, r) => (
        <g key={r}>
          {Array.from({ length: v.cols }, (_, c) => (
            <g key={c} data-anim="drop">
              {v.object === 'dot'
                ? <circle cx={c * cell + cell / 2} cy={r * cell + cell / 2} r={cell * 0.28} fill={CYCLE[r % CYCLE.length]} />
                : <Emoji x={c * cell + cell / 2} y={r * cell + cell / 2} size={cell * 0.66} char={iconChar(v.object)} />}
            </g>
          ))}
          <g data-anim="fade"><Label x={v.cols * cell + 22} y={r * cell + cell / 2} size={16} color={CHALK.yellow}>{(r + 1) * v.cols}</Label></g>
        </g>
      ))}
      <g data-anim="fade"><Label x={(v.cols * cell) / 2} y={h - 12}>{`${v.rows} rows × ${v.cols} in each`}</Label></g>
    </Svg>
  );
}

export function Sharing({ v }: VisualProps<'sharing'>) {
  const each = Math.floor(v.total / v.groups);
  const left = v.total - each * v.groups;
  const perRow = v.groups <= 5 ? v.groups : Math.ceil(v.groups / 2);
  const inner = Math.min(4, Math.max(1, each));
  const boxW = Math.max(92, inner * 30 + 20);
  const boxH = Math.max(1, Math.ceil(each / inner)) * 30 + 40;
  const rows = Math.ceil(v.groups / perRow);
  const w = Math.max(perRow * (boxW + 12), left * 32 + 90);
  const h = rows * (boxH + 12) + (left ? 46 : 0);
  return (
    <Svg w={w} h={h} label={`${v.total} shared into ${v.groups} groups: ${each} each${left ? `, ${left} left over` : ''}`} max={w * 1.15}>
      {Array.from({ length: v.groups }, (_, g) => {
        const x = (g % perRow) * (boxW + 12);
        const y = Math.floor(g / perRow) * (boxH + 12);
        return <rect key={g} data-anim="draw" x={x + 2} y={y + 2} width={boxW} height={boxH} rx={16} fill="none" stroke={CYCLE[g % CYCLE.length]} strokeWidth={3} />;
      })}
      {/* Dealt one at a time around the groups, as a child would share them. */}
      {Array.from({ length: each * v.groups }, (_, i) => {
        const g = i % v.groups;
        const n = Math.floor(i / v.groups);
        const x = (g % perRow) * (boxW + 12) + 12 + (n % inner) * 30 + 14;
        const y = Math.floor(g / perRow) * (boxH + 12) + 18 + Math.floor(n / inner) * 30 + 6;
        // Each one travels from the middle to its group.
        return <g key={i} data-anim="move" data-dx={w / 2 - x} data-dy={-y}><Emoji x={x} y={y} size={22} char={iconChar(v.object)} /></g>;
      })}
      {Array.from({ length: v.groups }, (_, g) => (
        <g key={g} data-anim="fade"><Label x={(g % perRow) * (boxW + 12) + boxW / 2} y={Math.floor(g / perRow) * (boxH + 12) + boxH - 10} size={14} color={CHALK.yellow}>{each}</Label></g>
      ))}
      {left > 0 && (
        <g data-anim="fade">
          <Label x={0} y={h - 20} anchor="start">Left over</Label>
          {Array.from({ length: left }, (_, i) => <g key={i}><Emoji x={92 + i * 32} y={h - 20} size={22} char={iconChar(v.object)} /></g>)}
        </g>
      )}
    </Svg>
  );
}

export function Fraction({ v, element }: VisualProps<'fraction'>) {
  const wholes = Math.max(1, Math.ceil(v.numerator / v.denominator));
  const label = `${v.numerator} out of ${v.denominator} equal parts shaded`;
  const extra = element.labels.map((l, i) => <div key={i} data-born={l.step}><div data-anim="fade" className="text-lg" style={{ color: CHALK.yellow }}>{chalkText(l.text)}</div></div>);
  const part = (whole: number, i: number) => whole * v.denominator + i < v.numerator;
  const cuts = Array.from({ length: v.denominator }, (_, i) => i);
  // The whole is cut into its equal parts first; then the parts are filled one by one.
  const picture = v.model === 'bar'
    ? Array.from({ length: wholes }, (_, w) => (
      <Svg key={w} w={304} h={64} label={label} max={340}>
        {cuts.map((i) => part(w, i) && <rect key={i} data-anim="fill" data-axis="x" data-origin={`${2 + (i * 300) / v.denominator} 32`} x={2 + (i * 300) / v.denominator} y={2} width={300 / v.denominator} height={60} fill={CHALK.orange} opacity={0.85} />)}
        {cuts.map((i) => <rect key={i} data-anim="draw" x={2 + (i * 300) / v.denominator} y={2} width={300 / v.denominator} height={60} fill="none" stroke={CHALK.white} strokeWidth={3} />)}
      </Svg>
    ))
    : Array.from({ length: wholes }, (_, w) => {
      const angle = (k: number) => (k / v.denominator) * Math.PI * 2 - Math.PI / 2;
      const p = (k: number) => `${75 + 70 * Math.cos(angle(k))} ${75 + 70 * Math.sin(angle(k))}`;
      const slice = (i: number) => `M75 75 L${p(i)} A70 70 0 0 1 ${p(i + 1)} Z`;
      return (
        <Svg key={w} w={150} h={150} label={label} max={180}>
          {v.denominator === 1 ? (
            <>
              <circle data-anim="draw" cx={75} cy={75} r={70} fill="none" stroke={CHALK.white} strokeWidth={3} />
              {part(w, 0) && <circle data-anim="fill" data-origin="75 75" cx={75} cy={75} r={70} fill={CHALK.orange} opacity={0.85} />}
            </>
          ) : (
            <>
              {cuts.map((i) => <path key={i} data-anim="draw" d={slice(i)} fill="none" stroke={CHALK.white} strokeWidth={3} strokeLinejoin="round" />)}
              {cuts.map((i) => part(w, i) && <path key={i} data-anim="fill" data-origin="75 75" d={slice(i)} fill={CHALK.orange} opacity={0.85} stroke={CHALK.white} strokeWidth={3} strokeLinejoin="round" />)}
            </>
          )}
        </Svg>
      );
    });
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex flex-wrap justify-center gap-3">{picture}</div>
      {v.numerator > 0 && (
        <div data-anim="fade" className="flex flex-col items-center leading-none" aria-hidden="true">
          <span className="border-b-2 border-current px-3 pb-1 text-2xl">{v.numerator}</span>
          <span className="pt-1 text-2xl">{v.denominator}</span>
        </div>
      )}
      {extra}
    </div>
  );
}

const polygon = (sides: number, radius = 70, rotation = -Math.PI / 2) =>
  Array.from({ length: sides }, (_, i) => {
    const angle = rotation + (i / sides) * Math.PI * 2;
    return [90 + radius * Math.cos(angle), 90 + radius * Math.sin(angle)] as [number, number];
  });

export function Shape({ v }: VisualProps<'shape'>) {
  const color = CHALK[v.color];
  let points: [number, number][] | null = null;
  if (v.shape === 'triangle') points = polygon(3, 78);
  if (v.shape === 'pentagon') points = polygon(5);
  if (v.shape === 'hexagon') points = polygon(6, 70, 0);
  if (v.shape === 'square') points = [[30, 30], [150, 30], [150, 150], [30, 150]];
  if (v.shape === 'rectangle') points = [[10, 48], [170, 48], [170, 132], [10, 132]];
  if (v.shape === 'rhombus') points = [[90, 14], [142, 90], [90, 166], [38, 90]];
  if (v.shape === 'star') points = polygon(10).map(([x, y], i) => (i % 2 ? [90 + (x - 90) * 0.45, 90 + (y - 90) * 0.45] : [x, y]));
  const path = points
    ? `M${points.map((p) => p.join(' ')).join(' L')} Z`
    : v.shape === 'circle' ? 'M90 20 A70 70 0 1 1 89.9 20 Z'
    : v.shape === 'oval' ? 'M90 42 A76 48 0 1 1 89.9 42 Z'
    : 'M20 120 A70 70 0 0 1 160 120 Z';
  const corners: [number, number][] = points ?? (v.shape === 'semicircle' ? [[20, 120], [160, 120]] : []);
  return (
    <Svg w={180} h={v.label ? 205 : 180} label={v.label ?? v.shape} max={220}>
      <path d={path} fill={color} opacity={0.12} data-anim="fade" />
      <path data-anim="draw" d={path} fill="none" stroke={color} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
      {v.showSides && points && points.map(([x, y], i) => {
        const [nx, ny] = points[(i + 1) % points.length];
        return (
          <g key={i} data-anim="count">
            <circle cx={(x + nx) / 2} cy={(y + ny) / 2} r={11} fill="var(--board-deep)" stroke={CHALK.blue} strokeWidth={2} />
            <Label x={(x + nx) / 2} y={(y + ny) / 2 + 1} size={15}>{i + 1}</Label>
          </g>
        );
      })}
      {v.showCorners && corners.map(([x, y], i) => <g key={i} data-anim="count"><circle cx={x} cy={y} r={7} fill={CHALK.pink} /></g>)}
      {v.label && <g data-anim="fade"><Label x={90} y={192} size={22}>{v.label}</Label></g>}
    </Svg>
  );
}

export function Pattern({ v }: VisualProps<'pattern'>) {
  const items = v.missingLast ? v.items.slice(0, -1) : v.items;
  const w = v.items.length * 62;
  return (
    <Svg w={w} h={70} label={`Pattern: ${items.join(', ')}${v.missingLast ? ', then what comes next?' : ''}`} max={w * 1.2}>
      {items.map((item, i) => <g key={i} data-anim="pop"><Emoji x={i * 62 + 31} y={35} size={40} char={iconChar(item)} /></g>)}
      {v.missingLast && (
        <g data-anim="pop">
          <g className="board-beat">
          <rect x={items.length * 62 + 6} y={10} width={50} height={50} rx={12} fill="none" stroke={CHALK.yellow} strokeWidth={3} strokeDasharray="6 5" />
          <Label x={items.length * 62 + 31} y={36} size={28} color={CHALK.yellow}>?</Label>
          </g>
        </g>
      )}
    </Svg>
  );
}

export function Compare({ v }: VisualProps<'compare'>) {
  const sign = v.left.count > v.right.count ? '>' : v.left.count < v.right.count ? '<' : '=';
  const side = (data: typeof v.left, offset: number) => (
    <g>
      {Array.from({ length: data.count }, (_, i) => (
        <g key={i} data-anim="drop"><Emoji x={offset + (i % 4) * 40 + 20} y={Math.floor(i / 4) * 40 + 22} size={28} char={iconChar(data.object)} /></g>
      ))}
      <g data-anim="fade"><Label x={offset + 80} y={h - 16} size={26} color={CHALK.yellow}>{data.count}</Label></g>
    </g>
  );
  const h = Math.max(1, Math.ceil(Math.max(v.left.count, v.right.count) / 4)) * 40 + 40;
  return (
    <Svg w={400} h={h} label={`${v.left.count} compared with ${v.right.count}`} max={440}>
      {side(v.left, 0)}
      <g data-anim="pop"><Label x={200} y={h / 2 - 10} size={52} color={CHALK.pink}>{sign}</Label></g>
      {side(v.right, 240)}
    </Svg>
  );
}
