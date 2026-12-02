/** English compositions. The English words drawn here are fixed examples from the app, never free text. */
import { WORD_ART } from '@/lib/animation/catalog';
import { ICONS } from '@/lib/scene/icons';
import { LETTER_WORDS } from '@/lib/teaching/builtin/letters-data';
import { STROKES } from '../strokes';
import { Arrow, Box, Bubble, CHALK, CYCLE, Dashed, Dot, Kid, Line, Move, Pic, Pop, Ring, Text, Tile, type Draw } from './kit';

export const phonics: Draw = ({ params }) => {
  const letter = params.word!;
  const { word, icon } = LETTER_WORDS[letter];
  return {
    w: 480, h: 180,
    parts: [
      <g key="letter" transform="translate(20 15)">{STROKES[letter].map((d) => <path key={d} data-anim="draw" d={d} fill="none" stroke={CHALK.yellow} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />)}</g>,
      <g key="sound">{[0, 1, 2].map((i) => <Line key={i} d={`M${140 + i * 24} ${55 - i * 9} Q${160 + i * 28} 80 ${140 + i * 24} ${105 + i * 9}`} color={CHALK.blue} width={4} />)}<Arrow x1={226} y1={80} x2={280} y2={80} color={CHALK.white} /></g>,
      <g key="word"><Pop><Pic x={375} y={65} size={80} art={ICONS[icon]} /></Pop><g data-anim="write"><text x={375} y={155} fontSize={34} textAnchor="middle" fill={CHALK.white}><tspan fill={CHALK.yellow} fontWeight={700}>{word[0]}</tspan>{word.slice(1)}</text></g></g>,
    ],
  };
};

/** Sound tiles slide together into a word; rhymes share their ending. */
export const wordbuild: Draw = ({ params }) => {
  const words = params.word!.split(' ');
  const picture = (word: string, x: number, y: number) => <Pop><Pic x={x} y={y} size={46} art={WORD_ART[word]} /></Pop>;
  if (words.length > 1) {
    return {
      w: 380, h: words.length * 62 + 12,
      parts: words.map((word, row) => (
        <g key={word}>
          {[...word].map((char, i) => <Move key={i} dx={i ? 0 : -60}><Tile x={60 + i * 52 + (i ? 14 : 0)} y={38 + row * 62} w={46} text={char} color={i ? CHALK.pink : CHALK.blue} size={28} /></Move>)}
          <Arrow x1={220} y1={38 + row * 62} x2={265} y2={38 + row * 62} color={CHALK.white} />
          {picture(word, 320, 38 + row * 62)}
        </g>
      )),
    };
  }
  const chars = [...words[0]];
  return {
    w: 420, h: 220,
    parts: [
      <g key="letters">{chars.map((char, i) => <g key={i} data-anim="count"><Tile x={70 + i * 90} y={40} w={52} text={char} color={CYCLE[i]} size={30} /></g>)}</g>,
      <g key="blend">{chars.map((char, i) => <g key={i}><Arrow x1={70 + i * 90} y1={68} x2={112 + i * 48} y2={106} color={CYCLE[i]} /><Move dx={(i - 1) * 42} dy={-90}><Tile x={112 + i * 48} y={132} w={46} text={char} color={CYCLE[i]} size={30} /></Move></g>)}</g>,
      <g key="word">{picture(words[0], 340, 132)}<g data-anim="write"><text x={160} y={198} fontSize={34} fill={CHALK.yellow} textAnchor="middle">{words[0]}</text></g></g>,
    ],
  };
};

/** Mixed-up words walk into order. */
export const sentence: Draw = ({ shown, en }) => {
  const words = ['the', 'dog', 'can', 'run'];
  const from = [250, -90, 90, -250];
  return {
    w: 480, h: 190,
    parts: [
      <g key="words">{words.map((word, i) => <Move key={word} dx={from[i]} dy={-60}><Tile x={70 + i * 105} y={90} w={86} text={i === 0 && shown > 1 ? 'The' : word} color={CYCLE[i]} /></Move>)}</g>,
      <g key="capital"><Ring x={55} y={89} r={17} color={CHALK.pink} />{en && <Text x={70} y={140} color={CHALK.pink}>capital letter</Text>}</g>,
      <g key="stop"><Pop><Dot x={452} y={104} r={7} color={CHALK.yellow} /></Pop><Ring x={452} y={104} r={17} />{en && <Text x={410} y={140} color={CHALK.yellow}>full stop</Text>}</g>,
    ],
  };
};

