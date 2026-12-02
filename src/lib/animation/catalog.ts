/**
 * Every animation style the board knows. Order matters: the first style whose
 * `ask` matches wins, so narrower ideas come before wider ones.
 *
 * Tamil and Telugu words are given for common ideas only and await a native
 * speaker's check. \b does not work in those scripts, so they are plain parts.
 */
import { LETTER_WORDS } from '../teaching/builtin/letters-data';
import * as read from './numbers';
import type { Beat, Params, Style } from './types';

const b = (id: string, cue?: RegExp, label?: string, art?: string): Beat => ({ id, cue, label, art });
const box = (id: string, label: string, cue: RegExp, ...items: [string, string][]): Beat => ({ id, cue, label, items: items.map(([art, name]) => ({ art, name })) });
const n = (params: Params, i: number) => params.numbers![i];

// ───────────────────────── maths ─────────────────────────

const MATHS: Style[] = [
  {
    id: 'column-add', area: 'maths', layout: 'board', title: 'Adding in columns', covers: ['column_math'],
    ask: /\d\s*(\+|plus)\s*\d|column addition|carry(ing)?\b/i, params: read.column('+'),
    visual: (p) => ({ visual: { kind: 'column_math', a: n(p, 0), b: n(p, 1), op: '+' } }), beats: [b('write')],
  },
  {
    id: 'column-subtract', area: 'maths', layout: 'board', title: 'Subtracting in columns', covers: ['column_math'],
    ask: /\d\s*(-|−|minus)\s*\d|borrow(ing)?\b/i, params: read.column('-'),
    visual: (p) => ({ visual: { kind: 'column_math', a: n(p, 0), b: n(p, 1), op: '-' } }), beats: [b('write')],
  },
  {
    id: 'number-line', area: 'maths', layout: 'board', title: 'Jumping on a number line', covers: ['number_line'],
    ask: /number line/i, said: /number line/i, params: (t, g) => read.addition(t, g), example: { numbers: [2, 3] },
    visual: (p) => ({ visual: { kind: 'number_line', min: 0, max: Math.max(10, n(p, 0) + n(p, 1) + 2), step: 1 }, jump: [n(p, 0), n(p, 0) + n(p, 1)] }), beats: [b('jump')],
  },
  {
    id: 'percent', area: 'maths', layout: 'percent', title: 'Parts of a hundred', covers: ['fraction'],
    ask: /per ?cent|percentage|decimal|hundredths|\d\s*%/i, params: read.within(1, 100), example: { numbers: [25] },
    beats: [b('grid', /hundred|whole|square/i), b('shade', /shade|colou?r|part|out of/i), b('write', /per ?cent|decimal|point|%/i)],
  },
  {
    id: 'fraction', area: 'maths', layout: 'board', title: 'Equal parts', covers: ['fraction'],
    ask: /fraction|\bhalf\b|halves|quarter|\d\/\d|பின்ன|భిన్న/i, params: read.fraction, example: { numbers: [1, 2] },
    visual: (p) => ({ visual: { kind: 'fraction', numerator: n(p, 0), denominator: n(p, 1), model: 'circle' } }), beats: [b('cut')],
  },
  {
    id: 'money', area: 'maths', layout: 'board', title: 'Counting rupees', covers: ['money'],
    ask: /rupees?|coins?|\bmoney\b|paise/i, example: {}, visual: () => ({ visual: { kind: 'money', values: [10, 5, 2, 1] } }), beats: [b('coins')],
  },
  {
    id: 'add', area: 'maths', layout: 'join', title: 'Putting together', covers: ['objects', 'column_math', 'compare'], then: ['number-line'],
    ask: /\d\s*(\+|plus)\s*\d|\b(addition|adding|add)\b|கூட்டல்|కూడిక|సంకలన/i, params: read.addition, example: { numbers: [3, 2] },
    beats: [b('first', /first|we have|start|here (is|are)/i), b('arrive', /more|come|join|arriv|add/i), b('count', /count|altogether|together|in all|total/i), b('equation', /\bequals\b|equal to|=|answer|\bmakes\b|\bso\b/i)],
  },
  {
    id: 'subtract', area: 'maths', layout: 'takeaway', title: 'Taking away', covers: ['objects', 'column_math', 'compare'],
    ask: /\d\s*(-|−|minus)\s*\d|subtract|take away|takeaway|\bminus\b|கழித்தல்|తీసివేత|వ్యవకలన/i, params: read.subtraction, example: { numbers: [5, 2] },
    beats: [b('start', /first|we have|start|here (is|are)/i), b('leave', /away|go|take|remove|gave|ate/i), b('left', /count|left|remain/i), b('equation', /equals?\b|=|answer|\bso\b/i)],
  },
  {
    id: 'factors', area: 'maths', layout: 'board', title: 'Factors make rectangles', covers: ['array'],
    ask: /\bfactors?\b|\bmultiples?\b/i, params: read.within(2, 36), example: { numbers: [12] },
    visual: (p) => { const total = n(p, 0); let rows = Math.floor(Math.sqrt(total)); while (rows > 1 && total % rows) rows--; return { visual: { kind: 'array', rows, cols: Math.min(12, total / rows), object: 'dot' } }; }, beats: [b('array')],
  },
  {
    id: 'multiply', area: 'maths', layout: 'groups', title: 'Equal groups', covers: ['array', 'sharing', 'column_math'],
    ask: /\d\s*(×|x|\*|times)\s*\d|multipl|times table|table of|equal groups|பெருக்கல்|గుణకార/i, params: read.groups, example: { numbers: [3, 4] },
    beats: [b('one', /one group|a group|each group|first/i), b('all', /\d groups|equal groups|more groups|three|plates|baskets/i), b('sum', /\badd|\+/i), b('times', /times|multipl|×|short way|\bmakes\b|\bequals\b/i)],
  },
  {
    id: 'divide', area: 'maths', layout: 'board', title: 'Sharing equally', covers: ['sharing'],
    ask: /\d\s*÷\s*\d|divi(de|ding|sion)|shar(e|ing)\b.*\b(equally|among|between)|வகுத்தல்|భాగహార/i, params: read.sharing, example: { numbers: [12, 3] },
    visual: (p) => ({ visual: { kind: 'sharing', total: n(p, 0), groups: n(p, 1), object: 'mango' } }), beats: [b('deal')],
  },
  {
    id: 'perimeter', area: 'maths', layout: 'grid', title: 'Walking the boundary', then: ['area'],
    ask: /perimeter|boundary length/i, params: read.sides(2, 10, 6), example: { numbers: [5, 3] },
    beats: [b('shape', /rectangle|shape|garden|field/i), b('walk', /walk|boundary|side|around|edge/i), b('total', /add|total|perimeter is|=/i)],
  },
  {
    id: 'area', area: 'maths', layout: 'grid', title: 'Filling with squares',
    ask: /\barea (of|and)\b|(teach me|what is|find\w*) (the )?area\b/i, said: /\barea of\b/i, params: read.sides(2, 10, 6), example: { numbers: [5, 3] },
    beats: [b('shape', /rectangle|shape|floor/i), b('fill', /square|fill|cover|row/i), b('total', /multipl|count|area is|=/i)],
  },
  {
    id: 'volume', area: 'maths', layout: 'volume', title: 'Building with cubes',
    ask: /\bvolume\b|unit cubes/i, params: read.sides(3, 4, 4), example: { numbers: [3, 2, 2] },
    beats: [b('one', /one cube|a cube|unit/i), b('row', /row/i), b('layer', /layer|floor/i), b('stack', /stack|height|volume is|total/i)],
  },
  {
    id: 'angles', area: 'maths', layout: 'angles', title: 'Opening an angle',
    ask: /\bangles?\b|acute|obtuse/i, said: /acute angle|right angle|obtuse angle/i,
    beats: [b('rays', /ray|arm|meet|point/i), b('acute', /acute|small/i, 'acute'), b('right', /right|square corner/i, 'right'), b('obtuse', /obtuse|wide|big/i, 'obtuse')],
  },
  {
    id: 'transform', area: 'maths', layout: 'transform', title: 'Slide, turn and flip',
    ask: /symmetr|transform|reflect|slide.*(turn|flip)|rotat\w* .*shape/i,
    beats: [b('shape', /shape|start/i), b('slide', /slide|move/i, 'slide'), b('turn', /turn|rotat/i, 'turn'), b('flip', /flip|mirror|reflect|symmetr/i, 'flip')],
  },
  {
    id: 'pattern', area: 'maths', layout: 'board', title: 'What comes next', covers: ['pattern'],
    ask: /\bpatterns?\b/i, visual: () => ({ visual: { kind: 'pattern', items: ['star', 'moon', 'star', 'moon', 'star', 'moon'], missingLast: true } }), example: {}, beats: [b('row')],
  },
  {
    id: 'shapes', area: 'maths', layout: 'board', title: 'Drawing a shape', covers: ['shape'],
    ask: /\bshapes\b|circle|square|triangle|rectangle|pentagon|hexagon|corners|வடிவ|ఆకార/i,
    params: (t) => ({ word: /circle|square|triangle|rectangle|pentagon|hexagon|oval|star|rhombus|semicircle/i.exec(t)?.[0].toLowerCase() ?? 'triangle' }),
    visual: (p) => ({ visual: { kind: 'shape', shape: p.word as 'triangle', color: 'yellow', showSides: p.word !== 'circle' && p.word !== 'oval', showCorners: true, label: p.word } }), beats: [b('draw')],
  },
  {
    id: 'clock', area: 'maths', layout: 'board', title: 'Reading the clock', covers: ['clock'],
    ask: /clock|o'clock|(read|tell)\w* (the )?time|elapsed time|half past|quarter past/i,
    params: (t) => { const found = /(?<!\d)(1[0-2]|[1-9])(?::([0-5]\d)| o'clock)/i.exec(t); return found ? { numbers: [Number(found[1]), Number(found[2] ?? 0)] } : null; }, example: { numbers: [3, 0] },
    visual: (p) => ({ visual: { kind: 'clock', hour: n(p, 0), minute: n(p, 1) } }), beats: [b('face')],
  },
  {
    id: 'measure', area: 'maths', layout: 'board', title: 'Measuring length', covers: ['ruler'],
    ask: /measur|\blength\b|ruler|centimet|capacity/i, example: {}, visual: () => ({ visual: { kind: 'ruler', object: 'pencil', lengthCm: 8 } }), beats: [b('ruler')],
  },
  {
    id: 'place-value', area: 'maths', layout: 'board', title: 'Places and values', covers: ['place_value'],
    ask: /place value|tens and ones|lakhs?|large numbers|(two|three) digit numbers|numbers to \d{3,}/i, params: read.within(10, 99999), example: { numbers: [352] },
    visual: (p) => ({ visual: { kind: 'place_value', value: n(p, 0) } }), beats: [b('places')],
  },
  {
    id: 'chart', area: 'maths', layout: 'board', title: 'Reading a bar chart', covers: ['bar_chart'],
    ask: /bar chart|graphs?\b|pictograph|\bdata\b/i, example: {},
    visual: () => ({ visual: { kind: 'bar_chart', title: 'Fruit we like (example)', bars: [{ label: 'Mango', value: 8 }, { label: 'Banana', value: 5 }, { label: 'Apple', value: 3 }] } }), beats: [b('bars')],
  },
  {
    id: 'compare', area: 'maths', layout: 'board', title: 'Which is more', covers: ['compare'],
    ask: /compar|bigger|smaller|greater|more and less/i, example: {},
    visual: () => ({ visual: { kind: 'compare', left: { object: 'apple', count: 5 }, right: { object: 'mango', count: 3 } } }), beats: [b('sides')],
  },
  {
    id: 'counting', area: 'maths', layout: 'board', title: 'Counting one by one', covers: ['objects', 'number'],
    ask: /\bcount(ing)?\b|numbers? (from )?\d|numbers? \d+ to|எண்கள்|సంఖ్య/i, params: read.upTo(20), example: { numbers: [5] },
    visual: (p) => ({ visual: { kind: 'objects', object: 'star', count: n(p, 0) } }), beats: [b('count')],
  },
];

// ───────────────────────── science ─────────────────────────

const SCIENCE: Style[] = [
  {
    id: 'photosynthesis', area: 'science', layout: 'photosynthesis', title: 'How a leaf makes food', covers: ['plant'],
    ask: /photosynthesis|plants? (make|prepare)s? (their |its )?(own )?food|(plants?|leaf|leaves).*sunlight|sunlight.*(plants?|leaf|leaves)|ஒளிச்சேர்க்கை|కిరణజన్య/i,
    beats: [b('sun', /sun|light|ஒளி|కాంతి/i, 'sunlight'), b('water', /water|root|நீர்|నీరు/i, 'water'), b('air', /air|carbon|காற்ற|గాలి/i, 'air'), b('food', /food|sugar|உணவு|ఆహార/i, 'food'), b('oxygen', /oxygen|breathe out|ஆக்சிஜன்|ఆక్సిజన్/i, 'oxygen')],
  },
  {
    id: 'plant-parts', area: 'science', layout: 'board', title: 'Parts of a plant', covers: ['plant'],
    ask: /parts? of (a |the )?plant|part of a plant|plants around us|about plants/i, example: {},
    visual: () => ({ visual: { kind: 'plant', sunlight: false, water: false, air: false } }), beats: [b('plant')],
  },
  {
    id: 'plant-growth', area: 'science', layout: 'growth', title: 'From seed to plant',
    ask: /life ?cycle of (a |the )?plant|(plant|seed|tree|sprout)s?\b.*(grow|germinat)|(grow|germinat)\w*.*\b(plant|seed|tree)|germination|(செடி|தாவரம்|விதை).*(வளர|முளை)|(మొక్క|విత్తన).*(పెరుగ|మొలక|మొలకెత్త)/i,
    said: /seed.*(sprout|root)|germinat/i,
    beats: [b('seed', /seed|விதை|విత్తన/i, 'seed'), b('root', /root|வேர்|వేరు|వేర్లు/i, 'root'), b('sprout', /sprout|shoot|முளை|మొలక/i, 'sprout'), b('stem', /stem|taller|தண்டு|కాండ/i, 'stem'), b('leaf', /lea(f|ves)|இலை|ఆకు/i, 'leaves')],
  },
  {
    id: 'water-save', area: 'evs', layout: 'sort', title: 'Using and saving water',
    ask: /sav\w* water|why water is important|water is important|use and save water/i, example: {},
    beats: [
      box('use', 'We use water', /drink|cook|wash|bath|use/i, ['🥤', 'drink'], ['🍲', 'cook'], ['🧼', 'wash']),
      box('save', 'We save water', /save|close|tap|waste|bucket/i, ['🚰', 'close taps'], ['🪣', 'use a bucket'], ['🌧️', 'store rain']),
    ],
  },
  {
    id: 'weather', area: 'evs', layout: 'panels', title: 'Weather and seasons',
    ask: /weather|seasons?\b|summer|monsoon|winter|பருவ|ఋతు|రుతువు|వాతావరణ/i,
    beats: [b('summer', /summer|hot|sunny|கோடை|వేసవి/i, 'summer', '☀️'), b('monsoon', /monsoon|rain|மழை|వర్ష/i, 'monsoon', '🌧️'), b('winter', /winter|cold|குளிர்|శీతా|చలి/i, 'winter', '❄️'), b('windy', /wind|cloudy|காற்ற|గాలి/i, 'windy', '🌬️')],
  },
  {
    id: 'rain', area: 'science', layout: 'rain', title: 'The journey of water', covers: ['water_cycle'],
    ask: /\brain(s|ing|fall)?\b|water cycle|evaporat|cloud|condens|மழை|மேக|వర్ష|వాన|మేఘ|நீர்ச் ?சுழற்சி|జల ?చక్ర/i, said: /water cycle|evaporat/i,
    beats: [b('sun', /\bsun\b|heat|warm|sea|river|சூரிய|సూర్య/i, 'sun and sea'), b('vapour', /vapou?r|evaporat|rises?|steam|ஆவி|ఆవిరి/i, 'evaporation'), b('cloud', /cloud|cool|condens|மேக|మేఘ/i, 'cloud'), b('rain', /\brain|fall|drops?|heavy|மழை|వర్ష|వాన/i, 'rain'), b('collect', /flows?|back|collect|again|ஆறு|నది/i, 'collection')],
  },
  {
    id: 'matter', area: 'science', layout: 'matter', title: 'Solid, liquid and gas',
    ask: /states? of (matter|water)|solids?.*liquids?|liquid.*gas|melt|freez|boil|ice.*steam|ice, water|பனி.*உருக|ఘన.*ద్రవ/i, said: /melts?\b|evaporates into/i,
    beats: [b('solid', /solid|ice|packed|freez|திட|ఘన|మంచు/i, 'solid'), b('liquid', /liquid|melt|water|flow|திரவ|ద్రవ/i, 'liquid'), b('gas', /gas|steam|boil|vapou?r|வாயு|వాయు|ఆవిరి/i, 'gas')],
  },
  {
    id: 'solar', area: 'science', layout: 'orbit', title: 'Our solar system',
    ask: /solar system|planets?\b|சூரியக் ?குடும்ப|సౌర ?కుటుంబ|గ్రహ/i,
    beats: [b('sun', /\bsun\b|middle|centre|center|சூரிய|సూర్య/i, 'Sun'), b('inner', /mercury|venus|closest|புதன்|வெள்ளி|బుధ|శుక్ర/i, 'Mercury, Venus'), b('earth', /earth|mars|பூமி|భూమి/i, 'Earth, Mars'), b('outer', /jupiter|saturn|uranus|neptune|far|outer|வியாழன்|గురు|శని/i, 'giant planets')],
  },
  {
    id: 'day-night', area: 'science', layout: 'daynight', title: 'Day and night', then: ['moon'],
    ask: /day,? (and )?(the )?night|night and day|sunrise|sunset|earth (spins|rotat)|பகல்.*இரவு|పగలు.*రాత్రి/i,
    beats: [b('sun', /\bsun\b|shine|சூரிய|సూర్య/i, 'Sun'), b('day', /\bday\b|light|பகல்|పగలు/i, 'day'), b('night', /night|dark|இரவு|రాత్రి/i, 'night'), b('spin', /spin|turn|rotat|சுழ|తిరుగు/i, 'Earth spins')],
  },
  {
    id: 'moon', area: 'science', layout: 'moon', title: 'Shapes of the Moon',
    ask: /phases? of the moon|moon.*phase|why does the moon/i, said: /full moon|new moon|crescent/i,
    beats: [b('new', /new moon|dark/i, 'new moon'), b('crescent', /crescent|thin/i, 'crescent'), b('half', /half/i, 'half'), b('full', /full/i, 'full moon')],
  },
  {
    id: 'shadow', area: 'science', layout: 'shadow', title: 'Light and shadow',
    ask: /shadow|how light\b|light travels|light and shadow|நிழல்|నీడ/i,
    beats: [b('light', /light|torch|lamp|straight|ஒளி|కాంతి/i, 'light'), b('block', /block|object|stops?|ball|தடு|అడ్డ/i, 'object'), b('shadow', /shadow|dark|நிழல்|నీడ/i, 'shadow'), b('bigger', /closer|bigger|longer|grows/i, 'closer: bigger')],
  },
  {
    id: 'magnet', area: 'science', layout: 'magnet', title: 'What a magnet does',
    ask: /magnet|காந்த|అయస్కాంత/i,
    beats: [b('magnet', /magnet|pole|காந்த|అయస్కాంత/i, 'magnet'), b('pull', /pulls?|attract|iron|pins?|ஈர்|ఆకర్ష/i, 'iron: pulled'), b('not', /not|wood|paper|plastic/i, 'wood: stays'), b('poles', /unlike|like poles|repel|push/i, 'unlike poles pull')],
  },
  {
    id: 'machines', area: 'science', layout: 'machines', title: 'Simple machines',
    ask: /simple machines?|lever|pulley|\bramp\b|inclined plane/i,
    beats: [b('lever', /lever|see-?saw/i, 'lever'), b('pulley', /pulley|rope|well/i, 'pulley'), b('ramp', /ramp|slope|inclined/i, 'ramp')],
  },
  {
    id: 'force', area: 'science', layout: 'force', title: 'Push and pull',
    ask: /\bforces?\b|push(es|ing)?\b|\bpull|\bmotion\b|friction|gravity|விசை|బలం/i,
    beats: [b('rest', /still|rest|not moving|box/i, 'at rest'), b('push', /push/i, 'push'), b('pull', /pull/i, 'pull'), b('stop', /stop|friction|slow/i, 'friction')],
  },
  {
    id: 'breathe', area: 'science', layout: 'breathe', title: 'How we breathe', then: ['digest'],
    ask: /breath|lungs?\b|respirat|சுவாச|శ్వాస/i,
    beats: [b('nose', /nose|enters?/i, 'nose'), b('in', /breathe in|inhale|air (goes|comes) in|lungs/i, 'breathe in'), b('out', /breathe out|exhale|out/i, 'breathe out')],
  },
  {
    id: 'digest', area: 'science', layout: 'path', title: 'The journey of food',
    ask: /digest|journey of food|stomach|செரிமான|జీర్ణ/i, said: /stomach|intestine/i,
    beats: [b('mouth', /mouth|chew|teeth|வாய்|నోరు/i, 'mouth', '👄'), b('pipe', /food pipe|swallow|oesophagus/i, 'food pipe', '〰️'), b('stomach', /stomach|வயிறு|పొట్ట|జీర్ణాశయ/i, 'stomach', '🥣'), b('small', /small intestine|absor/i, 'small intestine', '🌀'), b('large', /large intestine|waste/i, 'large intestine', '➰')],
  },
  {
    id: 'senses', area: 'science', layout: 'sort', title: 'Our five senses',
    ask: /senses\b|sense organs?|புலன்|ఇంద్రియ/i,
    beats: [box('see', 'see', /see|eye/i, ['👁️', 'eyes'], ['🌈', 'colours']), box('hear', 'hear', /hear|ear/i, ['👂', 'ears'], ['🔔', 'bell']), box('smell', 'smell', /smell|nose/i, ['👃', 'nose'], ['🌸', 'flower']), box('taste', 'taste', /taste|tongue/i, ['👅', 'tongue'], ['🥭', 'mango']), box('touch', 'touch', /touch|skin|feel/i, ['✋', 'skin'], ['🧊', 'cold'])],
  },
  {
    id: 'body', area: 'science', layout: 'board', title: 'Parts of the body', covers: ['body'],
    ask: /parts of (my |the |your )?body|human body|my body|உடல்|శరీర/i, example: {}, visual: () => ({ visual: { kind: 'body' } }), beats: [b('body')],
  },
  {
    id: 'separate', area: 'science', layout: 'separate', title: 'Separating mixtures',
    ask: /separat\w*|mixtures?|filter|siev/i,
    beats: [b('mix', /mix/i, 'mixture'), b('sieve', /siev/i, 'sieving'), b('settle', /settle|sink|pour|decant/i, 'settling'), b('filter', /filter|cloth|paper/i, 'filtering')],
  },
  {
    id: 'frog', area: 'science', layout: 'cycle', title: 'Life cycle of a frog',
    ask: /tadpole|(life ?cycle|grow|born)\w*.*\bfrog|\bfrog.*(life ?cycle|grow|born)|தவளை|కప్ప/i,
    beats: [b('eggs', /egg|spawn/i, 'eggs', '🫧'), b('tadpole', /tadpole/i, 'tadpole', 'tadpole'), b('froglet', /legs|froglet/i, 'froglet', '🦎'), b('frog', /adult|frog\b/i, 'frog', '🐸')],
  },
  {
    id: 'hen', area: 'science', layout: 'cycle', title: 'Life cycle of a hen',
    ask: /(life cycle|grow).*(hen|chick|bird)|(hen|egg).*chick/i,
    beats: [b('egg', /egg|lays?/i, 'egg', '🥚'), b('hatch', /hatch|crack/i, 'hatching', '🐣'), b('chick', /chick/i, 'chick', '🐥'), b('hen', /hen|grown/i, 'hen', '🐔')],
  },
  {
    id: 'butterfly', area: 'science', layout: 'cycle', title: 'Life cycle of a butterfly',
    ask: /caterpillar|(life ?cycle|grow|born)\w*.*butterfl|butterfl.*(life|grow|born)|^(animal )?life ?cycles?$|animal life ?cycles?|பட்டாம்பூச்சி|வண்ணத்துப்பூச்சி|సీతాకోక/i,
    beats: [b('egg', /egg|முட்டை|గుడ్డు/i, 'egg', '🥚'), b('caterpillar', /caterpillar|eats|புழு|గొంగళి/i, 'caterpillar', '🐛'), b('pupa', /pupa|cocoon|chrysalis|rests|ప్యూపా/i, 'pupa', 'pupa'), b('butterfly', /flies|adult|a butterfly (comes|flies)|பறக்க|ఎగురు/i, 'butterfly', '🦋')],
  },
  {
    id: 'air', area: 'science', layout: 'air', title: 'Air is all around',
    ask: /about air|air around|air is (all )?around|\bwind\b|^air$/i,
    beats: [b('wind', /wind|move|blow/i, 'wind'), b('kite', /kite|fly/i, 'kite'), b('balloon', /balloon|fill|space/i, 'air fills space')],
  },
];

// ───────────────────────── EVS ─────────────────────────

const EVS: Style[] = [
  {
    id: 'food-chain', area: 'evs', layout: 'path', title: 'Who eats whom',
    ask: /food chain|who eats|உணவுச் ?சங்கிலி|ఆహార ?(గొలుసు|శృంఖల)/i, said: /food chain/i,
    beats: [b('grass', /grass|plant|புல்|గడ్డి/i, 'grass', '🌿'), b('hopper', /grasshopper|insect|வெட்டுக்கிளி|మిడత/i, 'grasshopper', '🦗'), b('frog', /frog|தவளை|కప్ప/i, 'frog', '🐸'), b('snake', /snake|பாம்பு|పాము/i, 'snake', '🐍'), b('eagle', /eagle|hawk|கழுகு|గద్ద/i, 'eagle', '🦅')],
  },
  {
    id: 'food-source', area: 'evs', layout: 'sort', title: 'Where food comes from',
    ask: /where (does )?(our )?food comes?|food comes from|food we eat/i,
    beats: [box('plants', 'From plants', /plant|farm|rice|fruit|vegetable/i, ['🍚', 'rice'], ['🍎', 'apple'], ['🥕', 'carrot']), box('animals', 'From animals', /animal|milk|egg|cow|hen/i, ['🥛', 'milk'], ['🥚', 'egg'], ['🍯', 'honey'])],
  },
  {
    id: 'diet', area: 'evs', layout: 'sort', title: 'A balanced plate',
    ask: /balanced diet|healthy food|food and health|fruits and vegetables/i,
    beats: [box('energy', 'Energy', /energy|rice|roti|banana/i, ['🍚', 'rice'], ['🫓', 'roti'], ['🍌', 'banana']), box('grow', 'Growth', /grow|strong|protein|milk|dal|egg/i, ['🥛', 'milk'], ['🥚', 'egg'], ['🫘', 'beans']), box('protect', 'Protect', /protect|vegetable|fruit|healthy/i, ['🥬', 'greens'], ['🍎', 'apple'], ['🥕', 'carrot'])],
  },
  {
    id: 'hygiene', area: 'evs', layout: 'path', title: 'Keeping clean',
    ask: /healthy habits|keeping clean|hygiene|wash(ing)? (your |our )?hands/i,
    beats: [b('hands', /hand|soap/i, 'wash hands', '🧼'), b('teeth', /teeth|brush/i, 'brush teeth', '🪥'), b('bath', /bath/i, 'take a bath', '🛁'), b('clothes', /clothes|nails|clean/i, 'clean clothes', '👕')],
  },
  {
    id: 'habitat', area: 'evs', layout: 'sort', title: 'Animal homes',
    ask: /habitats?|animals?.*(live|homes?)|homes? of animals|வாழிட|ఆవాస/i,
    beats: [box('forest', 'forest', /forest|jungle|tiger|காடு|అడవి/i, ['🐅', 'tiger'], ['🐒', 'monkey']), box('water', 'water', /water|pond|sea|fish|நீர்|నీటి/i, ['🐟', 'fish'], ['🐢', 'turtle']), box('desert', 'desert', /desert|camel|sand|பாலைவன|ఎడారి/i, ['🐫', 'camel'], ['🦎', 'lizard']), box('tree', 'trees', /tree|nest|bird|மரம்|చెట్టు/i, ['🦜', 'parrot'], ['🪺', 'nest'])],
  },
  {
    id: 'animal-moves', area: 'evs', layout: 'sort', title: 'How animals move',
    ask: /animals?\b.*(move|eat|we see|sounds?)|how animals|about animals|^animals/i,
    beats: [box('walk', 'walk', /walk|run|legs/i, ['🐘', 'elephant'], ['🐈', 'cat']), box('fly', 'fly', /fly|wings/i, ['🦜', 'parrot'], ['🦋', 'butterfly']), box('swim', 'swim', /swim|fins/i, ['🐟', 'fish'], ['🦆', 'duck']), box('crawl', 'crawl', /crawl|slither|creep/i, ['🐍', 'snake'], ['🐛', 'caterpillar'])],
  },
  {
    id: 'living', area: 'evs', layout: 'sort', title: 'Living and non-living',
    ask: /living and non-?living|living things|non-?living|உயிரு|సజీవ|నిర్జీవ/i,
    beats: [box('living', 'Living', /(?<!non[- ]?)living|grow|breathe|eat|உயிருள்ள|సజీవ/i, ['🌳', 'tree'], ['🐕', 'dog'], ['🧒', 'child']), box('nonliving', 'Non-living', /non[- ]?living|do not grow|உயிரற்ற|నిర్జీవ/i, ['🪨', 'rock'], ['🪑', 'chair'], ['⚽', 'ball'])],
  },
  {
    id: 'recycle', area: 'evs', layout: 'sort', title: 'Sorting waste',
    ask: /recycl|\bwaste\b|garbage|rubbish|dustbin|மறுசுழற்சி|குப்பை|రీసైక్|చెత్త/i,
    beats: [box('wet', 'Wet waste', /wet|peel|food|green/i, ['🍌', 'peel'], ['🥬', 'leaves']), box('paper', 'Paper', /paper|cardboard/i, ['📰', 'newspaper'], ['📦', 'box']), box('plastic', 'Plastic, metal', /plastic|metal|tin|bottle/i, ['🧴', 'bottle'], ['🥫', 'tin']), box('new', 'New again', /new|again|recycled|reuse/i, ['♻️', 'recycle'], ['📓', 'new book'])],
  },
  {
    id: 'resources', area: 'evs', layout: 'sort', title: "Saving nature's gifts",
    ask: /natural resources|conserv|resources/i,
    beats: [box('water', 'Water', /water|tap/i, ['💧', 'water'], ['🚰', 'close tap']), box('trees', 'Forests', /tree|forest|paper/i, ['🌳', 'trees'], ['🌱', 'plant more']), box('power', 'Energy', /electric|energy|light|fuel/i, ['💡', 'switch off'], ['🚲', 'cycle'])],
  },
  {
    id: 'transport', area: 'evs', layout: 'lanes', title: 'Ways to travel',
    ask: /transport|vehicles?|ways to travel|போக்குவரத்து|రవాణా/i,
    beats: [b('road', /road|bus|car|cycle|சாலை|రోడ్డు/i, 'road', '🚌'), b('rail', /rail|train|ரயில்|రైలు/i, 'rail', '🚆'), b('water', /water|boat|ship|கப்பல்|படகு|పడవ|నీటి/i, 'water', '⛵'), b('air', /\bair\b|sky|plane|helicopter|வான|విమాన/i, 'air', '✈️')],
  },
  {
    id: 'helpers', area: 'evs', layout: 'sort', title: 'People who help us',
    ask: /community helpers?|people who help|who helps (us)?|helpers/i,
    beats: [box('farmer', 'grows food', /farmer|food/i, ['🧑‍🌾', 'farmer'], ['🌾', 'crops']), box('doctor', 'keeps us well', /doctor|nurse|sick/i, ['🧑‍⚕️', 'doctor'], ['🩺', 'care']), box('teacher', 'helps us learn', /teacher|learn/i, ['🧑‍🏫', 'teacher'], ['📘', 'books']), box('fire', 'puts out fires', /fire/i, ['🧑‍🚒', 'firefighter'], ['🚒', 'engine']), box('post', 'brings letters', /post|letter/i, ['📮', 'post'], ['✉️', 'letters'])],
  },
  {
    id: 'family', area: 'evs', layout: 'sort', title: 'My family',
    ask: /famil(y|ies)|குடும்ப|కుటుంబ/i,
    beats: [box('grand', 'grandparents', /grand/i, ['👵', 'grandmother'], ['👴', 'grandfather']), box('parents', 'parents', /mother|father|parent|amma|appa/i, ['👩', 'mother'], ['👨', 'father']), box('children', 'children', /child|brother|sister|me\b/i, ['👧', 'girl'], ['👦', 'boy'])],
  },
  {
    id: 'map', area: 'evs', layout: 'map', title: 'Reading a map',
    ask: /\bmaps?\b|north.*south|directions? on|வரைபட|పటం/i,
    beats: [b('compass', /north|south|east|west|direction|compass/i, 'compass'), b('places', /school|house|home|park|place|symbol/i, 'places'), b('route', /path|route|walk|go|road/i, 'route')],
  },
  {
    id: 'nature', area: 'evs', layout: 'nature', title: 'In nature',
    ask: /\bnature\b|environment|இயற்கை|ప్రకృతి/i,
    beats: [b('land', /land|hill|ground|soil/i, 'land'), b('sun', /sun|sky/i, 'sky'), b('water', /water|river|pond/i, 'water'), b('trees', /tree|plant|forest/i, 'trees'), b('animals', /animal|bird/i, 'animals')],
  },
];

// ───────────────────────── English ─────────────────────────

const WORDS = ['cat', 'bat', 'hat', 'sun', 'cup', 'bus', 'pig', 'pen', 'dog', 'hen'];
export const WORD_ART: Record<string, string> = { cat: '🐱', bat: '🦇', hat: '🎩', sun: '☀️', cup: '☕', bus: '🚌', pig: '🐷', pen: '🖊️', dog: '🐶', hen: '🐔' };

const ENGLISH: Style[] = [
  {
    id: 'letter-writing', area: 'english', layout: 'sheet', title: 'Parts of a letter',
    ask: /write a letter|letter writing/i,
    beats: [b('date', /address|date/i, 'Address and date'), b('greeting', /greet|dear/i, 'Dear ...,'), b('body', /body|message|tell/i, 'Your message'), b('ending', /end|yours|sign|name/i, 'Yours lovingly,')],
  },
  {
    id: 'paragraph', area: 'english', layout: 'sheet', title: 'Planning your writing',
    ask: /paragraph|plan a story|story writing|how to plan/i,
    beats: [b('title', /title|idea|topic/i, 'One big idea'), b('begin', /begin|first|start/i, 'Beginning'), b('middle', /middle|then|detail/i, 'Middle'), b('end', /end|last|finally/i, 'End')],
  },
  {
    id: 'phonics', area: 'english', layout: 'phonics', title: 'Letters make sounds',
    ask: /phonics|letter [a-z] sounds?|letter sounds?|beginning sounds?|first sounds?|sound of (each |the )?letter/i,
    params: (t) => { const letter = /\bletter\s+([a-z])\b/i.exec(t)?.[1].toUpperCase(); return letter && LETTER_WORDS[letter] ? { word: letter } : null; }, example: { word: 'B' },
    beats: [b('letter', /letter/i), b('sound', /sound|says?/i), b('word', /word|begins?|starts?/i)],
  },
  {
    id: 'rhyme', area: 'english', layout: 'wordbuild', title: 'Words that rhyme',
    ask: /rhym/i, example: { word: 'cat bat hat' },
    beats: [b('first', /cat/i), b('second', /bat/i), b('third', /hat|rhyme/i)],
  },
  {
    id: 'wordbuild', area: 'english', layout: 'wordbuild', title: 'Sounds make a word',
    ask: /three letter words|pictures? (with|and) words?|picture reading|blend|build\w* (a )?words?|word building|spell/i,
    params: (t) => { const word = t.toLowerCase().split(/[^a-z]+/).find((w) => WORDS.includes(w)); return word ? { word } : null; }, example: { word: 'cat' },
    beats: [b('letters', /letter|sound/i), b('blend', /blend|together|join/i), b('word', /word|picture|read/i)],
  },
  {
    id: 'speech', area: 'english', layout: 'story', title: 'Telling what was said',
    ask: /(direct|indirect|reported) (and indirect )?speech/i,
    beats: [b('direct', /direct|quot|exact/i), b('report', /indirect|report|said that/i)],
  },
  {
    id: 'comprehension', area: 'english', layout: 'path', title: 'Finding the answer',
    ask: /comprehension|passage|infer|find answers|reading for meaning|active reading/i,
    beats: [b('read', /read/i, 'read it all', '📖'), b('question', /question/i, 'read the question', '❓'), b('clue', /clue|find|evidence|look/i, 'find the clue', '🔍'), b('answer', /answer/i, 'say the answer', '✅')],
  },
  {
    id: 'pronouns', area: 'english', layout: 'swap', title: 'Pronouns take the place of nouns',
    ask: /pronoun|பிரதிப்பெயர்|సర్వనామ/i, said: /pronoun/i,
    beats: [b('noun', /noun|name/i), b('swap', /pronoun|instead|\bhe\b|\bshe\b|\bit\b/i), b('more', /they|more|another/i)],
  },
  {
    id: 'nouns', area: 'english', layout: 'sort', title: 'Nouns are naming words', then: ['pronouns'],
    ask: /\bnouns?\b|naming words?|name things|பெயர்ச்சொ|నామవాచక/i,
    beats: [box('people', 'People', /person|people|teacher|doctor|boy|girl|name/i, ['🧑‍🏫', 'teacher'], ['🧑‍⚕️', 'doctor'], ['👦', 'boy']), box('places', 'Places', /place|school|park|home|city/i, ['🏫', 'school'], ['🏞️', 'park'], ['🏠', 'home']), box('things', 'Things', /thing|object|ball|book|kite/i, ['⚽', 'ball'], ['📘', 'book'], ['🪁', 'kite'])],
  },
  {
    id: 'adverbs', area: 'english', layout: 'panels', title: 'Adverbs tell how',
    ask: /adverbs?|வினையடை|క్రియా ?విశేషణ/i,
    beats: [b('slowly', /slow/i, 'walks slowly', '🐢'), b('quickly', /quick|fast/i, 'runs quickly', '🐇'), b('loudly', /loud/i, 'sings loudly', '📣'), b('happily', /happ/i, 'plays happily', '😊')],
  },
  {
    id: 'verbs', area: 'english', layout: 'actions', title: 'Verbs are action words',
    ask: /\bverbs?\b|action words?|doing words?|வினைச்சொ|(^|\s)క్రియ/i,
    beats: [b('run', /run/i, 'run'), b('jump', /jump|hop/i, 'jump'), b('eat', /eat/i, 'eat'), b('read', /read/i, 'read')],
  },
  {
    id: 'adjectives', area: 'english', layout: 'describe', title: 'Adjectives describe',
    ask: /adjectives?|describing words?|பெயரடை|విశేషణ/i,
    beats: [b('big', /big|small|size/i, 'big'), b('red', /red|colou?r/i, 'red'), b('round', /round|shape/i, 'round'), b('new', /new|shiny|soft/i, 'new')],
  },
  {
    id: 'plural', area: 'english', layout: 'plural', title: 'One and many',
    ask: /plural|one and many|singular/i,
    beats: [b('one', /one|singular|a cat/i), b('many', /many|plural|more/i), b('s', /\bs\b|add(s|ed)?/i)],
  },
  {
    id: 'tense', area: 'english', layout: 'panels', title: 'Past, present and future',
    ask: /\btenses?\b|past,? present/i,
    beats: [b('past', /past|yesterday|-?ed\b/i, 'Yesterday: I played', '⬅️'), b('present', /present|today|now/i, 'Today: I play', '⏺️'), b('future', /future|tomorrow|will/i, 'Tomorrow: I will play', '➡️')],
  },
  {
    id: 'prepositions', area: 'english', layout: 'preposition', title: 'Where is the ball?', then: ['conjunctions'],
    ask: /prepositions?/i,
    beats: [b('on', /\bon\b/i, 'on'), b('under', /under|below/i, 'under'), b('in', /\bin\b|inside/i, 'in'), b('beside', /beside|next to/i, 'beside')],
  },
  {
    id: 'conjunctions', area: 'english', layout: 'swap', title: 'Joining words',
    ask: /conjunctions?|joining words?/i, said: /conjunction|joining word/i,
    beats: [b('two', /two|sentences/i), b('join', /\band\b|\bbut\b|join/i), b('one', /one|longer/i)],
  },
  {
    id: 'punctuation', area: 'english', layout: 'punctuation', title: 'Marks that end sentences',
    ask: /punctuation|full stop|comma|question mark/i,
    beats: [b('stop', /full stop|tell/i), b('question', /question/i), b('exclaim', /exclamation|surprise/i), b('comma', /comma|list|pause/i)],
  },
  {
    id: 'sentence', area: 'english', layout: 'sentence', title: 'Building a sentence',
    ask: /sentences?\b|வாக்கிய|వాక్య/i,
    beats: [b('words', /words?|order/i), b('capital', /capital|begin|start/i), b('stop', /full stop|end/i)],
  },
  {
    id: 'story', area: 'english', layout: 'story', title: 'A story has three parts',
    ask: /\bstory\b|stories|storytelling|கதை|కథ/i,
    beats: [b('begin', /once|first|began|beginning|met/i), b('middle', /then|problem|suddenly|middle/i), b('end', /end|finally|solved|happily/i)],
  },
  {
    id: 'colours', area: 'maths', layout: 'sort', title: 'Naming colours',
    ask: /\bcolou?rs\b/i,
    beats: [box('red', 'red', /red/i, ['🍎', 'apple']), box('yellow', 'yellow', /yellow/i, ['🍌', 'banana']), box('green', 'green', /green/i, ['🍃', 'leaf']), box('blue', 'blue', /blue/i, ['🫐', 'berry'])],
  },
  {
    id: 'sizes', area: 'maths', layout: 'sort', title: 'Big and small',
    ask: /big and small/i,
    beats: [box('big', 'big', /big|large/i, ['🐘', 'elephant'], ['🚌', 'bus']), box('small', 'small', /small|little|tiny/i, ['🐜', 'ant'], ['🔑', 'key'])],
  },
  {
    id: 'letters', area: 'english', layout: 'board', title: 'Writing a letter shape', covers: ['letter'],
    ask: /\bletters? [a-z]\b|\balphabet|\btrace|\bABC\b|\bletters\b|[A-Z], [A-Z], [A-Z]|எழுத்து|అక్షర/i,
    params: (t) => { const letter = /\bletters? ([a-z])\b/i.exec(t)?.[1] ?? /\b([A-Z]), [A-Z], [A-Z]\b/.exec(t)?.[1]; return letter ? { word: letter.toUpperCase() } : null; }, example: { word: 'A' },
    visual: (p) => ({ visual: { kind: 'letter', letter: p.word!, case: 'both', trace: true } }), beats: [b('trace')],
  },
];

// Order across subjects: ideas that share words are listed with the narrower first.
const order = (ids: string[], from: Style[]) => ids.map((id) => from.find((s) => s.id === id)!);
const FIRST = ['letter-writing', 'paragraph', 'phonics', 'rhyme', 'wordbuild', 'speech', 'comprehension', 'story', 'sizes', 'colours'];
const ENGLISH_ALL = ENGLISH.filter((s) => !FIRST.includes(s.id));
export const STYLES: Style[] = [
  ...order(FIRST, ENGLISH),
  ...SCIENCE.filter((s) => s.id !== 'air'),
  ...EVS.filter((s) => s.id !== 'nature'),
  ...ENGLISH_ALL.filter((s) => s.id !== 'letters'),
  ...MATHS,
  ...order(['air'], SCIENCE), ...order(['nature'], EVS), ...order(['letters'], ENGLISH),
];

export const styleById = (id: string): Style | undefined => STYLES.find((s) => s.id === id);
