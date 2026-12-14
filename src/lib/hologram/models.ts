/**
 * The 3D pictures. Each is plain points and lines worked out here, on the device: no AI, no files
 * to download. A lesson gets the picture its subject names, else one made from what is on the board,
 * else its own title standing in 3D.
 */
import type { Visual } from '../scene/schema';

export type V = [number, number, number];
export type Shape3 =
  | { kind: 'dots'; points: V[]; color: string; size?: number }
  | { kind: 'path'; points: V[]; color: string; width?: number; closed?: boolean }
  | { kind: 'ball'; at: V; r: number; color: string }
  | { kind: 'label'; at: V; text: string }
  /** Words standing in space; the screen turns them into dots. */
  | { kind: 'text'; text: string; at: V; height: number; color: string };
export interface Model { id: string; name: string; shapes(t: number): Shape3[] }

const CYAN = '#7fe7ff', BLUE = '#2f8fd8', GOLD = '#ffd45c', GREEN = '#6fe08c', PINK = '#ff7fa5', WHITE = '#e9fbff';
const TAU = Math.PI * 2;
const still = (id: string, name: string, shapes: Shape3[]): Model => ({ id, name, shapes: () => shapes });

const ring = (r: number, y = 0, n = 64, x = 0, z = 0): V[] => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * TAU), y, z + r * Math.sin((i / n) * TAU)]);
const onSphere = (lat: number, lon: number, r: number): V => [r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat), -r * Math.cos(lat) * Math.cos(lon)];
const sphereDots = (r: number, n: number): V[] => Array.from({ length: n }, (_, i) => onSphere(Math.asin(1 - (2 * (i + 0.5)) / n), i * 2.39996, r));
const sphereWires = (r: number, color: string): Shape3[] => [
  ...[-60, -30, 0, 30, 60].map((lat): Shape3 => ({ kind: 'path', color, closed: true, width: 0.6, points: Array.from({ length: 48 }, (_, i) => onSphere((lat * Math.PI) / 180, (i / 48) * TAU, r)) })),
  ...[0, 30, 60, 90, 120, 150].map((lon): Shape3 => ({ kind: 'path', color, closed: true, width: 0.6, points: Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * TAU, l = (lon * Math.PI) / 180; return [r * Math.cos(a) * Math.sin(l), r * Math.sin(a), -r * Math.cos(a) * Math.cos(l)] as V; }) })),
];

/** Very rough coastlines, as [latitude, longitude] corners: enough for a child to know the shapes. */
const LAND: [number, number][][] = [
  [[70, -165], [72, -120], [68, -80], [52, -55], [45, -65], [30, -81], [25, -81], [30, -90], [18, -95], [15, -85], [9, -78], [15, -92], [23, -107], [34, -120], [48, -125], [58, -140], [55, -162]],
  [[60, -45], [70, -52], [82, -60], [83, -30], [70, -22]],
  [[12, -72], [10, -60], [0, -50], [-7, -35], [-23, -42], [-35, -57], [-55, -70], [-45, -74], [-18, -70], [-5, -81], [8, -77]],
  [[36, -6], [37, 10], [31, 32], [12, 44], [10, 51], [-5, 40], [-26, 33], [-35, 20], [-18, 12], [-5, 12], [4, 9], [5, -5], [15, -17], [28, -13]],
  [[36, -9], [44, -1], [49, -5], [58, 6], [71, 28], [69, 45], [73, 80], [76, 105], [70, 140], [66, 190], [60, 163], [52, 141], [43, 132], [35, 128], [30, 122], [22, 114], [10, 107], [1, 104], [9, 98], [22, 92], [16, 81], [8, 77], [20, 72], [25, 62], [25, 57], [13, 45], [30, 34], [37, 36], [41, 29], [38, 23], [45, 13], [43, 3], [36, -5]],
  [[50, -5], [58, -6], [58, -2], [51, 2]],
  [[-12, 131], [-11, 142], [-24, 153], [-38, 146], [-32, 133], [-35, 117], [-22, 114], [-14, 126]],
  [[31, 131], [35, 140], [43, 145], [45, 141], [36, 133]],
  [[-2, 100], [5, 96], [-6, 106], [-8, 115], [4, 118], [-3, 135], [-9, 147], [-2, 150], [1, 118]],
];
function isLand(lat: number, lon: number): boolean {
  if (lat < -70) return true;
  return LAND.some((corners) => {
    let inside = false;
    for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
      const [ay, ax] = corners[i], [by, bx] = corners[j];
      // Longitudes past 180 carry Asia's eastern tip round the back.
      const x = lon < -169 && bx > 100 ? lon + 360 : lon;
      if (ay > lat !== by > lat && x < ((bx - ax) * (lat - ay)) / (by - ay) + ax) inside = !inside;
    }
    return inside;
  });
}

