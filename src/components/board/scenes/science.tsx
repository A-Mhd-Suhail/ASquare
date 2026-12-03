import { ICONS } from '@/lib/scene/icons';
import { Arrow, Art, Box, CHALK, Cloud, Dashed, Dot, Fade, Grow, Kid, Line, Move, Pic, Pop, Ring, Sun, Text, Turn, type Draw, type SceneContext } from './kit';

/** The English name of a part, written beside it. */
const name = ({ beats, en }: SceneContext, i: number, x: number, y: number, color: string = CHALK.yellow) => en && beats[i].label && <Text x={x} y={y} color={color}>{beats[i].label}</Text>;

export const growth: Draw = (c) => ({
  w: 440, h: 320,
  back: <><Line d="M30 220 Q220 208 410 220" color={CHALK.orange} width={4} /><Fade><path d="M60 250 h14 M120 285 h10 M320 262 h16 M370 296 h10 M90 305 h12" stroke={CHALK.orange} strokeWidth={3} strokeLinecap="round" opacity={0.6} /></Fade></>,
  parts: [
    <g key="seed"><Move dy={-150}><ellipse cx={220} cy={245} rx={15} ry={11} fill={CHALK.orange} /></Move>{name(c, 0, 290, 245)}</g>,
    <g key="root">
      <Line d="M220 254 Q216 280 224 308 M219 268 Q196 276 184 298 M221 276 Q244 284 252 302" color={CHALK.orange} />
      {[150, 180, 262, 292].map((x, i) => <Move key={x} dy={-90}><Pic x={x} y={240 + (i % 2) * 18} size={18} art={ICONS.drop} /></Move>)}
      {name(c, 1, 130, 296)}
    </g>,
    <g key="sprout"><Grow x={220} y={236}><path d="M220 236 Q216 205 222 186 Q236 176 240 190 M222 190 Q206 176 200 192" fill="none" stroke={CHALK.green} strokeWidth={6} strokeLinecap="round" /></Grow>{name(c, 2, 285, 195)}</g>,
    <g key="stem"><Line d="M222 188 Q212 140 224 70" color={CHALK.green} width={8} /><Sun x={380} y={52} r={20} />{name(c, 3, 262, 172)}</g>,
    <g key="leaf">
      <Grow x={219} y={150}><path d="M219 150 Q165 100 122 140 Q165 182 219 150 M219 150 L142 141" fill={CHALK.green} fillOpacity={0.35} stroke={CHALK.green} strokeWidth={4} /></Grow>
      <Grow x={219} y={115}><path d="M219 115 Q270 60 318 100 Q272 148 219 115 M219 115 L298 101" fill={CHALK.green} fillOpacity={0.35} stroke={CHALK.green} strokeWidth={4} /></Grow>
      <Pop>{Array.from({ length: 6 }, (_, i) => <ellipse key={i} cx={224} cy={44} rx={9} ry={19} fill={CHALK.pink} transform={`rotate(${i * 60} 224 64)`} />)}<circle cx={224} cy={64} r={11} fill={CHALK.yellow} /></Pop>
      {name(c, 4, 100, 172)}
    </g>,
  ],
});

