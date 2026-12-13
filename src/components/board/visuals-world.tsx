import { iconChar } from '@/lib/scene/icons';
import { CHALK, CYCLE } from './chalk';
import { Emoji, Label, Svg, TravelDot, type VisualProps } from './visuals-basic';
import { chalkText } from './latex';

export function Clock({ v }: VisualProps<'clock'>) {
  const hand = (turn: number, length: number) => [90 + length * Math.sin(turn * Math.PI * 2), 90 - length * Math.cos(turn * Math.PI * 2)];
  const hours = (v.hour % 12) / 12 + v.minute / 720;
  const [hx, hy] = hand(hours, 38);
  const [mx, my] = hand(v.minute / 60, 60);
  return (
    <Svg w={180} h={210} label={`Clock showing ${v.hour}:${String(v.minute).padStart(2, '0')}`} max={230}>
      <circle data-anim="draw" cx={90} cy={90} r={82} fill="none" stroke={CHALK.white} strokeWidth={4} />
      <g data-anim="fade">{Array.from({ length: 12 }, (_, i) => { const [x, y] = hand((i + 1) / 12, 68); return <Label key={i} x={x} y={y} size={14}>{i + 1}</Label>; })}</g>
      {/* Each hand starts at twelve and goes round clockwise to the time. */}
      <g data-anim="turn" data-origin="90 90" data-turn={-hours * 360}><path d={`M90 90 L${hx} ${hy}`} stroke={CHALK.yellow} strokeWidth={7} strokeLinecap="round" /></g>
      <g data-anim="turn" data-origin="90 90" data-turn={-v.minute * 6}><path d={`M90 90 L${mx} ${my}`} stroke={CHALK.pink} strokeWidth={4} strokeLinecap="round" /></g>
      <circle cx={90} cy={90} r={5} fill={CHALK.white} />
      <g data-anim="fade"><Label x={90} y={196} size={20}>{`${v.hour}:${String(v.minute).padStart(2, '0')}`}</Label></g>
    </Svg>
  );
}

export function Money({ v }: VisualProps<'money'>) {
  const total = v.values.reduce((a, b) => a + b, 0);
  const placed = v.values.reduce<{ value: number; note: boolean; x: number; end: number }[]>((list, value) => {
    const x = list[list.length - 1]?.end ?? 4;
    const note = value >= 10;
    return [...list, { value, note, x, end: x + (note ? 106 : 70) }];
  }, []);
  const w = Math.max(placed[placed.length - 1]?.end ?? 0, 220);
  return (
    <Svg w={w} h={110} label={`Rupees: ${v.values.join(' plus ')}, total ${total}`} max={w * 1.15}>
      {placed.map((item, i) => (
        <g key={i} data-anim="drop">
          {item.note
            ? <rect x={item.x} y={12} width={98} height={52} rx={6} fill="none" stroke={CYCLE[i % CYCLE.length]} strokeWidth={3} />
            : <circle cx={item.x + 30} cy={38} r={28} fill="none" stroke={CHALK.yellow} strokeWidth={4} />}
          <Label x={item.x + (item.note ? 49 : 30)} y={39} size={20}>{`₹${item.value}`}</Label>
        </g>
      ))}
      <g data-anim="fade"><Label x={w / 2} y={94} size={20} color={CHALK.yellow}>{`Total ₹${total}`}</Label></g>
    </Svg>
  );
}