export const actions: Draw = ({ beats }) => {
  const scene = [
    <g key="run"><Move dx={-60}><Kid x={80} y={150} arms="out" color={CHALK.yellow} /></Move><Dashed d="M10 100 h30 M6 122 h34 M14 144 h24" color={CHALK.yellow} /></g>,
    <g key="jump"><Move dy={34}><Kid x={200} y={118} arms="up" color={CHALK.blue} /></Move><Line d="M180 132 q20 16 40 0" color={CHALK.blue} /></g>,
    <g key="eat"><Kid x={315} y={150} arms="hold" color={CHALK.pink} /><Move dx={30} dy={30}><Pic x={338} y={96} size={26} art={ICONS.apple} /></Move></g>,
    <g key="read"><Kid x={430} y={150} arms="hold" color={CHALK.green} /><Pop><Pic x={455} y={112} size={34} art={ICONS.book} /></Pop></g>,
  ];
  return {
    w: 500, h: 200,
    back: <Line d="M10 152 H490" color={CHALK.orange} />,
    parts: beats.map((beat, i) => <g key={beat.id}>{scene[i]}<g data-anim="write"><text x={80 + i * 118} y={182} fontSize={20} fill={CHALK.white} textAnchor="middle">{beat.label}</text></g></g>),
  };
};

/** Describing words fly to the thing they describe. */
export const describe: Draw = ({ beats }) => {
  const at = [[70, 40], [390, 40], [70, 215], [390, 215]];
  return {
    w: 460, h: 260,
    back: <><Pop><circle cx={230} cy={128} r={52} fill={CHALK.pink} opacity={0.85} /></Pop><Line d="M186 108 Q230 138 276 110 M190 154 Q232 124 270 156" /><Text x={230} y={202} size={20}>ball</Text></>,
    parts: beats.map((beat, i) => {
      const [x, y] = at[i];
      return (
        <g key={beat.id}>
          <Move dx={x < 230 ? -60 : 60}><Tile x={x} y={y} w={92} text={beat.label!} color={CYCLE[i]} /></Move>
          <Arrow x1={x + (x < 230 ? 44 : -44)} y1={y + (y < 128 ? 14 : -14)} x2={230 + (x < 230 ? -52 : 52)} y2={128 + (y < 128 ? -32 : 32)} color={CYCLE[i]} />
        </g>
      );
    }),
  };
};

/** A tile drops in to take another's place, or to join two sentences. */
export const swap: Draw = ({ styleId }) => {
  if (styleId === 'conjunctions') {
    return {
      w: 460, h: 200,
      parts: [
        <g key="two"><Pop><Tile x={110} y={34} w={180} text="I like milk." color={CHALK.blue} size={19} /></Pop><Pop><Tile x={340} y={34} w={180} text="I like bread." color={CHALK.green} size={19} /></Pop></g>,
        <g key="join"><Move dy={-70}><Tile x={225} y={100} w={70} text="and" color={CHALK.yellow} /></Move><Arrow x1={120} y1={60} x2={180} y2={92} /><Arrow x1={330} y1={60} x2={270} y2={92} color={CHALK.green} /></g>,
        <g key="one" data-anim="write"><text x={230} y={172} fontSize={26} fill={CHALK.white} textAnchor="middle">I like milk <tspan fill={CHALK.yellow}>and</tspan> bread.</text></g>,
      ],
    };
  }
  const rows: [string, string, string][] = [['Ravi', 'He', 'is kind.'], ['Meena', 'She', 'can sing.'], ['The books', 'They', 'are new.']];
  const row = (i: number, withSwap: boolean) => (
    <g>
      <Pop><Tile x={80} y={36 + i * 62} w={120} text={rows[i][0]} color={CHALK.blue} size={19} /></Pop>
      {withSwap && <g><Arrow x1={146} y1={36 + i * 62} x2={196} y2={36 + i * 62} color={CHALK.yellow} /><Move dx={-140}><Tile x={240} y={36 + i * 62} w={74} text={rows[i][1]} /></Move></g>}
      <g data-anim="write"><text x={292} y={37 + i * 62} fontSize={20} fill={CHALK.white} dominantBaseline="middle">{rows[i][2]}</text></g>
    </g>
  );
  return {
    w: 420, h: 196,
    parts: [
      <g key="noun">{row(0, false)}</g>,
      <g key="swap"><Arrow x1={146} y1={36} x2={196} y2={36} color={CHALK.yellow} /><Move dx={-140}><Tile x={240} y={36} w={74} text="He" /></Move></g>,
      <g key="more">{row(1, true)}{row(2, true)}</g>,
    ],
  };
};

export const plural: Draw = () => ({
  w: 460, h: 180,
  back: <Dashed d="M150 10 V170" />,
  parts: [
    <g key="one"><Pop><Pic x={75} y={70} size={56} art={ICONS.cat} /></Pop><g data-anim="write"><text x={75} y={146} fontSize={28} fill={CHALK.white} textAnchor="middle">one cat</text></g></g>,
    <g key="many">{[210, 290, 370].map((x) => <Move key={x} dx={460 - x}><Pic x={x} y={70} size={56} art={ICONS.cat} /></Move>)}</g>,
    <g key="s"><g data-anim="write"><text x={290} y={146} fontSize={28} fill={CHALK.white} textAnchor="middle">many cat<tspan fill={CHALK.yellow} fontWeight={700} fontSize={36}>s</tspan></text></g><Line d="M306 164 h46" color={CHALK.yellow} /></g>,
  ],
});