function earth(): Model {
  const land: V[] = [], sea: V[] = [];
  const degrees = 180 / Math.PI;
  for (let i = 0, n = 4200; i < n; i++) {
    const lat = Math.asin(1 - (2 * (i + 0.5)) / n), lon = ((i * 2.39996) % TAU) - Math.PI;
    if (isLand(lat * degrees, lon * degrees)) land.push(onSphere(lat, lon, 1));
    else if (i % 3 === 0) sea.push(onSphere(lat, lon, 1));
  }
  return {
    id: 'earth', name: 'Earth',
    shapes: (t) => {
      const turn = (points: V[]) => points.map(([x, y, z]): V => [x * Math.cos(t * 0.25) - z * Math.sin(t * 0.25), y, z * Math.cos(t * 0.25) + x * Math.sin(t * 0.25)]);
      return [
        { kind: 'dots', points: turn(sea), color: BLUE, size: 1.4 },
        { kind: 'dots', points: turn(land), color: GREEN, size: 2.2 },
        { kind: 'path', points: ring(1.25), color: CYAN, closed: true, width: 0.6 },
      ];
    },
  };
}

const PLANETS: [string, number, number, string][] = [
  ['Mercury', 0.28, 0.03, '#c9b6a2'], ['Venus', 0.4, 0.045, '#f0c27a'], ['Earth', 0.53, 0.05, '#5ab4ff'], ['Mars', 0.66, 0.04, '#ff7a55'],
  ['Jupiter', 0.85, 0.11, '#e8b98a'], ['Saturn', 1.06, 0.09, '#f3dc9a'], ['Uranus', 1.25, 0.065, '#9fe8e4'], ['Neptune', 1.42, 0.062, '#7c9cff'],
];
const solarSystem = (): Model => ({
  id: 'solar-system', name: 'The Solar System',
  shapes: (t) => [
    { kind: 'ball', at: [0, 0, 0], r: 0.17, color: GOLD },
    { kind: 'label', at: [0, 0.24, 0], text: 'Sun' },
    ...PLANETS.flatMap(([name, orbit, r, color], i): Shape3[] => {
      const a = i * 2.1 + (t * 0.35) / Math.sqrt(orbit * orbit * orbit);
      const at: V = [orbit * Math.cos(a), 0, orbit * Math.sin(a)];
      return [
        { kind: 'path', points: ring(orbit), color: '#3d7f9c', closed: true, width: 0.5 },
        { kind: 'ball', at, r, color },
        { kind: 'label', at: [at[0], r + 0.06, at[2]], text: name },
        ...(name === 'Saturn' ? [{ kind: 'path', points: ring(r * 1.9, 0, 32, at[0], at[2]), color, closed: true } as Shape3] : []),
      ];
    }),
  ],
});

const moon = (): Model => {
  const rock = sphereDots(0.7, 1400);
  const craters: [number, number, number][] = [[0.4, 0.3, 0.18], [-0.2, -0.5, 0.14], [0.1, 1.4, 0.2], [-0.6, 2.6, 0.16], [0.7, -1.8, 0.12]];
  return {
    id: 'moon', name: 'The Moon going round the Earth',
    shapes: (t) => {
      const a = t * 0.4, at: V = [1.25 * Math.cos(a), 0, 1.25 * Math.sin(a)];
      return [
        { kind: 'dots', points: rock, color: '#dfe6ea', size: 1.6 },
        ...craters.map(([lat, lon, r]): Shape3 => ({ kind: 'path', color: '#8ea2ab', closed: true, points: Array.from({ length: 20 }, (_, i) => onSphere(lat + r * Math.sin((i / 20) * TAU), lon + r * Math.cos((i / 20) * TAU), 0.71)) })),
        { kind: 'path', points: ring(1.25), color: '#3d7f9c', closed: true, width: 0.5 },
        { kind: 'ball', at, r: 0.12, color: '#5ab4ff' },
        { kind: 'label', at: [at[0], 0.2, at[2]], text: 'Earth' },
        { kind: 'label', at: [0, 0.85, 0], text: 'Moon' },
      ];
    },
  };
};