export function Ruler({ v }: VisualProps<'ruler'>) {
  const unit = 26;
  const w = v.lengthCm * unit + 80;
  return (
    <Svg w={w} h={135} label={`Object ${v.lengthCm} centimetres long`} max={w * 1.1}>
      <g data-anim="pop">
        <rect x={30} y={22} width={v.lengthCm * unit} height={22} rx={11} fill={CHALK.orange} opacity={0.5} />
        <Emoji x={30 + (v.lengthCm * unit) / 2} y={30} size={34} char={iconChar(v.object)} />
      </g>
      <rect data-anim="draw" x={20} y={62} width={v.lengthCm * unit + 20} height={40} rx={4} fill="none" stroke={CHALK.white} strokeWidth={2} />
      <g data-anim="fade">{Array.from({ length: v.lengthCm + 1 }, (_, i) => (
        <g key={i}>
          <line x1={30 + i * unit} x2={30 + i * unit} y1={62} y2={76} stroke={CHALK.white} strokeWidth={2} />
          <Label x={30 + i * unit} y={90} size={14}>{i}</Label>
        </g>
      ))}</g>
      {/* The length is measured out from the zero mark. */}
      <rect data-anim="fill" data-axis="x" data-origin="30 66" x={30} y={63} width={v.lengthCm * unit} height={6} fill={CHALK.yellow} />
      <g data-anim="fade"><Label x={w / 2} y={122} color={CHALK.yellow} size={17}>{`${v.lengthCm} cm`}</Label></g>
    </Svg>
  );
}

const PLACES = ['Ones', 'Tens', 'Hundreds', 'Thousands', 'Ten thousands'];

export function PlaceValue({ v }: VisualProps<'place_value'>) {
  const digits = String(v.value).split('').map(Number);
  const w = digits.length * 112;
  return (
    <Svg w={w} h={130} label={`${v.value}: ${digits.map((d, i) => `${d} ${PLACES[digits.length - 1 - i]}`).join(', ')}`} max={w * 1.15}>
      {digits.map((digit, i) => {
        const place = digits.length - 1 - i;
        return (
          <g key={i}>
            <rect data-anim="draw" x={i * 112 + 4} y={4} width={104} height={86} rx={10} fill="none" stroke={CYCLE[place % CYCLE.length]} strokeWidth={3} />
            <g data-anim="pop"><Label x={i * 112 + 56} y={48} size={46} color={CYCLE[place % CYCLE.length]}>{digit}</Label></g>
            <g data-anim="fade">
              <Label x={i * 112 + 56} y={104} size={16}>{PLACES[place]}</Label>
              <Label x={i * 112 + 56} y={122} size={15} color={CHALK.yellow}>{digit * 10 ** place}</Label>
            </g>
          </g>
        );
      })}
    </Svg>
  );
}

/** A digit of `value` in the ones (0), tens (1), ... place. */
const digitAt = (value: number, place: number) => Math.floor(value / 10 ** place) % 10;

/** What is carried out of each place, for adding and for multiplying by one digit. */
export function carriesOf(a: number, b: number, op: '+' | '×', places: number): number[] {
  const carries: number[] = [];
  let carry = 0;
  for (let place = 0; place < places; place++) {
    const sum = (op === '+' ? digitAt(a, place) + digitAt(b, place) : digitAt(a, place) * b) + carry;
    carry = Math.floor(sum / 10);
    carries.push(carry);
  }
  return carries;
}

/**
 * The borrowing of a subtraction, place by place from the ones: which digits of the top
 * number are crossed out, and what each becomes.
 */
export function borrowsOf(a: number, b: number, places: number): { place: number; value: number }[][] {
  const top = Array.from({ length: places }, (_, place) => digitAt(a, place));
  return top.map((_, place) => {
    if (top[place]! >= digitAt(b, place)) return [];
    let lender = place + 1;
    while (lender < places && top[lender] === 0) lender++;
    if (lender >= places) return [];
    const changed = new Set<number>();
    for (let k = lender; k > place; k--) {
      top[k]! -= 1;
      top[k - 1]! += 10;
      changed.add(k).add(k - 1);
    }
    return [...changed].map((k) => ({ place: k, value: top[k]! }));
  });
}

