/** Compositions built mostly from the catalogue's data: sorting, paths, lanes, panels, places. */
import { ICONS } from '@/lib/scene/icons';
import { Arrow, Art, Box, CHALK, Cloud, CYCLE, Dashed, Dot, Kid, Line, Move, Pic, Pop, Ring, Sun, Text, Grow, type Draw } from './kit';

/** Pictures drop into labelled places: bins, homes or cards. */
export const sort: Draw = ({ beats, en, styleId }) => {
  // English lessons write the English words they teach, whatever language explains them.
  const words = en || ['nouns', 'colours'].includes(styleId);
  const columns = beats.length === 4 ? 4 : Math.min(3, beats.length);
  const boxW = columns === 4 ? 128 : 160;
  const tallest = Math.max(...beats.map((b) => b.items!.length));
  const boxH = 44 + tallest * 46;
  const rows = Math.ceil(beats.length / columns);
  return {
    w: columns * (boxW + 12) + 8, h: rows * (boxH + 22) + 6,
    parts: beats.map((beat, i) => {
      const x = 8 + (i % columns) * (boxW + 12);
      const y = 8 + Math.floor(i / columns) * (boxH + 22);
      const color = CYCLE[i % CYCLE.length];
      const bin = styleId === 'recycle';
      const home = styleId === 'habitat' || styleId === 'family';
      return (
        <g key={beat.id}>
          {bin ? <Line d={`M${x} ${y + 22} H${x + boxW} L${x + boxW - 12} ${y + boxH} H${x + 12} Z M${x + 30} ${y + 22} q0 -14 14 -14 h${boxW - 88} q14 0 14 14`} color={color} />
            : home ? <Line d={`M${x} ${y + 30} L${x + boxW / 2} ${y} L${x + boxW} ${y + 30} V${y + boxH} H${x} Z`} color={color} />
              : <Box x={x} y={y} w={boxW} h={boxH} color={color} r={18} />}
          {words && <Text x={x + boxW / 2} y={y + (bin || home ? 38 : 20)} size={16} color={color} bold>{beat.label}</Text>}
          {words && <Line d={`M${x + boxW / 2 - 34} ${y + (bin || home ? 51 : 33)} h68`} color={color} />}
          {beat.items!.map((item, k) => {
            const iy = y + (bin || home ? 70 : 56) + k * (bin || home ? 40 : 44);
            return (
              <Move key={item.name} dy={-46}>
                <Pic x={x + (words ? 34 : boxW / 2)} y={iy} size={32} art={item.art} />
                {words && <text x={x + 58} y={iy + 1} fontSize={13} fill={CHALK.white} dominantBaseline="middle">{item.name}</text>}
              </Move>
            );
          })}
        </g>
      );
    }),
  };
};

/** Stops along a winding path, with something travelling from each to the next. */
export const path: Draw = ({ beats, en, styleId }) => {
  const at = (i: number) => [62 + i * 112, 68 + (i % 2) * 78];
  // In digestion a morsel of food travels along the way.
  const morsel = styleId === 'digest';
  return {
    w: beats.length * 112 + 14, h: 224,
    back: en && styleId === 'food-chain' ? <Text x={beats.length * 56} y={214} size={13} color={CHALK.pink}>each arrow means: is eaten by</Text> : undefined,
    parts: beats.map((beat, i) => {
      const [x, y] = at(i);
      const [px, py] = i ? at(i - 1) : at(0);
      const trim = (t: number) => [px + (x - px) * t, py + (y - py) * t];
      return (
        <g key={beat.id}>
          {i > 0 && <Arrow x1={trim(0.34)[0]} y1={trim(0.34)[1]} x2={trim(0.66)[0]} y2={trim(0.66)[1]} color={styleId === 'food-chain' ? CHALK.pink : CHALK.blue} />}
          {i > 0 && morsel && <Move dx={px - x} dy={py - y}><Dot x={x + 27} y={y - 27} r={7} color={CHALK.orange} /></Move>}
          <Ring x={x} y={y} r={34} color={CYCLE[i % CYCLE.length]} />
          <Pop><Art x={x} y={y} art={beat.art!} size={36} /></Pop>
          {en && <Text x={x} y={y + 50} size={12.5}>{beat.label}</Text>}
        </g>
      );
    }),
  };
};

/** Each way of travelling moves along its own strip. */
export const lanes: Draw = ({ beats, en }) => {
  const y: Record<string, number> = { air: 38, road: 104, rail: 172, water: 240 };
  const ground: Record<string, React.ReactNode> = {
    road: <><Line d="M20 126 H470" color={CHALK.white} /><Dashed d="M20 138 H470" color={CHALK.yellow} /></>,
    rail: <Line d={`M20 194 H470 M20 204 H470 ${Array.from({ length: 22 }, (_, i) => `M${30 + i * 20} 191 v16`).join(' ')}`} color={CHALK.orange} width={2.5} />,
    water: <Line d={`M20 264 ${'q14 -10 28 0 t28 0 '.repeat(8)}`} color={CHALK.blue} />,
    air: <><Cloud x={150} y={34} s={0.6} /><Cloud x={380} y={46} s={0.5} /></>,
  };
  const second: Record<string, string> = { road: '🚗', rail: '', water: '🚢', air: '🚁' };
  return {
    w: 500, h: 290,
    parts: beats.map((beat) => (
      <g key={beat.id}>
        {ground[beat.id]}
        <Move dx={-230}><Pic x={290} y={y[beat.id]} size={44} art={beat.art!} /></Move>
        {second[beat.id] && <Move dx={-150}><Pic x={200} y={y[beat.id]} size={36} art={second[beat.id]} /></Move>}
        {en && <Text x={455} y={y[beat.id]} color={CHALK.yellow}>{beat.label}</Text>}
      </g>
    )),
  };
};

