/** The only pictures a scene may use. The AI picks by name, never by raw markup. */
export const ICONS = {
  apple: '🍎', banana: '🍌', mango: '🥭', orange: '🍊', grapes: '🍇', carrot: '🥕', tomato: '🍅', potato: '🥔',
  rice: '🍚', roti: '🫓', milk: '🥛', egg: '🥚', cookie: '🍪', bread: '🍞', leafy: '🥬',
  ball: '⚽', balloon: '🎈', kite: '🪁', toy: '🧸', block: '🟦', dot: '🔵', redDot: '🔴', star: '⭐',
  book: '📘', pencil: '✏️', bag: '🎒', ruler: '📏', clock: '🕒', cup: '☕', pot: '🏺', bucket: '🪣',
  umbrella: '☂️', house: '🏠', school: '🏫', car: '🚗', bus: '🚌', train: '🚆', cycle: '🚲', boat: '⛵', plane: '✈️',
  cat: '🐱', dog: '🐶', cow: '🐄', goat: '🐐', hen: '🐔', duck: '🦆', parrot: '🦜', peacock: '🦚', bird: '🐦',
  fish: '🐟', frog: '🐸', butterfly: '🦋', bee: '🐝', ant: '🐜', snake: '🐍', elephant: '🐘', lion: '🦁',
  tiger: '🐯', monkey: '🐒', horse: '🐎', rabbit: '🐇', camel: '🐫', deer: '🦌', owl: '🦉', turtle: '🐢',
  spider: '🕷️', earthworm: '🪱', whale: '🐋', iguana: '🦎', zebra: '🦓', yak: '🐃', xray: '🩻',
  tree: '🌳', plant: '🪴', sprout: '🌱', flower: '🌸', sunflower: '🌻', leaf: '🍃', seed: '🫘', wood: '🪵',
  sun: '☀️', moon: '🌙', cloud: '☁️', rain: '🌧️', snow: '❄️', wind: '🌬️', drop: '💧', wave: '🌊',
  fire: '🔥', ice: '🧊', rock: '🪨', mountain: '⛰️', earth: '🌍', rainbow: '🌈', thermometer: '🌡️', steam: '♨️',
  child: '🧒', family: '👨‍👩‍👧', farmer: '🧑‍🌾', doctor: '🧑‍⚕️', teacher: '🧑‍🏫',
  eye: '👁️', ear: '👂', nose: '👃', mouth: '👄', hand: '✋', foot: '🦶', brain: '🧠', heart: '❤️', lungs: '🫁', tooth: '🦷', bone: '🦴',
  nest: '🪺', jug: '🫗', hat: '🎩', igloo: '🛖', jar: '🫙', king: '🤴', queen: '👸', van: '🚐', watch: '⌚', violin: '🎻', top: '🪀', gift: '🎁',
  fox: '🦊', wolf: '🐺', bear: '🐻', panda: '🐼', pig: '🐖', sheep: '🐑', mouse: '🐁', squirrel: '🐿️', bat: '🦇', giraffe: '🦒', kangaroo: '🦘',
  eagle: '🦅', swan: '🦢', penguin: '🐧', rooster: '🐓', chick: '🐤', dolphin: '🐬', shark: '🦈', octopus: '🐙', crab: '🦀', crocodile: '🐊',
  snail: '🐌', caterpillar: '🐛', grasshopper: '🦗', ladybug: '🐞',
  grass: '🌿', mushroom: '🍄', cactus: '🌵', wheat: '🌾', corn: '🌽', onion: '🧅', cucumber: '🥒', watermelon: '🍉', strawberry: '🍓', pineapple: '🍍',
  coconut: '🥥', lemon: '🍋', peanut: '🥜', honey: '🍯', cheese: '🧀',
  chair: '🪑', bed: '🛏️', door: '🚪', key: '🔑', broom: '🧹', toothbrush: '🪥', bathtub: '🛁', shirt: '👕', shoe: '👟', phone: '📱', computer: '💻',
  truck: '🚚', tractor: '🚜', ship: '🚢', rocket: '🚀', hospital: '🏥', factory: '🏭',
  soap: '🧼', bulb: '💡', magnet: '🧲', scales: '⚖️', coin: '🪙', check: '✅', cross: '❌', question: '❓',
} as const;

export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as [IconName, ...IconName[]];

/** Other words a teacher uses for a picture the board has. */
const ALIASES: Record<string, IconName> = {
  hare: 'rabbit', bunny: 'rabbit', hawk: 'eagle', kite_bird: 'eagle', vulture: 'eagle', crow: 'bird', sparrow: 'bird', pigeon: 'bird',
  toad: 'frog', lizard: 'iguana', bull: 'cow', ox: 'cow', buffalo: 'yak', puppy: 'dog', kitten: 'cat', rat: 'mouse', insect: 'ladybug', bug: 'ladybug', beetle: 'ladybug',
  worm: 'earthworm', chicken: 'hen', leaves: 'leaf', plants: 'plant', water: 'drop', air: 'wind', sunlight: 'sun', river: 'wave', sea: 'wave', pond: 'wave', ocean: 'wave',
  stone: 'rock', maize: 'corn', lamp: 'bulb', light: 'bulb', bicycle: 'cycle', aeroplane: 'plane', airplane: 'plane', home: 'house', baby: 'child', person: 'child',
};

/** The board's picture for a name a model wrote ("Hawk", "leaves"), or nothing when it has none. */
export function iconFor(name: unknown): IconName | undefined {
  if (typeof name !== 'string') return undefined;
  const key = name.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (Object.hasOwn(ICONS, key)) return key as IconName;
  return ALIASES[key] ?? (key.endsWith('s') && Object.hasOwn(ICONS, key.slice(0, -1)) ? (key.slice(0, -1) as IconName) : undefined);
}

export function iconChar(name: IconName): string {
  return ICONS[name];
}

/** Plain-language plural for narration, e.g. "3 apples". */
export function iconNoun(name: IconName, count: number): string {
  const irregular: Partial<Record<IconName, [string, string]>> = {
    mango: ['mango', 'mangoes'], tomato: ['tomato', 'tomatoes'], potato: ['potato', 'potatoes'],
    grapes: ['bunch of grapes', 'bunches of grapes'], fish: ['fish', 'fish'], deer: ['deer', 'deer'],
    redDot: ['red dot', 'red dots'], mouse: ['mouse', 'mice'], fox: ['fox', 'foxes'], sheep: ['sheep', 'sheep'], octopus: ['octopus', 'octopuses'],
    cactus: ['cactus', 'cacti'], grass: ['grass', 'grass'], wheat: ['wheat', 'wheat'], corn: ['corn', 'corn'], honey: ['honey', 'honey'], cheese: ['cheese', 'cheese'],
    strawberry: ['strawberry', 'strawberries'], leafy: ['leafy vegetable', 'leafy vegetables'], toy: ['teddy', 'teddies'],
  };
  const pair = irregular[name];
  if (pair) return count === 1 ? pair[0] : pair[1];
  return count === 1 ? name : `${name}s`;
}