export function ColumnMath({ v }: VisualProps<'column_math'>) {
  const result = v.op === '+' ? v.a + v.b : v.op === '-' ? v.a - v.b : v.a * v.b;
  const width = Math.max(String(result).length, String(v.a).length, String(v.b).length);
  // Carried and borrowed digits are computed here rather than taken from the AI.
  const carries = v.op === '+' ? carriesOf(v.a, v.b, '+', String(Math.max(v.a, v.b)).length)
    : v.op === '×' && v.b < 10 && v.a >= 10 ? carriesOf(v.a, v.b, '×', String(v.a).length - 1) : [];
  const borrows = v.op === '-' ? borrowsOf(v.a, v.b, width) : [];
  // Partial products for multiplication by a multi digit number.
  const partials = v.op === '×' && v.b >= 10 ? String(v.b).split('').reverse().map((digit, place) => v.a * Number(digit) * 10 ** place) : [];
  const cell = 34;
  const w = (width + 2) * cell;
  const rows: { text: string; sign?: string; color: string; y: number }[] = [
    { text: String(v.a), color: CHALK.white, y: 48 },
    { text: String(v.b), sign: v.op, color: CHALK.white, y: 86 },
    ...partials.map((p, i) => ({ text: String(p), color: CHALK.blue, y: 132 + i * 36 })),
  ];
  const resultY = partials.length ? 140 + partials.length * 36 : 134;
  const digits = (value: string, y: number, color: string) => value.padStart(width, ' ').split('').map((char, i) => (
    <Label key={i} x={(i + 1.5) * cell} y={y} size={30} color={color}>{char === ' ' ? '' : char}</Label>
  ));
  /** The middle of the column for a place. */
  const column = (place: number) => (width - place + 0.5) * cell;
  const marked: number[] = Array(width).fill(0);
  return (
    <Svg w={w} h={resultY + 26} label={`${v.a} ${v.op} ${v.b} equals ${result}`} max={w * 1.2}>
      {rows.map((row, i) => (
        <g key={i} data-anim="write">
          {row.sign && <Label x={cell / 2} y={row.y} size={28} color={CHALK.yellow}>{row.sign}</Label>}
          {digits(row.text, row.y, row.color)}
        </g>
      ))}
      <path data-anim="draw" d={`M6 108 L${w - 6} 108`} stroke={CHALK.white} strokeWidth={3} />
      {partials.length > 0 && <path data-anim="draw" d={`M6 ${resultY - 24} L${w - 6} ${resultY - 24}`} stroke={CHALK.white} strokeWidth={3} />}
      {/* Worked from the ones column leftwards: the column lights up, borrows, gives its digit, then carries. */}
      {String(result).split('').reverse().map((char, place) => (
        <g key={place}>
          <rect data-anim="flash" opacity={0} x={column(place) - cell / 2} y={32} width={cell} height={resultY - 14} rx={8} fill={CHALK.yellow} />
          {borrows[place]?.map((change) => {
            const x = column(change.place);
            const again = marked[change.place]!++ > 0;
            const struck = again ? 21 : 48;
            const size = again ? 8 : 12;
            return (
              <g key={change.place} data-borrow={change.place}>
                <path data-anim="draw" d={`M${x - size} ${struck + size * 0.8} L${x + size} ${struck - size * 0.8}`} stroke={CHALK.pink} strokeWidth={3} strokeLinecap="round" />
                <g data-anim="count"><Label x={x} y={again ? 4 : 21} size={16} color={CHALK.pink}>{change.value}</Label></g>
              </g>
            );
          })}
          <g data-anim="count"><Label x={column(place)} y={resultY} size={32} color={CHALK.yellow} weight={700}>{char}</Label></g>
          {carries[place] ? <g data-anim="move" data-dx={cell} data-dy={resultY - 16}><Label x={column(place + 1)} y={16} size={16} color={CHALK.pink}>{carries[place]}</Label></g> : null}
        </g>
      ))}
    </Svg>
  );
}