/** Comic frames side by side. */
export const panels: Draw = ({ beats, en, styleId }) => {
  const words = en || styleId === 'tense' || styleId === 'adverbs';
  const W = styleId === 'tense' ? 180 : 140;
  return {
    w: beats.length * (W + 12) + 8, h: 196,
    parts: beats.map((beat, i) => {
      const x = 8 + i * (W + 12);
      const mid = x + W / 2;
      const moves: Record<string, [number, number]> = { slowly: [-22, 0], quickly: [-70, 0], monsoon: [0, -40], winter: [0, -35], windy: [-50, 0], summer: [0, 20], loudly: [0, 0], happily: [0, 26] };
      const [dx, dy] = moves[beat.id] ?? [0, 0];
      return (
        <g key={beat.id}>
          <Box x={x} y={10} w={W} h={140} color={CYCLE[i % CYCLE.length]} />
          <Move dx={dx} dy={dy}><Pic x={mid} y={styleId === 'adverbs' ? 58 : 38} size={styleId === 'adverbs' ? 46 : 30} art={beat.art!} /></Move>
          {styleId === 'weather' && <g><Line d={`M${mid - 46} 132 H${mid + 46}`} color={CHALK.orange} /><Kid x={mid} y={132} />{beat.id === 'monsoon' && <Pic x={mid + 34} y={90} size={26} art={ICONS.umbrella} />}</g>}
          {styleId === 'adverbs' && <Dashed d={`M${x + 18} 100 H${x + W - 18}`} />}
          {styleId === 'tense' && <Kid x={mid} y={140} arms={['down', 'out', 'up'][i] as 'down'} />}
          {words && <Text x={mid} y={176} size={styleId === 'tense' ? 13 : 15} color={CYCLE[i % CYCLE.length]}>{beat.label}</Text>}
        </g>
      );
    }),
  };
};

export const nature: Draw = ({ en }) => ({
  w: 500, h: 290,
  parts: [
    <g key="land"><Line d="M10 220 Q90 130 180 215 Q260 150 330 220 L490 225" color={CHALK.green} width={4} />{en && <Text x={92} y={150}>hill</Text>}</g>,
    <g key="sun"><Sun x={430} y={50} r={24} /><Cloud x={150} y={55} s={0.8} /><Cloud x={290} y={35} s={0.5} /></g>,
    <g key="water"><Line d="M300 224 q-30 30 20 46 q60 14 120 -2 q30 -22 -20 -44" color={CHALK.blue} width={4} /><Pop><Pic x={370} y={250} size={26} art={ICONS.fish} /></Pop></g>,
    <g key="trees">{[200, 245, 52].map((x, i) => <Grow key={x} x={x} y={240 + (i % 2) * 18}><Pic x={x} y={215 + (i % 2) * 18} size={52} art={ICONS.tree} /></Grow>)}</g>,
    <g key="animals"><Move dx={-180} dy={30}><Pic x={300} y={105} size={30} art={ICONS.bird} /><Pic x={345} y={90} size={22} art={ICONS.bird} /></Move><Move dx={80}><Pic x={130} y={255} size={34} art={ICONS.deer} /></Move></g>,
  ],
});

export const map: Draw = ({ en }) => ({
  w: 500, h: 290,
  back: <Box x={12} y={12} w={366} h={266} color={CHALK.orange} />,
  parts: [
    <g key="compass"><Ring x={438} y={80} r={38} /><Line d="M438 50 L446 80 L438 110 L430 80 Z" color={CHALK.pink} />{[['N', 438, 30], ['S', 438, 132], ['E', 488, 80], ['W', 388, 80]].map(([t, x, y]) => <Text key={t} x={x as number} y={y as number} color={t === 'N' ? CHALK.pink : CHALK.white} bold>{t}</Text>)}</g>,
    <g key="places">{([[ICONS.house, 'home', 62, 220], [ICONS.school, 'school', 310, 62], [ICONS.tree, 'park', 80, 70], [ICONS.pot, 'market', 300, 220]] as const).map(([art, label, x, y]) => <g key={label}><Pop><Pic x={x} y={y} size={42} art={art} /></Pop>{en && <Text x={x} y={y + 36} size={13}>{label}</Text>}</g>)}</g>,
    <g key="route"><Dashed d="M92 220 H190 V70 H270" color={CHALK.yellow} width={5} /><Move dx={-170} dy={150}><Pic x={262} y={72} size={28} art={ICONS.child} /></Move></g>,
  ],
});