/** A flat outline given thickness, so it can be turned round. */
function prism(id: string, name: string, outline: [number, number][], depth: number, color: string, labels: Shape3[] = []): Model {
  const front = outline.map(([x, y]): V => [x, y, -depth]), back = outline.map(([x, y]): V => [x, y, depth]);
  return still(id, name, [
    { kind: 'path', points: front, color, closed: true, width: 2.5 },
    { kind: 'path', points: back, color: BLUE, closed: true, width: 2 },
    ...(outline.length <= 12 ? outline.map((_, i): Shape3 => ({ kind: 'path', points: [front[i], back[i]], color: CYAN, width: 1.2 })) : []),
    { kind: 'dots', points: [...front, ...back], color: WHITE, size: 2.5 },
    ...labels,
  ]);
}
const around = (n: number, r: number, from = Math.PI / 2, rx = r): [number, number][] => Array.from({ length: n }, (_, i) => [rx * Math.cos(from + (i / n) * TAU), r * Math.sin(from + (i / n) * TAU)]);
const OUTLINES: Record<string, [number, number][]> = {
  circle: around(48, 0.9), oval: around(48, 0.65, 0, 1), triangle: around(3, 1), square: around(4, 1, Math.PI / 4),
  rectangle: [[1.1, 0.65], [-1.1, 0.65], [-1.1, -0.65], [1.1, -0.65]], pentagon: around(5, 0.95), hexagon: around(6, 0.95),
  rhombus: [[0, 1], [-0.65, 0], [0, -1], [0.65, 0]],
  star: around(10, 1).map(([x, y], i) => (i % 2 ? [x * 0.45, y * 0.45] : [x, y])),
  semicircle: [...Array.from({ length: 25 }, (_, i): [number, number] => [Math.cos((i / 24) * Math.PI), Math.sin((i / 24) * Math.PI) - 0.45])],
};
const flatShape = (shape: string) => prism(`shape-${shape}`, shape[0].toUpperCase() + shape.slice(1), OUTLINES[shape] ?? OUTLINES.square, 0.3, GOLD);

const box = (id: string, name: string, w: number, h: number, d: number) => prism(id, name, [[w, h], [-w, h], [-w, -h], [w, -h]], d, GOLD);
const cone = (id: string, name: string, sides: number, r: number): Model => {
  const base = ring(r, -0.7, sides), tip: V = [0, 0.85, 0];
  return still(id, name, [
    { kind: 'path', points: base, color: GOLD, closed: true, width: 2.5 },
    ...base.filter((_, i) => sides <= 8 || i % (sides / 16) === 0).map((p): Shape3 => ({ kind: 'path', points: [p, tip], color: CYAN, width: 1.2 })),
    { kind: 'dots', points: [...base, tip], color: WHITE, size: 2.5 },
  ]);
};
const cylinder = () => {
  const top = ring(0.65, 0.75, 48), bottom = ring(0.65, -0.75, 48);
  return still('cylinder', 'Cylinder', [
    { kind: 'path', points: top, color: GOLD, closed: true, width: 2.5 },
    { kind: 'path', points: bottom, color: GOLD, closed: true, width: 2.5 },
    ...top.flatMap((p, i): Shape3[] => (i % 4 ? [] : [{ kind: 'path', points: [p, bottom[i]], color: CYAN, width: 1.2 }])),
  ]);
};
const sphere = () => still('sphere', 'Sphere', [...sphereWires(1, CYAN), { kind: 'dots', points: sphereDots(1, 500), color: BLUE, size: 1.5 }]);

const atom = (): Model => ({
  id: 'atom', name: 'An atom',
  shapes: (t) => [
    { kind: 'ball', at: [0, 0, 0], r: 0.2, color: PINK },
    { kind: 'label', at: [0, 0.3, 0], text: 'Nucleus' },
    ...[0, 1, 2].flatMap((k): Shape3[] => {
      const tilt = (k * Math.PI) / 3;
      const at = (a: number): V => [Math.cos(a) * Math.cos(tilt), Math.cos(a) * Math.sin(tilt), Math.sin(a)];
      return [
        { kind: 'path', points: Array.from({ length: 64 }, (_, i) => at((i / 64) * TAU)), color: BLUE, closed: true },
        { kind: 'ball', at: at(t * 1.8 + k * 2), r: 0.07, color: CYAN },
        ...(k === 0 ? [{ kind: 'label', at: at(t * 1.8).map((n, i) => (i === 1 ? n + 0.14 : n)) as V, text: 'Electron' } as Shape3] : []),
      ];
    }),
  ],
});
const waterMolecule = () => still('water-molecule', 'A water molecule', [
  { kind: 'path', points: [[-0.75, -0.45, 0], [0, 0.1, 0], [0.75, -0.45, 0]], color: WHITE, width: 8 },
  { kind: 'ball', at: [0, 0.1, 0], r: 0.45, color: PINK }, { kind: 'ball', at: [-0.75, -0.45, 0], r: 0.3, color: CYAN }, { kind: 'ball', at: [0.75, -0.45, 0], r: 0.3, color: CYAN },
  { kind: 'label', at: [0, 0.7, 0], text: 'Oxygen' }, { kind: 'label', at: [-0.75, -0.9, 0], text: 'Hydrogen' }, { kind: 'label', at: [0.75, -0.9, 0], text: 'Hydrogen' },
]);

