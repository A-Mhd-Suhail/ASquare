import { ICONS } from '@/lib/scene/icons';
import { Box, CHALK, CYCLE, Dashed, Dot, Fade, Line, Move, Pic, Pop, Text, Turn, type Draw } from './kit';

const CELL = 46;
const spot = (i: number, columns: number) => ({ x: 24 + (i % columns) * CELL, y: 30 + Math.floor(i / columns) * 62 });
const numbered = (i: number, columns: number, value: number) => (
  <g key={i} data-anim="count"><Dot x={spot(i, columns).x} y={spot(i, columns).y + 30} r={11} color="var(--board-deep)" /><text x={spot(i, columns).x} y={spot(i, columns).y + 31} fontSize={15} fill={CHALK.yellow} textAnchor="middle" dominantBaseline="middle">{value}</text></g>
);
const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);

/** Some objects, more walk in, then every one is counted. */
export const join: Draw = ({ params }) => {
  const [a, b] = params.numbers!;
  const total = a + b;
  const columns = Math.min(10, total);
  const w = Math.max(240, columns * CELL + 4);
  const rows = Math.ceil(total / columns);
  const h = rows * 62 + 70;
  const item = (i: number) => <Pic x={spot(i, columns).x} y={spot(i, columns).y} art={ICONS.apple} />;
  return {
    w, h,
    parts: [
      <g key="a">{range(0, a).map((i) => <g key={i} data-anim="count">{item(i)}</g>)}</g>,
      <g key="b">{range(a, total).map((i) => <Move key={i} dx={w} dy={-6}>{item(i)}<circle cx={spot(i, columns).x} cy={spot(i, columns).y} r={21} fill="none" stroke={CHALK.green} strokeWidth={2} strokeDasharray="4 4" /></Move>)}</g>,
      <g key="c">{range(0, total).map((i) => numbered(i, columns, i + 1))}</g>,
      <g key="d" data-anim="write"><text x={w / 2} y={h - 18} fontSize={28} fill={CHALK.yellow} textAnchor="middle">{`${a} + ${b} = ${total}`}</text></g>,
    ],
  };
};

/** Some objects, some walk away, the ones left are counted. */
export const takeaway: Draw = ({ params, shown }) => {
  const [a, b] = params.numbers!;
  const left = a - b;
  const columns = Math.min(10, a);
  const w = Math.max(240, columns * CELL + 4);
  const rows = Math.ceil(a / columns);
  const away = rows * 62 + 40;
  // Those going stand in the same columns, so a long row never runs off the board.
  const awayRows = Math.max(1, Math.ceil(b / columns));
  const h = away + awayRows * 46 + 62;
  return {
    w, h,
    parts: [
      <g key="a">{range(0, a).map((i) => <g key={i} data-anim="count"><g opacity={shown > 1 && i >= left ? 0.18 : 1}><Pic x={spot(i, columns).x} y={spot(i, columns).y} art={ICONS.mango} /></g></g>)}</g>,
      <g key="b">
        <Dashed d={`M8 ${away - 22} H${w - 8}`} color={CHALK.pink} />
        {range(left, a).map((i) => { const k = i - left; const x = 24 + (k % columns) * CELL; const y = away + Math.floor(k / columns) * 46; return <Move key={i} dx={spot(i, columns).x - x} dy={spot(i, columns).y - y}><Pic x={x} y={y} art={ICONS.mango} /></Move>; })}
        <Text x={w - 10} y={away + awayRows * 46 - 14} anchor="end" color={CHALK.pink}>{`${b} go`}</Text>
      </g>,
      <g key="c">{range(0, left).map((i) => numbered(i, columns, i + 1))}</g>,
      <g key="d" data-anim="write"><text x={w / 2} y={h - 14} fontSize={28} fill={CHALK.yellow} textAnchor="middle">{`${a} - ${b} = ${left}`}</text></g>,
    ],
  };
};