export const rain: Draw = (c) => ({
  w: 500, h: 320,
  back: <><Line d="M10 268 q20 -12 40 0 t40 0 t40 0 t40 0 t30 0 M20 292 q20 -12 40 0 t40 0 t40 0 t40 0" color={CHALK.blue} width={4} /><Line d="M200 270 L290 190 L330 225 L390 150 L490 270" color={CHALK.orange} width={4} /></>,
  parts: [
    <g key="sun"><Sun x={52} y={52} r={24} /><Dashed d="M70 90 L96 240 M90 78 L150 238" color={CHALK.yellow} />{name(c, 0, 90, 312)}</g>,
    <g key="vapour">
      {[55, 105, 155].map((x) => <g key={x}><Dashed d={`M${x} 250 q-14 -20 0 -40 t0 -40 t0 -40`} /><Move dy={110}><Pic x={x + 4} y={118} size={17} art={ICONS.drop} /></Move></g>)}
      <Arrow x1={180} y1={170} x2={214} y2={104} color={CHALK.white} />{name(c, 1, 226, 188)}
    </g>,
    <g key="cloud"><Grow x={290} y={80}><path d="M238 96 q-26 -4 -12 -28 q4 -28 36 -18 q20 -34 50 -6 q36 -10 36 24 q22 20 -12 28 Z" fill={CHALK.white} fillOpacity={0.25} stroke={CHALK.white} strokeWidth={4} /></Grow><Cloud x={388} y={62} s={0.7} />{name(c, 2, 290, 20)}</g>,
    <g key="rain">{Array.from({ length: 10 }, (_, i) => { const x = 245 + i * 17; const y = 130 + (i % 3) * 17; return <Move key={i} dy={105 - y}><path d={`M${x} ${y} q-8 14 0 16 q8 -2 0 -16`} fill={CHALK.blue} /></Move>; })}{name(c, 3, 452, 120, CHALK.blue)}</g>,
    <g key="collect"><Line d="M385 178 q-30 30 -60 42 q-40 18 -50 40 q-20 14 -70 12" color={CHALK.blue} width={6} /><Arrow x1={240} y1={298} x2={192} y2={298} />{name(c, 4, 320, 298)}</g>,
  ],
});

/** Planets swing round the Sun on flattened circles. */
export const orbit: Draw = ({ en }) => {
  const planet = (r: number, angle: number, size: number, color: string, label: string, ring = false) => {
    const [x, y] = [270 + r * Math.cos(angle), 165 + r * 0.58 * Math.sin(angle)];
    return (
      <g key={label}>
        <Line d={`M${270 - r} 165 a${r} ${r * 0.58} 0 1 0 ${2 * r} 0 a${r} ${r * 0.58} 0 1 0 ${-2 * r} 0`} color="rgb(245 248 242 / 0.4)" width={1.5} />
        <g transform="translate(270 165) scale(1 0.58)"><Turn x={0} y={0} by={150}><circle cx={r * Math.cos(angle)} cy={r * Math.sin(angle)} r={size} fill={color} />{ring && <ellipse cx={r * Math.cos(angle)} cy={r * Math.sin(angle)} rx={size * 1.9} ry={size * 0.7} fill="none" stroke={CHALK.white} strokeWidth={2} />}</Turn></g>
        {en && <Text x={x} y={y - size - 9} size={17}>{label}</Text>}
      </g>
    );
  };
  return {
    w: 540, h: 330,
    parts: [
      <g key="sun"><Sun x={270} y={165} r={20} />{en && <Text x={270} y={214} size={17} color={CHALK.yellow}>Sun</Text>}</g>,
      <g key="inner">{planet(55, 3.5, 5, CHALK.white, 'Mercury')}{planet(82, 0.4, 8, CHALK.orange, 'Venus')}</g>,
      <g key="earth">{planet(112, 2.3, 9, CHALK.blue, 'Earth')}{planet(138, 5.4, 7, CHALK.pink, 'Mars')}</g>,
      <g key="outer">{planet(170, 0.9, 17, CHALK.orange, 'Jupiter')}{planet(200, 3.9, 13, CHALK.yellow, 'Saturn', true)}{planet(228, 2.75, 10, CHALK.green, 'Uranus')}{planet(254, 5.85, 10, CHALK.blue, 'Neptune')}</g>,
    ],
  };
};

export const daynight: Draw = (c) => ({
  w: 480, h: 280,
  back: <Ring x={310} y={140} r={90} color={CHALK.blue} />,
  parts: [
    <g key="sun"><Sun x={60} y={140} r={36} />{name(c, 0, 60, 214)}</g>,
    <g key="day"><Fade><path d="M310 50 a90 90 0 0 0 0 180 Z" fill={CHALK.yellow} opacity={0.4} /></Fade>{[100, 140, 180].map((y) => <Arrow key={y} x1={122} y1={y} x2={208} y2={y} color={CHALK.yellow} />)}<Kid x={262} y={172} />{name(c, 1, 225, 258)}</g>,
    <g key="night"><Fade><path d="M310 50 a90 90 0 0 1 0 180 Z" fill="#06201b" opacity={0.85} /></Fade><Pop><Pic x={348} y={116} size={30} art={ICONS.moon} /></Pop><Pop><Pic x={362} y={168} size={17} art={ICONS.star} /><Pic x={436} y={70} size={17} art={ICONS.star} /></Pop>{name(c, 2, 400, 258, CHALK.blue)}</g>,
    <g key="spin"><Line d="M262 34 Q310 6 358 34" color={CHALK.pink} width={4} /><Arrow x1={346} y1={26} x2={362} y2={38} color={CHALK.pink} width={4} /><Turn x={310} y={140} by={-180}><circle cx={310} cy={216} r={7} fill={CHALK.green} /></Turn>{name(c, 3, 430, 26, CHALK.pink)}</g>,
  ],
});