const plant = (): Model => {
  const leaf = (y: number, turn: number): Shape3 => {
    const side = Array.from({ length: 13 }, (_, i) => i / 12);
    const at = (f: number, w: number): V => { const out = 0.75 * f, across = w * 0.22 * Math.sin(f * Math.PI); return [out * Math.cos(turn) - across * Math.sin(turn), y + 0.22 * Math.sin(f * 2.2), out * Math.sin(turn) + across * Math.cos(turn)]; };
    return { kind: 'path', color: GREEN, closed: true, width: 2, points: [...side.map((f) => at(f, 1)), ...[...side].reverse().map((f) => at(f, -1))] };
  };
  const petal = (k: number): Shape3 => ({ kind: 'path', color: PINK, closed: true, width: 2, points: Array.from({ length: 20 }, (_, i): V => { const a = (i / 20) * TAU, out = 0.2 + 0.18 * Math.cos(a), across = 0.11 * Math.sin(a), turn = (k / 6) * TAU; return [out * Math.cos(turn) - across * Math.sin(turn), 0.75 + out * 0.3, out * Math.sin(turn) + across * Math.cos(turn)]; }) });
  return {
    id: 'plant', name: 'Parts of a plant',
    shapes: (t) => [
      { kind: 'path', points: [[0, -0.6, 0], [0, 0.75, 0]], color: GREEN, width: 6 },
      leaf(-0.25, 0.4), leaf(0.1, 3.4), ...[0, 1, 2, 3, 4, 5].map(petal), { kind: 'ball', at: [0, 0.77, 0], r: 0.12, color: GOLD },
      ...[0.3, 1.8, 3.2, 4.6, 5.6].map((turn): Shape3 => ({ kind: 'path', color: '#c9955f', width: 2.5, points: [[0, -0.6, 0], [0.2 * Math.cos(turn), -0.82, 0.2 * Math.sin(turn)], [0.45 * Math.cos(turn), -1.02, 0.45 * Math.sin(turn)]] })),
      { kind: 'path', points: ring(0.9, -0.6), color: '#c9955f', closed: true, width: 0.6 },
      { kind: 'ball', at: [-0.95, 0.95, 0], r: 0.14, color: GOLD },
      { kind: 'dots', color: GOLD, size: 3, points: Array.from({ length: 6 }, (_, i): V => { const f = (t * 0.4 + i / 6) % 1; return [-0.95 + 0.9 * f, 0.95 - 0.85 * f, 0]; }) },
      { kind: 'label', at: [0.5, 0.95, 0], text: 'Flower' }, { kind: 'label', at: [0.8, -0.05, 0.3], text: 'Leaf' }, { kind: 'label', at: [-0.2, 0.3, 0], text: 'Stem' }, { kind: 'label', at: [0.6, -0.95, 0], text: 'Roots' }, { kind: 'label', at: [-0.95, 1.18, 0], text: 'Sunlight' },
    ],
  };
};