/** One basket, then equal baskets, then the addition and the multiplication. */
export const groups: Draw = ({ params, en }) => {
  const [count, each] = params.numbers!;
  const w = Math.max(300, count * 104 + 8);
  const start = (w - count * 104) / 2 + 4;
  const basket = (g: number) => {
    const x = start + g * 104;
    return (
      <g key={g}>
        <Line d={`M${x + 4} 44 L${x + 14} 124 Q${x + 48} 140 ${x + 82} 124 L${x + 92} 44`} color={CYCLE[g % CYCLE.length]} />
        {range(0, each).map((i) => <g key={i} data-anim="count"><Pic x={x + 32 + (i % 2) * 32} y={108 - Math.floor(i / 2) * 29} size={25} art={ICONS.mango} /></g>)}
        <Text x={x + 48} y={150} size={16} color={CYCLE[g % CYCLE.length]}>{each}</Text>
      </g>
    );
  };
  const total = count * each;
  return {
    w, h: 252,
    parts: [
      <g key="one">{basket(0)}</g>,
      <g key="all">{range(1, count).map(basket)}{en && <Text x={w / 2} y={16} color={CHALK.blue}>{`${count} equal groups of ${each}`}</Text>}</g>,
      <g key="sum" data-anim="write"><text x={w / 2} y={188} fontSize={24} fill={CHALK.white} textAnchor="middle">{`${Array(count).fill(each).join(' + ')} = ${total}`}</text></g>,
      <g key="times" data-anim="write"><text x={w / 2} y={232} fontSize={32} fill={CHALK.yellow} textAnchor="middle">{`${count} × ${each} = ${total}`}</text></g>,
    ],
  };
};

/** A rectangle on squared paper: walked around for perimeter, filled for area. */
export const grid: Draw = ({ params, styleId }) => {
  const [cols, rows] = params.numbers!;
  const s = cols > 7 || rows > 4 ? 30 : 40;
  const x = 60;
  const y = 30;
  const [x2, y2] = [x + cols * s, y + rows * s];
  const shape = <Box key="shape" x={x} y={y} w={cols * s} h={rows * s} r={1} />;
  const frame = { w: Math.max(360, x2 + 60), h: y2 + 74 };
  const total = (text: string) => <g key="total" data-anim="write"><text x={frame.w / 2} y={y2 + 52} fontSize={24} fill={CHALK.yellow} textAnchor="middle">{text}</text></g>;
  if (styleId === 'area') {
    return {
      ...frame,
      parts: [shape,
        <g key="fill">{range(0, rows * cols).map((i) => <g key={i} data-anim="count"><rect x={x + (i % cols) * s + 3} y={y + Math.floor(i / cols) * s + 3} width={s - 6} height={s - 6} rx={5} fill={CYCLE[Math.floor(i / cols) % CYCLE.length]} opacity={0.75} /></g>)}</g>,
        total(`${cols} × ${rows} = ${cols * rows} squares`)],
    };
  }
  return {
    ...frame,
    parts: [shape,
      <g key="walk">
        <Line d={`M${x} ${y} H${x2}`} color={CYCLE[0]} width={7} /><Line d={`M${x2} ${y} V${y2}`} color={CYCLE[1]} width={7} />
        <Line d={`M${x2} ${y2} H${x}`} color={CYCLE[2]} width={7} /><Line d={`M${x} ${y2} V${y}`} color={CYCLE[3]} width={7} />
        <Move dx={cols * s}><Pic x={x - 4} y={y - 12} size={22} art={ICONS.ant} /></Move>
        <Text x={(x + x2) / 2} y={y - 14}>{cols}</Text><Text x={x2 + 18} y={(y + y2) / 2}>{rows}</Text>
        <Text x={(x + x2) / 2} y={y2 + 18}>{cols}</Text><Text x={x - 18} y={(y + y2) / 2}>{rows}</Text>
      </g>,
      total(`${cols} + ${rows} + ${cols} + ${rows} = ${2 * (cols + rows)}`)],
  };
};

/** Unit cubes: one, a row, a layer, the stack. */
export const volume: Draw = ({ params }) => {
  const [l, d, tall] = params.numbers!;
  const cube = (i: number, j: number, k: number) => {
    const x = 150 + (i - j) * 34;
    const y = 130 + (i + j) * 17 - k * 36;
    return (
      <g key={`${i}${j}${k}`} data-anim="count" strokeWidth={2} stroke={CHALK.white}>
        <path d={`M${x} ${y} l34 17 l-34 17 l-34 -17 Z`} fill="#2f7a66" />
        <path d={`M${x - 34} ${y + 17} l34 17 v36 l-34 -17 Z`} fill="var(--board-deep)" />
        <path d={`M${x + 34} ${y + 17} l-34 17 v36 l34 -17 Z`} fill="#1d5a4b" />
      </g>
    );
  };
  const cells = (k: number, keep: (i: number, j: number) => boolean) => range(0, d).flatMap((j) => range(0, l).filter((i) => keep(i, j)).map((i) => cube(i, j, k)));
  return {
    w: 340, h: 300,
    parts: [
      <g key="one">{cube(0, 0, 0)}</g>,
      <g key="row">{cells(0, (i, j) => j === 0 && i > 0)}</g>,
      <g key="layer">{cells(0, (_, j) => j > 0)}</g>,
      <g key="stack">{range(1, tall).flatMap((k) => cells(k, () => true))}<g data-anim="write"><text x={170} y={280} fontSize={24} fill={CHALK.yellow} textAnchor="middle">{`${l} × ${d} × ${tall} = ${l * d * tall} cubes`}</text></g></g>,
    ],
  };
};