export const moon: Draw = (c) => {
  const shapes = ['', 'M0 -34 A34 34 0 0 1 0 34 A20 34 0 0 0 0 -34', 'M0 -34 A34 34 0 0 1 0 34 Z', 'M0 -34 a34 34 0 1 1 -0.1 0'];
  return {
    w: 480, h: 150,
    parts: shapes.map((d, i) => (
      <g key={i}>
        <Ring x={60 + i * 120} y={60} r={34} color="rgb(245 248 242 / 0.5)" />
        {d && <Pop><path transform={`translate(${60 + i * 120} 60)`} d={d} fill={CHALK.yellow} /></Pop>}
        {name(c, i, 60 + i * 120, 122)}
      </g>
    )),
  };
};

/** Stages around a ring, each arriving with an arrow from the one before. */
export const cycle: Draw = (c) => {
  const n = c.beats.length;
  const at = (i: number, r = 1) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [220 + 135 * r * Math.cos(a), 150 + 105 * r * Math.sin(a)]; };
  const arc = (from: number) => { const [a, b] = [at(from + 0.28), at(from + 0.72)]; return <g><Line d={`M${a[0]} ${a[1]} A135 105 0 0 1 ${b[0]} ${b[1]}`} color={CHALK.blue} /><Arrow x1={at(from + 0.69)[0]} y1={at(from + 0.69)[1]} x2={b[0]} y2={b[1]} /></g>; };
  return {
    w: 440, h: 320,
    parts: c.beats.map((beat, i) => (
      <g key={beat.id}>
        {i > 0 && arc(i - 1)}
        <Pop><Art x={at(i)[0]} y={at(i)[1] - 6} art={beat.art!} size={40} /></Pop>
        {name(c, i, at(i)[0], at(i)[1] + 32)}
        {i === n - 1 && arc(i)}
      </g>
    )),
  };
};

export const shadow: Draw = (c) => ({
  w: 500, h: 270,
  back: <><Line d="M440 20 V240" width={6} /><Line d="M20 242 H480" color={CHALK.orange} /></>,
  parts: [
    <g key="light"><Box x={22} y={118} w={54} h={30} color={CHALK.blue} /><Line d="M76 114 L96 106 V160 L76 152 Z" color={CHALK.blue} /><Line d="M100 133 L436 60 M100 133 L436 206" color={CHALK.yellow} />{name(c, 0, 60, 190)}</g>,
    <g key="block"><Pop><circle cx={240} cy={133} r={30} fill={CHALK.orange} /></Pop>{name(c, 1, 240, 190)}</g>,
    <g key="shadow"><Grow x={440} y={133}><rect x={430} y={79} width={20} height={108} rx={10} fill="#04140f" stroke={CHALK.white} strokeWidth={2} /></Grow><Dashed d="M240 103 L436 79 M240 163 L436 187" />{name(c, 2, 462, 258)}</g>,
    <g key="bigger"><Move dx={70}><circle cx={170} cy={133} r={30} fill="none" stroke={CHALK.pink} strokeWidth={4} /></Move><Dashed d="M170 103 L436 20 M170 163 L436 238" color={CHALK.pink} />{name(c, 3, 150, 80, CHALK.pink)}</g>,
  ],
});