export function BarChart({ v }: VisualProps<'bar_chart'>) {
  const top = Math.max(1, ...v.bars.map((b) => b.value));
  const w = v.bars.length * 82 + 20;
  return (
    <Svg w={w} h={230} label={`${v.title}: ${v.bars.map((b) => `${b.label} ${b.value}`).join(', ')}`} max={w * 1.15}>
      <Label x={w / 2} y={12} size={17} color={CHALK.yellow}>{v.title}</Label>
      <path data-anim="draw" d={`M10 190 L${w - 8} 190`} stroke={CHALK.white} strokeWidth={3} />
      {v.bars.map((bar, i) => {
        const height = (bar.value / top) * 135;
        return (
          <g key={i}>
            <rect data-anim="fill" data-axis="y" data-origin={`${i * 82 + 51} 188`} x={i * 82 + 28} y={188 - height} width={46} height={height} rx={4} fill={CYCLE[i % CYCLE.length]} opacity={0.85} />
            <g data-anim="fade"><Label x={i * 82 + 51} y={176 - height} size={15}>{bar.value}</Label></g>
            <g data-anim="fade"><Label x={i * 82 + 51} y={208} size={15}>{bar.label}</Label></g>
          </g>
        );
      })}
    </Svg>
  );
}

/** Wraps a short label onto at most three lines. */
export function wrap(text: string, width = 13): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && `${last} ${word}`.length <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines.length > 3 ? [...lines.slice(0, 2), `${lines.slice(2).join(' ').slice(0, width - 1)}…`] : lines;
}