const waterCycle = (): Model => {
  const sea = [0.3, 0.55, 0.8].flatMap((r) => ring(r, -0.85, 40, -0.35));
  const cloud: V[] = [[0.1, 0.8, 0], [0.4, 0.92, 0], [0.7, 0.8, 0], [0.4, 0.75, 0.15]].flatMap(([x, y, z]) => sphereDots(0.22, 160).map(([a, b, c]): V => [a + x, b * 0.7 + y, c + z]));
  return {
    id: 'water-cycle', name: 'The water cycle',
    shapes: (t) => [
      { kind: 'dots', points: sea, color: BLUE, size: 2.5 },
      { kind: 'dots', points: cloud, color: WHITE, size: 1.6 },
      { kind: 'ball', at: [-0.95, 0.9, 0], r: 0.18, color: GOLD },
      { kind: 'path', points: [[0.55, -0.85, 0], [1, -0.2, 0], [1.4, -0.85, 0]], color: GREEN, width: 3 },
      { kind: 'dots', color: CYAN, size: 3, points: Array.from({ length: 24 }, (_, i): V => { const f = (t * 0.25 + i / 24) % 1, lane = (i % 4) / 4; return [-0.7 + lane * 0.5 + f * 0.3, -0.85 + 1.55 * f, lane - 0.4]; }) },
      { kind: 'dots', color: BLUE, size: 3.5, points: Array.from({ length: 24 }, (_, i): V => { const f = (t * 0.45 + i * 0.137) % 1; return [0.15 + (i % 6) * 0.12, 0.65 - 1.1 * f, ((i % 4) - 1.5) * 0.12]; }) },
      { kind: 'label', at: [-0.55, 0.05, 0], text: 'Evaporation' }, { kind: 'label', at: [0.4, 1.2, 0], text: 'Condensation' }, { kind: 'label', at: [1.05, 0.25, 0], text: 'Rain' }, { kind: 'label', at: [-0.35, -1.05, 0], text: 'Collection' },
    ],
  };
};

const heart = (): Model => {
  const slice = (k: number): V[] => Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * TAU, s = Math.cos((k / 8) * (Math.PI / 2));
    return [(16 * Math.sin(a) ** 3 * s) / 17, ((13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * s) / 17 + 0.1, (k / 8) * 0.55];
  });
  const slices = [-7, -5, -3, -1, 0, 1, 3, 5, 7].map(slice);
  return {
    id: 'heart', name: 'A beating heart',
    shapes: (t) => {
      const beat = 1 + 0.07 * Math.max(0, Math.sin(t * 6)) ** 4;
      return slices.map((points, i): Shape3 => ({ kind: 'path', color: i === 4 ? WHITE : PINK, closed: true, width: i === 4 ? 2.5 : 1, points: points.map(([x, y, z]): V => [x * beat, y * beat, z * beat]) }));
    },
  };
};

/** Things to count, in rows of five, so five and ten can be seen at a glance. */
const counting = (count: number) => still(`count-${count}`, `${count} to count`, Array.from({ length: count }, (_, i): Shape3[] => {
  const rows = Math.ceil(count / 5), at: V = [((i % 5) - (Math.min(count, 5) - 1) / 2) * 0.42, ((rows - 1) / 2 - Math.floor(i / 5)) * 0.42, 0];
  return [{ kind: 'ball', at, r: 0.15, color: Math.floor(i / 5) % 2 ? CYAN : GOLD }, { kind: 'label', at, text: String(i + 1) }];
}).flat().concat(count ? [] : [{ kind: 'text', text: '0', at: [0, 0, 0], height: 1.2, color: GOLD }]));
const array = (rows: number, cols: number) => {
  const gap = 1.8 / Math.max(rows, cols, 2);
  return still(`array-${rows}x${cols}`, `${rows} rows of ${cols}`, [
    ...Array.from({ length: rows * cols }, (_, i): Shape3 => ({ kind: 'ball', at: [((i % cols) - (cols - 1) / 2) * gap, ((rows - 1) / 2 - Math.floor(i / cols)) * gap, 0], r: gap * 0.3, color: Math.floor(i / cols) % 2 ? CYAN : GOLD })),
    { kind: 'label', at: [0, (rows / 2) * gap + 0.15, 0], text: `${rows} × ${cols} = ${rows * cols}` },
  ]);
};
function fraction(numerator: number, denominator: number): Model {
  const shapes: Shape3[] = [];
  for (let i = 0; i < denominator; i++) {
    const on = i < numerator, a0 = Math.PI / 2 - (i / denominator) * TAU, a1 = a0 - TAU / denominator;
    // A coloured part is lifted a little out of the whole.
    const lift = on ? 0.08 : 0, mid = (a0 + a1) / 2, dx = Math.cos(mid) * lift, dy = Math.sin(mid) * lift;
    const edge = (z: number): V[] => [...(denominator > 1 ? [[dx, dy, z] as V] : []), ...Array.from({ length: 17 }, (_, k): V => { const a = a0 + ((a1 - a0) * k) / 16; return [dx + 0.95 * Math.cos(a), dy + 0.95 * Math.sin(a), z]; })];
    shapes.push({ kind: 'path', points: edge(-0.18), color: on ? GOLD : BLUE, closed: true, width: on ? 3 : 1.5 }, { kind: 'path', points: edge(0.18), color: on ? GOLD : BLUE, closed: true });
    if (on) shapes.push({ kind: 'dots', color: GOLD, size: 2, points: Array.from({ length: 60 }, (_, k): V => { const a = a0 + ((a1 - a0) * ((k * 0.618) % 1)), r = 0.9 * Math.sqrt((k + 0.5) / 60); return [dx + r * Math.cos(a), dy + r * Math.sin(a), -0.18]; }) });
  }
  // Before anything is coloured in, it is just the whole cut into equal parts.
  const said = numerator ? `${numerator} out of ${denominator}` : `${denominator} equal parts`;
  return still(`fraction-${numerator}-${denominator}`, numerator ? `${numerator}/${denominator}` : said, [...shapes, { kind: 'label', at: [0, 1.25, 0], text: said }]);
}
const words = (text: string, name = text): Model => ({
  id: 'words', name,
  shapes: () => [{ kind: 'text', text: text.slice(0, 24), at: [0, 0, 0], height: text.length <= 3 ? 1.5 : 0.5, color: CYAN }, { kind: 'path', points: ring(1.2, -0.9), color: BLUE, closed: true, width: 0.6 }],
});

