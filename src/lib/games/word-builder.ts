import type { Level } from '@/components/games/types';

export interface WordEntry {
  word: string;
  hint: string;
}

export const ROUNDS = 6;
export const WIN_AT = 4;

export const WORDS: Record<Level, WordEntry[]> = {
  easy: [
    { word: 'cat', hint: 'A small furry pet that says meow' },
    { word: 'dog', hint: 'A pet that barks and wags its tail' },
    { word: 'sun', hint: 'The bright star that warms the Earth' },
    { word: 'hat', hint: 'Something you wear on your head' },
    { word: 'bed', hint: 'Where you sleep at night' },
    { word: 'cup', hint: 'You drink tea or milk from it' },
    { word: 'pen', hint: 'You write with it' },
    { word: 'box', hint: 'A square container for things' },
    { word: 'bag', hint: 'You carry your books in it' },
    { word: 'fish', hint: 'An animal that swims in water' },
    { word: 'tree', hint: 'A tall plant with leaves and branches' },
    { word: 'book', hint: 'You read words and pictures in it' },
    { word: 'desk', hint: 'A table where you work at school' },
    { word: 'door', hint: 'You open it to go into a room' },
    { word: 'frog', hint: 'A green animal that jumps' },
    { word: 'milk', hint: 'A white drink that comes from cows' },
    { word: 'star', hint: 'A bright light you see in the night sky' },
    { word: 'rain', hint: 'Water that falls from the clouds' },
    { word: 'bird', hint: 'An animal with feathers that can fly' },
    { word: 'ball', hint: 'A round thing you kick or throw' },
    { word: 'moon', hint: 'The big light that shines at night' },
    { word: 'lamp', hint: 'It gives light in a room' },
    { word: 'shoe', hint: 'You wear it on your foot' },
    { word: 'road', hint: 'A path that cars drive on' },
    { word: 'hand', hint: 'You have two of these at the end of your arms' },
    { word: 'nose', hint: 'You smell with it' },
    { word: 'lion', hint: 'A big cat with a mane' },
    { word: 'egg', hint: 'A hen lays this' },
    { word: 'sock', hint: 'You wear it inside your shoe' },
    { word: 'rose', hint: 'A flower that can have thorns' },
    { word: 'snow', hint: 'White flakes that fall in winter' },
    { word: 'boat', hint: 'It floats on water' },
    { word: 'pear', hint: 'A sweet green or yellow fruit' },
    { word: 'bell', hint: 'It rings to call people' },
    { word: 'kite', hint: 'It flies in the wind on a string' },
    { word: 'seed', hint: 'A plant grows from it' },
  ],
  medium: [
    { word: 'apple', hint: 'A red or green fruit' },
    { word: 'river', hint: 'Water that flows down to the sea' },
    { word: 'table', hint: 'You eat your dinner on it' },
    { word: 'flower', hint: 'A colourful plant that grows in gardens' },
    { word: 'window', hint: 'Glass in a wall that lets in light' },
    { word: 'school', hint: 'The place where you learn' },
    { word: 'garden', hint: 'A place outside where plants grow' },
    { word: 'planet', hint: 'A big world that goes round the Sun' },
    { word: 'rabbit', hint: 'A small animal with long ears' },
    { word: 'pencil', hint: 'You write or draw with it' },
    { word: 'bridge', hint: 'It helps you cross over a river' },
    { word: 'friend', hint: 'Someone you like to play with' },
    { word: 'orange', hint: 'A round juicy fruit' },
    { word: 'winter', hint: 'The coldest season of the year' },
    { word: 'summer', hint: 'The hot season when school has holidays' },
    { word: 'market', hint: 'A place where people buy food' },
    { word: 'kitten', hint: 'A baby cat' },
    { word: 'puppy', hint: 'A baby dog' },
    { word: 'monkey', hint: 'A clever animal that swings in trees' },
    { word: 'camera', hint: 'A machine that takes photos' },
    { word: 'castle', hint: 'A big old building with tall towers' },
    { word: 'forest', hint: 'A large area full of trees' },
    { word: 'island', hint: 'Land with water all around it' },
    { word: 'silver', hint: 'A shiny grey metal' },
    { word: 'bottle', hint: 'A container for water or juice' },
    { word: 'guitar', hint: 'A musical instrument with strings' },
    { word: 'violin', hint: 'A musical instrument you play with a bow' },
    { word: 'finger', hint: 'One of the five parts at the end of your hand' },
    { word: 'animal', hint: 'A living creature that can move on its own' },
    { word: 'purple', hint: 'A colour made by mixing red and blue' },
    { word: 'pocket', hint: 'A small pouch in your clothes for things' },
    { word: 'engine', hint: 'The part that makes a vehicle move' },
    { word: 'dinner', hint: 'The meal you eat in the evening' },
    { word: 'beetle', hint: 'A small insect with a hard shell' },
  ],
  hard: [
    { word: 'elephant', hint: 'The largest animal on land, with a long trunk' },
    { word: 'dinosaur', hint: 'A huge animal that lived long ago' },
    { word: 'chocolate', hint: 'A sweet brown treat made from cocoa' },
    { word: 'mountain', hint: 'A very high piece of land' },
    { word: 'umbrella', hint: 'You hold it over your head when it rains' },
    { word: 'hospital', hint: 'A place where doctors help sick people' },
    { word: 'computer', hint: 'A machine you type on to find things' },
    { word: 'sandwich', hint: 'Two slices of bread with a filling between them' },
    { word: 'birthday', hint: 'The day you were born' },
    { word: 'kangaroo', hint: 'An animal that hops and carries its babies in a pouch' },
    { word: 'telescope', hint: 'A tool that makes faraway stars look bigger' },
    { word: 'bicycle', hint: 'A two-wheeled vehicle you pedal' },
    { word: 'hedgehog', hint: 'A small animal covered in sharp spines' },
    { word: 'pyramid', hint: 'An ancient stone tomb in Egypt with triangle sides' },
    { word: 'crocodile', hint: 'A large reptile with strong jaws that lives near water' },
    { word: 'universe', hint: 'Everything that exists, including all the stars' },
    { word: 'keyboard', hint: 'You press its keys to type' },
    { word: 'vegetable', hint: 'A healthy food like carrot or spinach' },
    { word: 'beautiful', hint: 'Very pleasing to look at' },
    { word: 'snowflake', hint: 'A tiny ice crystal that falls from the sky' },
    { word: 'exercise', hint: 'Physical activity that keeps your body strong' },
    { word: 'calendar', hint: 'It shows the days, weeks and months' },
    { word: 'hurricane', hint: 'A very strong storm with fast winds' },
    { word: 'dolphin', hint: 'A clever sea mammal that breathes air' },
    { word: 'princess', hint: 'The daughter of a king or queen' },
    { word: 'squirrel', hint: 'A small animal that collects nuts' },
    { word: 'pineapple', hint: 'A big sweet tropical fruit with spiky skin' },
    { word: 'treasure', hint: 'Gold and jewels hidden away' },
    { word: 'tomorrow', hint: 'The day after today' },
    { word: 'chicken', hint: 'A farm bird that lays eggs' },
    { word: 'daughter', hint: 'Your parent\'s female child' },
    { word: 'fireworks', hint: 'Colourful lights that burst in the sky' },
  ],
};

/** Fisher-Yates shuffle that never mutates its input. */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Picks distinct words for one game. */
export function pickWords(level: Level, random: () => number, count = ROUNDS): WordEntry[] {
  return shuffle(WORDS[level], random).slice(0, count);
}

/**
 * Returns the letters of `word` in a different order from the word itself.
 * Falls back to rotations if the random source keeps returning the same order.
 */
export function scrambleLetters(word: string, random: () => number): string[] {
  const letters = word.split('');
  for (let attempt = 0; attempt < 20; attempt++) {
    const mixed = shuffle(letters, random);
    if (mixed.join('') !== word) return mixed;
  }
  for (let k = 1; k < letters.length; k++) {
    const rotated = [...letters.slice(k), ...letters.slice(0, k)];
    if (rotated.join('') !== word) return rotated;
  }
  return letters;
}

/** Only the exact correct spelling is accepted. */
export function isSpelledCorrectly(attempt: string, word: string): boolean {
  return attempt === word;
}

export function outcome(solved: number): { won: boolean; score: number } {
  return { won: solved >= WIN_AT, score: solved * 10 };
}