export function Flow({ v, element }: VisualProps<'flow'>) {
  const n = v.nodes.length;
  const boxW = 128;
  const boxH = 86;
  let w: number;
  let h: number;
  let positions: [number, number][];
  if (v.layout === 'chain') {
    const perRow = Math.min(n, 4);
    w = perRow * (boxW + 48);
    h = Math.ceil(n / perRow) * (boxH + 44) + 8;
    positions = v.nodes.map((_, i) => [(i % perRow) * (boxW + 48) + (boxW + 48) / 2, Math.floor(i / perRow) * (boxH + 44) + boxH / 2 + 6]);
  } else {
    const radius = n > 5 ? 190 : 155;
    w = radius * 2 + boxW + 20;
    const ring = v.layout === 'hub' ? n - 1 : n;
    h = radius * 1.7 + boxH + 20;
    positions = v.nodes.map((_, i) => {
      if (v.layout === 'hub' && i === 0) return [w / 2, h / 2];
      const k = v.layout === 'hub' ? i - 1 : i;
      const angle = -Math.PI / 2 + (k / Math.max(1, ring)) * Math.PI * 2;
      return [w / 2 + radius * Math.cos(angle), h / 2 + radius * 0.85 * Math.sin(angle)];
    });
  }
  const index = new Map(v.nodes.map((node, i) => [node.id, i]));
  const arrows = v.arrows.length ? v.arrows : v.layout === 'hub'
    ? v.nodes.slice(1).map((node) => ({ from: v.nodes[0].id, to: node.id, label: undefined }))
    : v.nodes.slice(0, v.layout === 'cycle' ? n : n - 1).map((node, i) => ({ from: node.id, to: v.nodes[(i + 1) % n].id, label: undefined }));
  const box = (node: (typeof v.nodes)[number], i: number) => {
    const [x, y] = positions[i];
    const lines = wrap(node.label);
    const active = element.highlight?.part === node.id;
    return (
      <g key={node.id} data-hl={active ? element.highlight!.step : undefined}>
        <g data-anim="pop">
          <rect x={x - boxW / 2} y={y - boxH / 2} width={boxW} height={boxH} rx={16} fill="var(--board-deep)" stroke={active ? CHALK.yellow : CHALK.white} strokeWidth={active ? 5 : 2} />
          {node.icon && <Emoji x={x} y={y - 18} size={28} char={iconChar(node.icon)} />}
          {lines.map((line, k) => <Label key={k} x={x} y={y + (node.icon ? 12 : 0) + (k - (lines.length - 1) / 2) * 16} size={14}>{line}</Label>)}
        </g>
      </g>
    );
  };
  const link = (arrow: (typeof arrows)[number], i: number) => {
    const [x1, y1] = positions[index.get(arrow.from)!];
    const [x2, y2] = positions[index.get(arrow.to)!];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const length = Math.hypot(dx, dy) || 1;
    // Start and end at the box edges.
    const trim = Math.min(Math.abs((boxW / 2 + 6) / (dx / length || 1e-6)), Math.abs((boxH / 2 + 6) / (dy / length || 1e-6)));
    const [ux, uy] = [dx / length, dy / length];
    const sx = x1 + ux * trim;
    const sy = y1 + uy * trim;
    const ex = x2 - ux * trim;
    const ey = y2 - uy * trim;
    const head = [[3, 0], [-11, -7], [-11, 7]].map(([along, side]) => `${(ex + ux * along! - uy * side!).toFixed(1)},${(ey + uy * along! + ux * side!).toFixed(1)}`).join(' ');
    return (
      <g key={`arrow-${i}`} data-arrow={`${arrow.from}-${arrow.to}`}>
        <path data-anim="draw" d={`M${sx} ${sy} L${ex} ${ey}`} stroke={CHALK.blue} strokeWidth={3} strokeLinecap="round" />
        <g data-anim="fade">
          <polygon points={head} fill={CHALK.blue} />
          <TravelDot x1={sx} y1={sy} x2={ex - ux * 8} y2={ey - uy * 8} delay={i * 0.35} />
          {arrow.label && <Label x={(sx + ex) / 2} y={(sy + ey) / 2 - 9} size={14} color={CHALK.yellow}>{arrow.label}</Label>}
        </g>
      </g>
    );
  };
  /** An arrow is drawn once both of the boxes it joins are there. */
  const reaches = (arrow: (typeof arrows)[number]) => Math.max(index.get(arrow.from)!, index.get(arrow.to)!);
  return (
    <div className="flex w-full flex-col items-center gap-1">
      {v.title && <div className="text-lg" style={{ color: CHALK.yellow }}>{v.title}</div>}
      <Svg w={w} h={h} label={`${v.title ?? 'Diagram'}: ${arrows.map((a) => `${v.nodes[index.get(a.from)!].label} to ${v.nodes[index.get(a.to)!].label}`).join('; ')}`} max={w * 1.1}>
        {v.nodes.map((node, n) => [box(node, n), ...arrows.map((arrow, i) => (reaches(arrow) === n ? link(arrow, i) : null))])}
      </Svg>
    </div>
  );
}

/** Part of a diagram that can be pointed at. */
function Part({ name, element, children }: { name: string; element: VisualProps<'plant'>['element']; children: React.ReactNode }) {
  const part = element.highlight?.part?.toLowerCase();
  const active = part === name || part === `${name}s` || `${part}s` === name;
  return (
    <g data-hl={active ? element.highlight!.step : undefined} data-part={name} data-anchor={`${element.id}:part:${name}`} data-anchor-kind="part" data-active={active || undefined} opacity={part && !active ? 0.4 : 1}>
      {children}
    </g>
  );
}

const Tag = ({ x, y, text, active }: { x: number; y: number; text: string; active?: boolean }) => (
  <g data-anim="fade"><Label x={x} y={y} size={active ? 19 : 15} color={active ? CHALK.yellow : CHALK.white} weight={active ? 700 : 400}>{text}</Label></g>
);