export const preposition: Draw = ({ beats }) => ({
  w: 520, h: 210,
  parts: beats.map((beat, i) => {
    const x = 65 + i * 128;
    const ball = { on: [x, 62], under: [x, 148], in: [x, 100], beside: [x + 46, 112] }[beat.id as 'on'];
    return (
      <g key={beat.id}>
        {beat.id === 'under' ? <Line d={`M${x - 42} 106 H${x + 42} M${x - 34} 106 V166 M${x + 34} 106 V166`} color={CHALK.orange} width={5} />
          : beat.id === 'in' ? <Line d={`M${x - 34} 76 L${x - 28} 134 H${x + 28} L${x + 34} 76`} color={CHALK.orange} width={5} />
            : <Box x={x - (beat.id === 'beside' ? 46 : 32)} y={80} w={64} h={54} color={CHALK.orange} r={4} />}
        <Move dy={-56}><circle cx={ball[0]} cy={ball[1]} r={16} fill={CHALK.pink} /></Move>
        <g data-anim="write"><text x={x} y={194} fontSize={24} fill={CHALK.yellow} textAnchor="middle">{beat.label}</text></g>
      </g>
    );
  }),
});

export const punctuation: Draw = () => ({
  w: 440, h: 230,
  parts: ([['I like mangoes', '.'], ['Where is my bag', '?'], ['What a big tree', '!'], ['I have a pen, a book and a bag', '.']] as const).map(([line, mark], i) => (
    <g key={line}>
      <g data-anim="write"><text x={20} y={34 + i * 54} fontSize={21} fill={CHALK.white} dominantBaseline="middle">{i === 3 ? <>I have a pen<tspan fill={CHALK.yellow} fontSize={32} fontWeight={700}>,</tspan> a book and a bag.</> : line}</text></g>
      {i < 3 && <g><Pop><text x={360} y={34 + i * 54} fontSize={42} fill={CHALK.yellow} fontWeight={700} textAnchor="middle" dominantBaseline="middle">{mark}</text></Pop><Ring x={360} y={34 + i * 54} r={24} color={CYCLE[i + 1]} /></g>}
    </g>
  )),
});

/** Two friends and what they say. */
export const story: Draw = ({ styleId, en }) => {
  if (styleId === 'speech') {
    return {
      w: 500, h: 250,
      parts: [
        <g key="direct"><Kid x={70} y={105} arms="out" color={CHALK.pink} /><Bubble x={230} y={42} w={250} text={'Meena said, "I am happy."'} color={CHALK.pink} /></g>,
        <g key="report"><Kid x={430} y={235} arms="up" color={CHALK.blue} /><Bubble x={230} y={160} w={300} text="Meena said that she was happy." color={CHALK.blue} /></g>,
      ],
    };
  }
  const panel = (i: number, title: string, first: string, second: string, prop: string) => {
    const x = 8 + i * 182;
    return (
      <g key={title}>
        <Box x={x} y={8} w={170} h={188} color={CYCLE[i]} />
        <Bubble x={x + 60} y={36} w={96} text={first} color={CHALK.pink} />
        <Bubble x={x + 112} y={82} w={96} text={second} color={CHALK.blue} />
        <Kid x={x + 40} y={186} arms={i === 2 ? 'up' : 'out'} color={CHALK.pink} />
        <Move dx={i === 0 ? 40 : 0}><Kid x={x + 130} y={186} arms={i === 2 ? 'up' : 'down'} color={CHALK.blue} /></Move>
        <Pop><Pic x={x + 85} y={prop === ICONS.question ? 140 : 170} size={26} art={prop} /></Pop>
        {en && <Text x={x + 85} y={218} color={CYCLE[i]}>{title}</Text>}
      </g>
    );
  };
  return {
    w: 554, h: 234,
    parts: [
      panel(0, 'Beginning', 'Hello!', 'Hi!', ICONS.ball),
      panel(1, 'Middle', 'Oh no!', 'What now?', ICONS.question),
      panel(2, 'End', 'We did it!', 'Hurray!', ICONS.star),
    ],
  };
};

/** A page written one part at a time. */
export const sheet: Draw = ({ beats, styleId }) => {
  const letter = styleId === 'letter-writing';
  return {
    w: 420, h: 300,
    back: <><Box x={60} y={8} w={300} h={282} r={8} /><Line d="M330 8 L360 38 L330 38 Z" /></>,
    parts: beats.map((beat, i) => {
      const y = 36 + i * 66;
      const x = letter && (i === 0 || i === 3) ? 340 : 84;
      return (
        <g key={beat.id}>
          <g data-anim="write"><text x={x} y={y} fontSize={19} fill={CYCLE[i]} textAnchor={x > 200 ? 'end' : 'start'}>{beat.label}</text></g>
          {(letter ? i === 2 : i > 0) && <Line d={`M84 ${y + 18} q30 -6 60 0 t60 0 t60 0 t40 0 M84 ${y + 36} q30 -6 60 0 t60 0 t30 0`} color="rgb(245 248 242 / 0.6)" width={2} />}
        </g>
      );
    }),
  };
};