/** A whole word only: "add" is not in "ladder". The Indian languages add endings, so only the start is held. */
const NAMED: [RegExp, () => Model][] = [
  [/\bsolar system\b|\bplanets?\b|சூரிய குடும்ப|கோள்கள்|సౌర కుటుంబ|గ్రహాలు/i, solarSystem],
  [/\bwater cycle\b|\bevaporation\b|\bcondensation\b|நீர் சுழற்சி|జల చక్ర|నీటి చక్ర/i, waterCycle],
  [/\bwater molecule\b|\bh2o\b|\bmolecules?\b/i, waterMolecule],
  [/\batoms?\b|\belectrons?\b|அணு|పరమాణు/i, atom],
  [/\bmoon\b|\blunar\b|நிலா|சந்திர|చంద్ర/i, moon],
  [/\bearth\b|\bglobe\b|\bcontinents?\b|\bday and night\b|பூமி|புவி|భూమి/i, earth],
  [/\bplants?\b|\bphotosynthesis\b|\bflowers?\b|\bleaf\b|\bleaves\b|\broots?\b(?! of)|தாவர|செடி|మొక్క/i, plant],
  [/\bheart\b|இதய|గుండె/i, heart],
  [/\bcuboids?\b/i, () => box('cuboid', 'Cuboid', 1.1, 0.6, 0.5)],
  [/\bcubes?\b(?! root)/i, () => box('cube', 'Cube', 0.7, 0.7, 0.7)],
  [/\bspheres?\b/i, sphere],
  [/\bcylinders?\b/i, cylinder],
  [/\bcones?\b/i, () => cone('cone', 'Cone', 48, 0.75)],
  [/\bpyramids?\b/i, () => cone('pyramid', 'Pyramid', 4, 0.95)],
];

function fromBoard(v: Visual): Model | null {
  switch (v.kind) {
    case 'shape': return flatShape(v.shape);
    case 'objects': return counting(v.count);
    case 'array': return array(v.rows, v.cols);
    case 'fraction': return v.numerator <= v.denominator ? fraction(v.numerator, v.denominator) : words(`${v.numerator}/${v.denominator}`);
    case 'number': return v.value <= 20 ? counting(v.value) : words(String(v.value));
    case 'letter': return words(v.case === 'lower' ? v.letter.toLowerCase() : v.case === 'both' ? `${v.letter.toUpperCase()}${v.letter.toLowerCase()}` : v.letter.toUpperCase(), `The letter ${v.letter}`);
    case 'equation': return words(v.expression);
    case 'column_math': return words(`${v.a} ${v.op} ${v.b}`);
    case 'word_picture': return words(v.word);
    case 'water_cycle': return waterCycle();
    case 'plant': return plant();
    default: return null;
  }
}

export function pickModel({ title, request, visuals }: { title: string; request: string; visuals: Visual[] }): Model {
  const about = `${title} ${request}`;
  const named = NAMED.find(([pattern]) => pattern.test(about));
  if (named) return named[1]();
  // The newest drawing that has a 3D form.
  for (let i = visuals.length - 1; i >= 0; i--) {
    const model = fromBoard(visuals[i]);
    if (model) return model;
  }
  return words(title || request || 'Nebula');
}