export function Plant({ v, element }: VisualProps<'plant'>) {
  const part = element.highlight?.part?.toLowerCase() ?? '';
  const is = (name: string) => part.startsWith(name) || (part && name.startsWith(part));
  return (
    <Svg w={420} h={330} label="A plant with roots, stem, leaves, flower and fruit" max={460}>
      <path data-anim="draw" d="M60 250 Q210 238 360 250" fill="none" stroke={CHALK.orange} strokeWidth={4} />
      <Part name="root" element={element}>
        <path data-anim="draw" d="M210 250 L210 300 M210 262 Q180 270 170 296 M210 266 Q240 276 252 304 M190 276 Q184 292 188 308" fill="none" stroke={CHALK.orange} strokeWidth={4} strokeLinecap="round" />
        <Tag x={132} y={300} text="root" active={Boolean(is('root'))} />
      </Part>
      <Part name="stem" element={element}>
        <path data-anim="draw" d="M210 250 Q204 180 212 96" fill="none" stroke={CHALK.green} strokeWidth={9} strokeLinecap="round" />
        <Tag x={244} y={226} text="stem" active={Boolean(is('stem'))} />
      </Part>
      <Part name="leaf" element={element}>
        <g className="board-sway" style={{ transformOrigin: '208px 190px' }}>
          <path data-anim="draw" d="M208 190 Q150 130 112 176 Q150 222 208 190 M208 190 L136 176" fill="none" stroke={CHALK.green} strokeWidth={4} strokeLinejoin="round" />
        </g>
        <g className="board-sway" style={{ transformOrigin: '210px 150px', animationDelay: '-1.6s' }}>
          <path data-anim="draw" d="M210 150 Q268 92 306 136 Q268 182 210 150 M210 150 L284 136" fill="none" stroke={CHALK.green} strokeWidth={4} strokeLinejoin="round" />
        </g>
        <Tag x={112} y={212} text="leaf" active={Boolean(is('leaf'))} />
      </Part>
      <Part name="flower" element={element}>
        <g data-anim="pop">
          {Array.from({ length: 6 }, (_, i) => <ellipse key={i} cx={212} cy={50} rx={11} ry={24} fill={CHALK.pink} opacity={0.85} transform={`rotate(${i * 60} 212 74)`} />)}
          <circle cx={212} cy={74} r={14} fill={CHALK.yellow} />
        </g>
        <Tag x={282} y={62} text="flower" active={Boolean(is('flower'))} />
      </Part>
      <Part name="fruit" element={element}>
        <g data-anim="pop"><circle cx={172} cy={122} r={13} fill={CHALK.orange} /><path d="M172 109 Q186 112 208 128" fill="none" stroke={CHALK.green} strokeWidth={3} /></g>
        <Tag x={126} y={112} text="fruit" active={Boolean(is('fruit'))} />
      </Part>
      {v.sunlight && (
        <Part name="sunlight" element={element}>
          <g data-anim="pop"><g className="board-beat"><Emoji x={46} y={46} size={50} char={iconChar('sun')} /></g></g>
          <g data-anim="fade"><path className="board-flow" d="M74 66 L118 142 M82 52 L196 86" fill="none" stroke={CHALK.yellow} strokeWidth={3} strokeDasharray="8 8" /></g>
          <Tag x={52} y={92} text="sunlight" active={Boolean(is('sun'))} />
        </Part>
      )}
      {v.water && (
        <Part name="water" element={element}>
          <g data-anim="pop"><Emoji x={338} y={286} size={32} char={iconChar('drop')} /></g>
          <g data-anim="fade"><path className="board-flow" d="M318 286 L262 292 M214 262 L210 202" fill="none" stroke={CHALK.blue} strokeWidth={4} strokeDasharray="8 8" /></g>
          <Tag x={372} y={312} text="water" active={Boolean(is('water'))} />
        </Part>
      )}
      {v.air && (
        <Part name="air" element={element}>
          <g data-anim="pop"><Emoji x={382} y={118} size={36} char={iconChar('wind')} /></g>
          <g data-anim="fade"><path className="board-flow" d="M358 124 L312 134" fill="none" stroke={CHALK.white} strokeWidth={3} strokeDasharray="8 8" /></g>
          <Tag x={382} y={156} text="air" active={Boolean(is('air'))} />
        </Part>
      )}
    </Svg>
  );
}