export const magnet: Draw = (c) => {
  const bar = (x: number, y: number, left: string, right: string) => (
    <g><rect x={x} y={y} width={40} height={28} fill={left === 'N' ? CHALK.pink : CHALK.blue} /><rect x={x + 40} y={y} width={40} height={28} fill={right === 'N' ? CHALK.pink : CHALK.blue} />{[left, right].map((t, i) => <text key={i} x={x + 20 + i * 40} y={y + 15} fontSize={15} fill="#06201b" fontWeight={700} textAnchor="middle" dominantBaseline="middle">{t}</text>)}</g>
  );
  return {
    w: 500, h: 290,
    parts: [
      <g key="magnet"><Line d="M60 40 H110 a55 55 0 0 1 0 110 H60" color={CHALK.pink} width={26} /><Line d="M42 40 H62 M42 150 H62" color={CHALK.white} width={26} />{name(c, 0, 95, 185)}</g>,
      <g key="pull">{[0, 1, 2, 3].map((i) => <Move key={i} dx={150}><path d={`M${26 - (i % 2) * 8} ${36 + i * 36} l-20 8`} stroke={CHALK.white} strokeWidth={4} strokeLinecap="round" /><circle cx={26 - (i % 2) * 8} cy={36 + i * 36} r={4} fill={CHALK.white} /></Move>)}<Arrow x1={180} y1={95} x2={140} y2={95} color={CHALK.yellow} />{name(c, 1, 225, 70)}</g>,
      <g key="not"><Pop><Pic x={340} y={80} size={44} art={ICONS.wood} /><Pic x={430} y={80} size={40} art="📄" /></Pop><Line d="M330 118 l20 20 m0 -20 l-20 20 M420 118 l20 20 m0 -20 l-20 20" color={CHALK.pink} width={5} />{name(c, 2, 385, 168)}</g>,
      <g key="poles"><Move dx={-45}>{bar(150, 220, 'S', 'N')}</Move><Move dx={45}>{bar(270, 220, 'S', 'N')}</Move><Arrow x1={232} y1={208} x2={248} y2={208} color={CHALK.yellow} /><Arrow x1={268} y1={208} x2={254} y2={208} color={CHALK.yellow} />{name(c, 3, 250, 274)}</g>,
    ],
  };
};

/** Tiny parts: packed, sliding, flying. */
export const matter: Draw = (c) => {
  const jar = (x: number) => <Line d={`M${x} 40 v140 q0 14 14 14 h100 q14 0 14 -14 v-140`} />;
  const dots: [number, number][][] = [
    Array.from({ length: 16 }, (_, i) => [42 + (i % 4) * 24, 108 + Math.floor(i / 4) * 24]),
    Array.from({ length: 13 }, (_, i) => [208 + ((i * 37) % 100), 128 + ((i * 23) % 55)]),
    Array.from({ length: 9 }, (_, i) => [372 + ((i * 47) % 108), 28 + ((i * 59) % 150)]),
  ];
  return {
    w: 520, h: 250,
    parts: dots.map((set, state) => (
      <g key={state}>
        {jar(15 + state * 168)}
        {set.map(([x, y], i) => <Move key={i} dx={state === 2 ? (i % 3 - 1) * -30 : 0} dy={state === 0 ? -80 : state === 1 ? -50 : 60}><circle cx={x} cy={y} r={10} fill={[CHALK.blue, CHALK.green, CHALK.orange][state]} /></Move>)}
        {state > 0 && <g><Pic x={state * 168 - 1} y={214} size={22} art={ICONS.fire} /><Arrow x1={state * 168 - 22} y1={110} x2={state * 168 + 14} y2={110} color={CHALK.pink} /></g>}
        {name(c, state, 79 + state * 168, 222)}
      </g>
    )),
  };
};

export const force: Draw = (c) => ({
  w: 500, h: 300,
  back: <Line d="M20 90 H480 M20 190 H480 M20 280 H480" color={CHALK.orange} />,
  parts: [
    <g key="rest"><Box x={200} y={40} w={60} h={48} color={CHALK.yellow} r={5} />{name(c, 0, 330, 64)}</g>,
    <g key="push"><Move dx={-110}><Kid x={218} y={188} arms="out" /><Box x={243} y={140} w={60} h={48} color={CHALK.yellow} r={5} /></Move><Arrow x1={320} y1={164} x2={390} y2={164} color={CHALK.pink} width={6} />{name(c, 1, 430, 140, CHALK.pink)}</g>,
    <g key="pull"><Move dx={140}><Kid x={90} y={278} arms="hold" color={CHALK.blue} /><Line d="M108 240 L170 252" /><Box x={170} y={230} w={60} h={48} color={CHALK.yellow} r={5} /></Move><Arrow x1={150} y1={215} x2={80} y2={215} color={CHALK.blue} width={6} />{name(c, 2, 50, 240, CHALK.blue)}</g>,
    <g key="stop"><Line d={`M330 280 ${'l6 -9 l6 9 '.repeat(11)}`} color={CHALK.green} /><Move dx={-70}><Box x={380} y={225} w={60} h={46} color={CHALK.green} r={5} /></Move>{name(c, 3, 410, 210, CHALK.green)}</g>,
  ],
});

