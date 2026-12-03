/**
 * The five cartoon teachers a student can choose from. Original designs made for NEBULA:
 * every character's drawing lives in src/components/characters/figures.tsx and nowhere else.
 * The ids are stored with the student, so they must never change.
 */
export const CHARACTER_IDS = ['pip', 'momo', 'astra', 'fern', 'cosmo'] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

/** Shown until a student has chosen. */
export const DEFAULT_CHARACTER: CharacterId = 'pip';

export interface Character {
  id: CharacterId;
  name: string;
  /** Who they are, in a few words. */
  role: string;
  /** How they teach, for the selection card. */
  manner: string;
  /** One word for each of three personality traits. */
  traits: [string, string, string];
  /** The hello line used for the speaking preview. */
  hello: string;
  /** Colours for the card swatch; the full theme is in globals.css under [data-theme]. */
  swatch: [string, string, string];
}

export const CHARACTERS: Record<CharacterId, Character> = {
  pip: {
    id: 'pip', name: 'Pip', role: 'The friendly gadget teacher',
    manner: 'Explains with clever little gadgets and checks each step twice.',
    traits: ['Friendly', 'Clever', 'Curious'],
    hello: 'Beep! Hello, I am Pip. My gadgets and I love to explain things one small step at a time.',
    swatch: ['#1f6fd1', '#e4f0fd', '#ffc93c'],
  },
  momo: {
    id: 'momo', name: 'Momo', role: 'The playful inventor',
    manner: 'Makes learning a game and cheers loudly for every try.',
    traits: ['Playful', 'Funny', 'Brave'],
    hello: 'Hi hi! I am Momo. Let us build some ideas together and have fun doing it!',
    swatch: ['#d4402b', '#ffe9b8', '#ffc533'],
  },
  astra: {
    id: 'astra', name: 'Astra', role: 'The acrobatic city hero',
    manner: 'Leaps from clue to clue across the rooftops of an idea, and flips for every right answer.',
    traits: ['Bold', 'Agile', 'Encouraging'],
    hello: 'Hello, hero! I am Astra. Every lesson is a leap across the city, and we will make it together.',
    swatch: ['#12305f', '#d7f3f9', '#19b8d6'],
  },
  fern: {
    id: 'fern', name: 'Fern', role: 'The nature explorer',
    manner: 'Looks closely, asks gentle questions and never rushes you.',
    traits: ['Calm', 'Wise', 'Patient'],
    hello: 'Hoo, hello there. I am Fern. Let us look closely at the world and find out how it works.',
    swatch: ['#2f6b3f', '#e3f3e6', '#7cc99a'],
  },
  cosmo: {
    id: 'cosmo', name: 'Cosmo', role: 'The space explorer',
    manner: 'Asks big what-if questions and makes science feel huge.',
    traits: ['Dreamy', 'Bright', 'Kind'],
    hello: 'Greetings from orbit! I am Cosmo. Let us explore big ideas, one star at a time.',
    swatch: ['#5146c9', '#ece7ff', '#b9a6ff'],
  },
};

export const isCharacterId = (value: unknown): value is CharacterId => typeof value === 'string' && (CHARACTER_IDS as readonly string[]).includes(value);
export const asCharacter = (value: unknown): CharacterId => (isCharacterId(value) ? value : DEFAULT_CHARACTER);

/** What the teacher is doing, which decides how the character moves. */
export type CharacterState =
  | 'idle' | 'speaking' | 'explaining' | 'listening' | 'thinking' | 'happy' | 'paused'
  /** After a right answer: a short celebration in the character's own style. */
  | 'cheering'
  /** After a wrong answer: a gentle, open, reassuring pose. Never sad or cross. */
  | 'supportive'
  /** Near the end of a test, and before the last question. */
  | 'encouraging'
  /** A finished test. */
  | 'celebrating';

/** The last theme shown on this device, so a reload paints in the right colours at once. */
export const THEME_KEY = 'avt:v1:theme';