export function WaterCycle({ element }: VisualProps<'water_cycle'>) {
  const part = element.highlight?.part?.toLowerCase() ?? '';
  return (
    <Svg w={480} h={320} label="The water cycle: evaporation, condensation, precipitation and collection" max={520}>
      <g data-anim="pop"><g className="board-beat"><Emoji x={52} y={48} size={52} char={iconChar('sun')} /></g></g>
      <Part name="collection" element={element}>
        <path data-anim="draw" d="M20 270 Q50 254 80 270 T140 270 T200 270 M30 292 Q60 276 90 292 T150 292 T210 292" fill="none" stroke={CHALK.blue} strokeWidth={4} strokeLinecap="round" />
        <path data-anim="draw" d="M230 282 L300 190 L350 238 L400 160 L466 282 Z" fill="none" stroke={CHALK.orange} strokeWidth={4} strokeLinejoin="round" />
        <Tag x={120} y={312} text="collection" active={part === 'collection'} />
      </Part>
      <Part name="evaporation" element={element}>
        <g data-anim="fade"><path className="board-flow" d="M70 248 q-16 -22 0 -44 t0 -44 M120 248 q-16 -22 0 -44 t0 -44 M170 248 q-16 -22 0 -44 t0 -44" fill="none" stroke={CHALK.white} strokeWidth={3} strokeDasharray="8 8" /></g>
        <Tag x={108} y={140} text="evaporation" active={part === 'evaporation'} />
      </Part>
      <Part name="condensation" element={element}>
        <g data-anim="pop"><g className="board-drift"><Emoji x={190} y={78} size={72} char={iconChar('cloud')} /><Emoji x={318} y={64} size={82} char={iconChar('cloud')} /></g></g>
        <Tag x={250} y={20} text="condensation" active={part === 'condensation'} />
      </Part>
      <Part name="precipitation" element={element}>
        <g className="board-rain">
          <path data-anim="draw" d="M310 108 l-10 26 M340 108 l-10 26 M370 108 l-10 26 M324 140 l-10 26 M354 140 l-10 26" fill="none" stroke={CHALK.blue} strokeWidth={4} strokeLinecap="round" />
        </g>
        <Tag x={428} y={122} text="precipitation" active={part === 'precipitation'} />
      </Part>
    </Svg>
  );
}

