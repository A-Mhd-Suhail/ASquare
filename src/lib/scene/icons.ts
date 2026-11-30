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
  soap: '🧼', bulb: '💡', magnet: '🧲', scales: '⚖️', coin: '🪙', check: '✅', cross: '❌', question: '❓',
} as const;

export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as [IconName, ...IconName[]];

export function iconChar(name: IconName): string {
  return ICONS[name];
}

/** Plain-language plural for narration, e.g. "3 apples". */
export function iconNoun(name: IconName, count: number): string {
  const irregular: Partial<Record<IconName, [string, string]>> = {
    mango: ['mango', 'mangoes'], tomato: ['tomato', 'tomatoes'], potato: ['potato', 'potatoes'],
    grapes: ['bunch of grapes', 'bunches of grapes'], fish: ['fish', 'fish'], deer: ['deer', 'deer'],
    redDot: ['red dot', 'red dots'], leafy: ['leafy vegetable', 'leafy vegetables'], toy: ['teddy', 'teddies'],
  };
  const pair = irregular[name];
  if (pair) return count === 1 ? pair[0] : pair[1];
  return count === 1 ? name : `${name}s`;
}
