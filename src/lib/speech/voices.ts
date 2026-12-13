/**
 * The teacher's three voices. A device only has the voices it has, and browsers do not say
 * whether a voice is a woman's or a man's, so each choice is matched to the closest voice that
 * is really there, and what was actually found is always told to the student.
 */
export const TEACHER_VOICES = [
  { id: 'female_a', label: 'Female Voice A', gender: 'female', description: 'Friendly, warm, clear and gentle', rate: 0.97, pitch: 1 },
  { id: 'female_b', label: 'Female Voice B', gender: 'female', description: 'Expressive, energetic and engaging', rate: 1.02, pitch: 1.05 },
  { id: 'male_a', label: 'Male Voice A', gender: 'male', description: 'Calm, friendly and clear', rate: 0.97, pitch: 0.95 },
] as const;
export type TeacherVoice = (typeof TEACHER_VOICES)[number];
export type TeacherVoiceId = TeacherVoice['id'];

type Gender = 'female' | 'male' | 'unknown';
const FEMALE = /\b(?:female|woman|girl)\b|samantha|karen|moira|tessa|fiona|victoria|allison|\bava\b|susan|zira|neerja|\bisha\b|veena|lekha|vani\b|geeta|shruti|heera|swara|kalpana|pallavi|sangeeta|aditi|raveena|priya|kanya|chitra|nora|catherine|serena|kate\b|alice|ellen|paulina|monica|zoe|libby|sonia|natasha|clara|jenny|aria\b|emma|michelle|\bana\b|sara\b|google (?:uk|us) english female/i;
const MALE = /\b(?:male|man|boy)\b|daniel|\balex\b|oliver|rishi|prabhat|ravi\b|hemant|david|\bmark\b|george|\bguy\b|thomas|arthur|aaron|gordon|bruce|jorge|diego|ryan|christopher|\beric\b|brian|connor|mohan|madhur|valluvar|google (?:uk|us) english male/i;
/** Novelty voices some systems bundle are not a teacher's voice. */
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|jester|organ|superstar|trinoids|whisper|wobble|zarvox|grandma|grandpa|eddy|flo\b|reed|rocko|sandy|shelley|junior|ralph|fred|kathy/i;

/** The fuller, more natural versions of a voice that some devices also carry. */
const BETTER = /premium|enhanced|natural|neural|\bsiri\b/i;

/** A guess from the voice's name. Voices that say nothing either way are "unknown". */
export function genderOf(voice: { name: string }): Gender {
  if (FEMALE.test(voice.name)) return 'female';
  if (MALE.test(voice.name)) return 'male';
  return 'unknown';
}

export interface ResolvedVoice {
  choice: TeacherVoice;
  /** The device voice that will speak, or null when the device has none for this language. */
  voice: SpeechSynthesisVoice | null;
  /** The voice really is of the kind promised, not borrowed from another choice. */
  exact: boolean;
  /** What the student should know when it is not exact. */
  note?: string;
  /** How the device voice is tuned. Bending the pitch far makes a voice sound false, so only a borrowed one is changed much. */
  pitch: number;
  rate: number;
}

type Found = Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService'>;

/** Matches the three choices to what this device offers for one language, such as "en-IN". */
export function resolveTeacherVoices(voices: SpeechSynthesisVoice[], language = 'en-IN', options: { localOnly?: boolean } = {}): ResolvedVoice[] {
  const family = language.split('-')[0];
  const rank = (v: Found) => {
    const lang = v.lang.replace('_', '-');
    // The exact accent first, then the most widely understood English accents, then any other.
    const near = family === 'en' && (lang.startsWith('en-GB') || lang.startsWith('en-US'));
    return (lang === language ? 6 : near ? 3 : lang.startsWith(family) ? 1 : 0) + (v.localService ? 1 : 0) + (BETTER.test(v.name) ? 4 : 0);
  };
  const usable = voices
    .filter((v) => v.lang.replace('_', '-').startsWith(family) && !NOVELTY.test(v.name) && (!options.localOnly || v.localService))
    .sort((a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name));
  const women = usable.filter((v) => genderOf(v) === 'female');
  const men = usable.filter((v) => genderOf(v) === 'male');
  const unsure = usable.filter((v) => genderOf(v) === 'unknown');
  const [a, b, m] = TEACHER_VOICES;
  const nothing = (choice: TeacherVoice): ResolvedVoice => ({ choice, voice: null, exact: false, pitch: 1, rate: choice.rate, note: 'This device has no voice for this language, so the words are shown instead.' });
  if (!usable.length) return [nothing(a), nothing(b), nothing(m)];

  const first = women[0] ?? unsure[0] ?? usable[0];
  const second = women[1] ?? unsure.find((v) => v !== first);
  const man = men[0];
  return [
    { choice: a, voice: first, exact: women.length > 0, pitch: a.pitch, rate: a.rate, note: women.length ? undefined : `No voice here says it is a woman’s, so this uses ${first.name}.` },
    second
      ? { choice: b, voice: second, exact: women.length > 1, pitch: b.pitch, rate: b.rate, note: women.length > 1 ? undefined : `Only one voice here is known to be a woman’s, so this uses ${second.name}.` }
      : { choice: b, voice: first, exact: false, pitch: 1.14, rate: 1.06, note: `This device has only one ${women.length ? 'woman’s' : 'suitable'} voice, so this uses ${first.name} with a livelier pace and tone.` },
    man
      ? { choice: m, voice: man, exact: true, pitch: m.pitch, rate: m.rate }
      : { choice: m, voice: first, exact: false, pitch: 0.82, rate: 0.97, note: `This device has no man’s voice, so this uses ${first.name} at a lower tone.` },
  ];
}