export const machines: Draw = (c) => ({
  w: 540, h: 260,
  parts: [
    <g key="lever"><Line d="M60 205 L80 175 L100 205 Z" color={CHALK.orange} /><Turn x={80} y={172} by={-24}><path d="M10 192 L150 152" stroke={CHALK.white} strokeWidth={6} strokeLinecap="round" /><circle cx={22} cy={175} r={14} fill={CHALK.pink} /><rect x={126} y={127} width={22} height={22} rx={4} fill={CHALK.blue} /></Turn>{name(c, 0, 80, 235)}</g>,
    <g key="pulley"><Line d="M210 30 H330 M270 30 V50" color={CHALK.orange} /><Ring x={270} y={70} r={20} /><Line d="M250 70 V150 M290 70 V200" /><Move dy={60}><Pic x={250} y={165} size={36} art={ICONS.bucket} /></Move><Arrow x1={306} y1={120} x2={306} y2={180} color={CHALK.yellow} />{name(c, 1, 270, 235)}</g>,
    <g key="ramp"><Line d="M370 205 H520 V110 Z" color={CHALK.orange} width={4} /><Move dx={-80} dy={50}><rect x={452} y={113} width={34} height={28} rx={4} fill={CHALK.green} transform="rotate(-32 469 127)" /></Move><Arrow x1={380} y1={172} x2={440} y2={134} color={CHALK.yellow} />{name(c, 2, 445, 235)}</g>,
  ],
});

export const breathe: Draw = (c) => {
  const lung = (flip: number) => <path d={`M${220 + flip * 12} 130 q${flip * 70} 0 ${flip * 66} 90 q${flip * -8} 40 ${flip * -66} 8 Z`} fill={CHALK.pink} fillOpacity={0.45} stroke={CHALK.pink} strokeWidth={4} />;
  return {
    w: 440, h: 280,
    back: <><Ring x={220} y={52} r={38} color={CHALK.white} /><Line d="M120 268 Q118 120 195 108 M320 268 Q322 120 245 108" /></>,
    parts: [
      <g key="nose"><Fade><circle cx={206} cy={42} r={3} fill={CHALK.white} /><circle cx={234} cy={42} r={3} fill={CHALK.white} /></Fade><Line d="M220 48 L213 64 H224" color={CHALK.yellow} width={4} /><Line d="M220 92 V130 M220 130 L205 150 M220 130 L235 150" color={CHALK.white} />{name(c, 0, 300, 55)}</g>,
      <g key="in"><Grow x={208} y={175}>{lung(-1)}</Grow><Grow x={232} y={175}>{lung(1)}</Grow><Arrow x1={110} y1={34} x2={196} y2={62} width={5} />{name(c, 1, 72, 24, CHALK.blue)}</g>,
      <g key="out"><Arrow x1={244} y1={72} x2={345} y2={100} color={CHALK.orange} width={5} />{name(c, 2, 375, 125, CHALK.orange)}</g>,
    ],
  };
};