export function Body({ element }: VisualProps<'body'>) {
  const part = element.highlight?.part?.toLowerCase() ?? '';
  const on = (name: string) => part === name || `${part}s` === name;
  const tag = (name: string, x: number, y: number, tx: number, ty: number) => (
    <g>
      <path data-anim="draw" d={`M${x} ${y} L${tx + (tx < 150 ? 34 : -34)} ${ty}`} stroke={on(name) ? CHALK.yellow : CHALK.white} strokeWidth={on(name) ? 3 : 1} opacity={0.8} />
      <Tag x={tx} y={ty} text={name} active={on(name)} />
    </g>
  );
  const organ = (name: string, children: React.ReactNode) => <Part name={name} element={element}>{children}</Part>;
  return (
    <Svg w={360} h={400} label="Outline of a child's body with parts named" max={380}>
      <path data-anim="draw" d="M180 20 a42 42 0 1 1 -0.1 0 M156 100 L132 118 L92 210 M204 100 L228 118 L268 210 M132 118 L142 240 L136 372 M228 118 L218 240 L224 372 M180 262 L168 372 M180 262 L192 372" fill="none" stroke={CHALK.white} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      {organ('brain', <>{<g data-anim="pop"><Emoji x={180} y={36} size={24} char={iconChar('brain')} /></g>}{tag('brain', 192, 32, 300, 22)}</>)}
      {organ('eyes', <><g data-anim="pop"><circle cx={166} cy={58} r={5} fill={CHALK.blue} /><circle cx={194} cy={58} r={5} fill={CHALK.blue} /></g>{tag('eyes', 160, 58, 66, 38)}</>)}
      {organ('ears', <><path data-anim="draw" d="M138 54 q-14 8 0 22 M222 54 q14 8 0 22" fill="none" stroke={CHALK.orange} strokeWidth={4} />{tag('ears', 230, 64, 306, 62)}</>)}
      {organ('nose', <><path data-anim="draw" d="M180 62 L174 76 L182 76" fill="none" stroke={CHALK.pink} strokeWidth={3} />{tag('nose', 172, 72, 58, 72)}</>)}
      {organ('mouth', <><path data-anim="draw" d="M165 86 q15 12 30 0" fill="none" stroke={CHALK.pink} strokeWidth={4} />{tag('mouth', 196, 88, 304, 98)}</>)}
      {organ('lungs', <><g data-anim="pop"><g className="board-breathe"><Emoji x={180} y={134} size={42} char={iconChar('lungs')} /></g></g>{tag('lungs', 158, 130, 52, 128)}</>)}
      {organ('heart', <><g data-anim="pop"><g className="board-beat"><Emoji x={194} y={164} size={22} char={iconChar('heart')} /></g></g>{tag('heart', 206, 164, 308, 150)}</>)}
      {organ('stomach', <><path data-anim="draw" d="M176 188 q30 -6 22 22 q-10 24 -34 10 q18 -4 12 -32" fill={CHALK.orange} fillOpacity={0.5} stroke={CHALK.orange} strokeWidth={3} />{tag('stomach', 166, 206, 50, 232)}</>)}
      {organ('hands', <><g data-anim="pop"><circle cx={90} cy={214} r={10} fill={CHALK.green} /><circle cx={270} cy={214} r={10} fill={CHALK.green} /></g>{tag('hands', 278, 218, 322, 260)}</>)}
      {organ('legs', <><path data-anim="draw" d="M155 270 L150 360 M205 270 L210 360" stroke={CHALK.green} strokeWidth={3} strokeDasharray="6 6" />{tag('legs', 212, 330, 304, 346)}</>)}
    </Svg>
  );
}

export function Animal({ v }: VisualProps<'animal'>) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-4">
      <Svg w={140} h={140} label={v.name} max={160}>
        <g data-anim="pop"><g className="board-bob"><Emoji x={70} y={58} size={80} char={iconChar(v.icon)} /></g></g>
        <g data-anim="fade"><Label x={70} y={124} size={22} color={CHALK.yellow}>{v.name}</Label></g>
      </Svg>
      {v.facts.length > 0 && (
        <ul className="space-y-1 text-lg">{v.facts.map((fact) => <li key={fact} data-anim="write">{fact}</li>)}</ul>
      )}
    </div>
  );
}

export function IconRow({ v }: VisualProps<'icon_row'>) {
  const w = v.items.length * 118;
  return (
    <Svg w={w} h={112} label={v.items.map((i) => i.label).join(', ')} max={w * 1.2}>
      {v.items.map((item, i) => (
        <g key={i}>
          <g data-anim="drop"><Emoji x={i * 118 + 59} y={42} size={54} char={iconChar(item.icon)} /></g>
          <g data-anim="fade"><Label x={i * 118 + 59} y={94} size={16}>{item.label}</Label></g>
        </g>
      ))}
    </Svg>
  );
}

export function Note({ v }: VisualProps<'note'>) {
  return v.style === 'heading'
    ? <div data-anim="write" className="px-2 text-3xl font-bold sm:text-4xl" style={{ color: CHALK.yellow }}>{chalkText(v.text)}</div>
    : <div data-anim="write" className="max-w-prose whitespace-pre-wrap px-2 text-2xl">{chalkText(v.text)}</div>;
}