/** The second arm swings open to make each kind of angle. */
export const angles: Draw = ({ beats, en }) => {
  const one = (x: number, degrees: number, color: string, name?: string, y = 150) => {
    const at = (r: number) => `${(x + r * Math.cos((-degrees * Math.PI) / 180)).toFixed(1)} ${(y + r * Math.sin((-degrees * Math.PI) / 180)).toFixed(1)}`;
    return (
      <g>
        <Line d={`M${x} ${y} h70`} />
        <Turn x={x} y={y} by={degrees}><path d={`M${x} ${y} L${at(70)}`} stroke={color} strokeWidth={4} strokeLinecap="round" /></Turn>
        <Line d={degrees === 90 ? `M${x + 16} ${y} v-16 h-16` : `M${x + 24} ${y} A24 24 0 0 0 ${at(24)}`} color={color} />
        <Pop><Dot x={x} y={y} color={color} /></Pop>
        {name && en && <Text x={x + 20} y={y + 26} color={color}>{name}</Text>}
        {name && <Text x={x + 20} y={y + 46} size={15}>{`${degrees}°`}</Text>}
      </g>
    );
  };
  return {
    w: 520, h: 210,
    parts: [
      <g key="rays">{one(40, 30, CHALK.white)}</g>,
      <g key="acute">{one(150, 45, CHALK.green, beats[1].label)}</g>,
      <g key="right">{one(280, 90, CHALK.yellow, beats[2].label)}</g>,
      <g key="obtuse">{one(440, 135, CHALK.pink, beats[3].label)}</g>,
    ],
  };
};

/** The same flag slid, turned and flipped. */
export const transform: Draw = ({ beats, en }) => {
  const flag = (x: number, color: string, turn = '') => <path transform={`translate(${x} 100) ${turn}`} d="M-22 45 L-22 -45 L30 -25 L-22 -5" fill={color} fillOpacity={0.3} stroke={color} strokeWidth={4} strokeLinejoin="round" />;
  const name = (i: number, x: number) => en && <Text x={x} y={175} color={CYCLE[i % CYCLE.length]}>{beats[i].label ?? 'shape'}</Text>;
  return {
    w: 520, h: 190,
    parts: [
      <g key="shape"><Pop>{flag(50, CYCLE[0])}</Pop>{name(0, 50)}</g>,
      <g key="slide"><Move dx={-130}>{flag(180, CYCLE[1])}</Move><Dashed d="M80 40 H150" />{name(1, 180)}</g>,
      <g key="turn"><Turn x={310} y={100} by={-90}>{flag(310, CYCLE[2], 'rotate(90)')}</Turn>{name(2, 310)}</g>,
      <g key="flip"><Dashed d="M430 30 V170" color={CHALK.yellow} /><Pop>{flag(395, CYCLE[3])}</Pop><Move dx={-70}>{flag(465, CYCLE[3], 'scale(-1 1)')}</Move>{name(3, 465)}</g>,
    ],
  };
};

export const percent: Draw = ({ params }) => {
  const [value] = params.numbers!;
  const at = (i: number) => ({ x: 20 + Math.floor(i / 10) * 22, y: 20 + (i % 10) * 22 });
  return {
    w: 460, h: 260,
    parts: [
      <g key="grid"><Box x={18} y={18} w={222} h={222} r={2} /><Fade><path d={range(1, 10).map((i) => `M${18 + i * 22} 18 v222 M18 ${18 + i * 22} h222`).join(' ')} stroke={CHALK.white} strokeWidth={1} opacity={0.5} /></Fade></g>,
      <g key="shade">{range(0, Math.ceil(value / 10)).map((c) => <g key={c} data-anim="count">{range(c * 10, Math.min(value, c * 10 + 10)).map((i) => <rect key={i} x={at(i).x} y={at(i).y} width={18} height={18} rx={3} fill={CHALK.orange} />)}</g>)}</g>,
      <g key="write">
        {[`${value} out of 100`, `${value}%`, `${value}/100`, `${(value / 100).toFixed(2)}`].map((line, i) => <g key={line} data-anim="write"><text x={350} y={55 + i * 52} fontSize={i ? 30 : 20} fill={CYCLE[i]} textAnchor="middle">{line}</text></g>)}
      </g>,
    ],
  };
};