export const separate: Draw = (c) => {
  const jar = (x: number) => <Line d={`M${x} 60 v110 q0 12 12 12 h76 q12 0 12 -12 v-110`} />;
  const grains = (x: number, y: number, color: string, r: number, dy = -40) => Array.from({ length: 8 }, (_, i) => <Move key={i} dy={dy}><Dot x={x + (i % 4) * 20} y={y + Math.floor(i / 4) * 17 + (i % 2) * 6} r={r} color={color} /></Move>);
  return {
    w: 540, h: 250,
    parts: [
      <g key="mix">{jar(15)}{grains(35, 140, CHALK.orange, 8)}{grains(45, 125, CHALK.white, 3)}{name(c, 0, 65, 218)}</g>,
      <g key="sieve"><Line d="M150 90 H250 Q245 125 200 128 Q155 125 150 90" color={CHALK.blue} /><Dashed d="M155 96 H245 M165 110 H235" color={CHALK.blue} />{grains(170, 80, CHALK.orange, 7)}{grains(170, 165, CHALK.white, 3, -60)}{name(c, 1, 200, 218)}</g>,
      <g key="settle">{jar(285)}<Fade><rect x={289} y={90} width={92} height={60} fill={CHALK.blue} opacity={0.3} /></Fade>{grains(305, 155, CHALK.orange, 6, -75)}{name(c, 2, 335, 218)}</g>,
      <g key="filter"><Line d="M420 70 H520 L480 120 V140 H460 V120 Z" /><Dashed d="M432 76 L470 118 L508 76" color={CHALK.yellow} />{grains(450, 78, CHALK.orange, 4, -30)}<Move dy={-40}><Pic x={470} y={162} size={20} art={ICONS.drop} /></Move>{jar(420)}{name(c, 3, 470, 218)}</g>,
    ],
  };
};

export const photosynthesis: Draw = (c) => ({
  w: 500, h: 310,
  back: <><Line d="M130 160 Q250 40 400 150 Q270 285 130 160 Z" color={CHALK.green} width={5} /><Line d="M130 160 Q260 150 380 150 M200 156 L235 115 M260 153 L300 190 M290 151 L320 118" color={CHALK.green} /><Line d="M130 160 Q90 200 95 280" color={CHALK.green} width={8} /></>,
  parts: [
    <g key="sun"><Sun x={60} y={55} r={24} /><Arrow x1={105} y1={70} x2={190} y2={105} color={CHALK.yellow} width={4} />{name(c, 0, 62, 108)}</g>,
    <g key="water">{[0, 1, 2].map((i) => <Move key={i} dx={-20} dy={90}><Pic x={116 + i * 16} y={196 - i * 14} size={19} art={ICONS.drop} /></Move>)}{name(c, 1, 150, 270, CHALK.blue)}</g>,
    <g key="air"><Move dx={90}><Line d="M410 70 q-20 -12 -40 0 t-40 0 M420 92 q-20 -12 -40 0 t-40 0" /></Move><Arrow x1={345} y1={100} x2={315} y2={122} color={CHALK.white} />{name(c, 2, 430, 55, CHALK.white)}</g>,
    <g key="food"><Pop><Ring x={262} y={185} r={26} fill="var(--board-deep)" /><Pic x={262} y={185} size={26} art="🍬" /></Pop>{name(c, 3, 262, 232)}</g>,
    <g key="oxygen">{[0, 1, 2].map((i) => <Move key={i} dx={-70} dy={-30}><circle cx={425 + i * 22} cy={190 + i * 20} r={9 - i} fill="none" stroke={CHALK.blue} strokeWidth={3} /></Move>)}{name(c, 4, 440, 265, CHALK.blue)}</g>,
  ],
});

export const air: Draw = (c) => ({
  w: 480, h: 250,
  back: <Line d="M20 225 H460" color={CHALK.orange} />,
  parts: [
    <g key="wind"><Line d="M20 60 h90 q24 0 18 -18 q-8 -14 -22 -4 M30 90 h120 q26 2 20 22 q-8 12 -22 4" color={CHALK.blue} /><Turn x={90} y={215} by={-14}><path d="M90 215 V150" stroke={CHALK.green} strokeWidth={6} /><Pic x={90} y={138} size={48} art={ICONS.tree} /></Turn>{name(c, 0, 80, 30)}</g>,
    <g key="kite"><Kid x={210} y={225} arms="up" /><Move dx={-40} dy={90}><Pic x={290} y={60} size={50} art={ICONS.kite} /></Move><Line d="M226 169 Q270 130 280 82" />{name(c, 1, 300, 20)}</g>,
    <g key="balloon"><Grow x={400} y={170}><ellipse cx={400} cy={115} rx={44} ry={55} fill={CHALK.pink} opacity={0.8} /></Grow><Line d="M400 170 q-10 20 4 40" />{name(c, 2, 400, 40, CHALK.pink)}</g>,
  ],
});
