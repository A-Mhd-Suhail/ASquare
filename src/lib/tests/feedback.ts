import type { CharacterId } from '../characters/registry';
import type { LanguageId } from '../languages';

/** What the cartoon teacher is saying at this point in a test. */
export type TestMoment = 'intro' | 'ready' | 'selected' | 'checking' | 'correct' | 'wrong' | 'unmarked' | 'skipped' | 'almost' | 'final' | 'complete';
export type ResultBand = 'high' | 'medium' | 'low' | 'unmarked';

/** Which progress moment a NEW question (0-based index) brings. */
export function progressMoment(index: number, total: number): 'ready' | 'almost' | 'final' {
  if (index === total - 1 && total > 1) return 'final';
  if (total >= 4) {
    const remaining = total - 1 - index;
    if (remaining >= 1 && remaining <= Math.max(1, Math.floor(total * 0.3))) return 'almost';
  }
  return 'ready';
}

/** correct/marked as a band. marked = number of questions that could be marked (skipped answers count as marked-wrong). */
export function resultBand(correct: number, marked: number): ResultBand {
  if (marked === 0) return 'unmarked';
  const pct = correct / marked;
  if (pct >= 0.8) return 'high';
  if (pct >= 0.5) return 'medium';
  return 'low';
}

/** Translated, child-friendly lines. Tamil and Telugu need a native speaker's review. */
type Lang = 'en' | 'ta' | 'te';

type Pool = Record<Exclude<TestMoment, 'complete'>, string[]>;
interface Pools extends Pool { complete: Record<ResultBand, string[]> }

const POOLS: Record<Lang, Pools> = {
  en: {
    intro: ['Hello {name}! Let\'s start your test.', 'Hi {name}! Let\'s get ready to learn.', 'Ready for a little test? Let\'s go!'],
    ready: ['Think about this one.', 'Read it slowly. You can do this.', 'Here comes the next question.', 'Take your time with this one.'],
    selected: ['Good, you picked one. Press Next when ready.', 'Got it. Press Next when you are ready.', 'Answer chosen. Press Next when you are ready.'],
    checking: ['Let me look at your answer...', 'One moment, I\'m checking that.'],
    correct: ['Wow! You\'re correct!', 'Amazing! You got it!', 'Fantastic work!', 'Yes! That\'s exactly right!', 'Great thinking!', 'You did it!'],
    wrong: ['That\'s okay! Let\'s learn from this.', 'Good try! Here is the right answer.', 'Don\'t worry. Let\'s understand this step.', 'Not quite, but you\'re learning!', 'Mistakes help us learn.'],
    unmarked: ['I saved your answer. A grown-up will check it.', 'Your answer is saved for a grown-up to check.'],
    skipped: ['This one was skipped. That\'s okay.', 'You skipped this one. No problem at all.'],
    almost: ['You\'re almost there!', 'Just a little more!', 'Keep going! You\'re doing great!', 'Let\'s finish strong!'],
    final: ['One last question! You can do this!', 'Last one! Take a deep breath.'],
    complete: {
      high: ['Amazing {name}! You did brilliantly!', 'Wonderful work! You learned so much.', 'Super job! You should be proud.'],
      medium: ['Good work {name}! Let\'s practise a little more.', 'You\'re getting there! Let\'s practise a few more.', 'Nice effort! Next time will be even better.'],
      low: ['Don\'t worry. Every try helps you learn.', 'That\'s okay {name}! Let\'s practise together.', 'Mistakes are okay. You will keep getting stronger.'],
      unmarked: ['Your answers are saved. A grown-up will check them.', 'Test finished {name}! A grown-up will look at your answers.'],
    },
  },
  ta: {
    intro: ['வணக்கம் {name}! இன்று ஒரு சிறிய தேர்வு.', 'வா, தேர்வை ஆரம்பிக்கலாம்!', 'தயாரா? நாம் தொடங்கலாம்!'],
    ready: ['இந்தக் கேள்வியை யோசித்துப் பார்!', 'நிதானமாகப் படி. நீ செய்யலாம்!', 'இதோ அடுத்த கேள்வி.', 'இதற்கு நேரம் எடுத்துக்கொள்.'],
    selected: ['நல்லது, நீ ஒன்றைத் தேர்ந்தெடுத்தாய். தயாரானதும் அடுத்து என்பதை அழுத்து.', 'சரி, உன் பதில் பதிவாகியது. தயாரானதும் அடுத்து அழுத்து.', 'பதில் தேர்ந்தெடுக்கப்பட்டது. தயாரானால் அடுத்து அழுத்து.'],
    checking: ['உன் பதிலைப் பார்க்கிறேன்...', 'ஒரு நிமிடம், சரிபார்க்கிறேன்.'],
    correct: ['வாவ்! நீ சரியாகச் சொன்னாய்!', 'அருமை! இதுதான் சரியான பதில்!', 'அருமையான வேலை!', 'ஆமாம்! அதுதான் சரியான பதில்!', 'நல்ல சிந்தனை!', 'நீ செய்துவிட்டாய்!'],
    wrong: ['பரவாயில்லை! இதிலிருந்து கற்றுக்கொள்வோம்.', 'நல்ல முயற்சி! சரியான பதில் இதோ.', 'கவலைப்படாதே. இந்தப் படியை ஒன்றாகப் புரிந்துகொள்வோம்.', 'சரியில்லை, ஆனால் நீ கற்றுக்கொண்டிருக்கிறாய்!', 'தவறுகள் நமக்குக் கற்றுத் தரும்!'],
    unmarked: ['உன் பதிலைச் சேமித்தேன். ஒரு பெரியவர் சரிபார்ப்பார்.', 'பதில் சேமிக்கப்பட்டது. ஒரு பெரியவர் பார்ப்பார்.'],
    skipped: ['இந்தக் கேள்வி தவிர்க்கப்பட்டது. பரவாயில்லை.', 'இதை விட்டுவிட்டாய். பரவாயில்லை.'],
    almost: ['நீ கிட்டத்தட்ட முடித்துவிட்டாய்!', 'இன்னும் கொஞ்சம்!', 'தொடர்ந்து செல்! நீ நன்றாகச் செய்கிறாய்!', 'முடிவை வலுவாக முடிப்போம்!'],
    final: ['கடைசிக் கேள்வி! உன்னால் முடியும்!', 'இதுதான் கடைசிக் கேள்வி. நீ செய்வாய்!'],
    complete: {
      high: ['அருமை {name}! நீ மிகச் சிறப்பாகச் செய்தாய்!', 'சபாஷ்! உன் முடிவுகள் அருமை!', 'சிறப்பு! நீ நிறைய கற்றிருக்கிறாய்!'],
      medium: ['நல்ல வேலை {name}! இன்னும் கொஞ்சம் பயிற்சி செய்வோம்.', 'நன்றாக இருக்கிறது! இன்னும் சிலவற்றைப் பயிற்சி செய்வோம்.', 'நல்ல முயற்சி! அடுத்த முறை இன்னும் சிறப்பாக இருக்கும்.'],
      low: ['கவலைப்படாதே. ஒவ்வொரு முயற்சியும் உனக்குக் கற்றுத் தரும்.', 'பரவாயில்லை {name}! ஒன்றாகப் பயிற்சி செய்வோம்.', 'தவறுகள் பரவாயில்லை. ஒவ்வொரு நாளும் நீ முன்னேறுவாய்.'],
      unmarked: ['உன் பதில்கள் சேமிக்கப்பட்டன. ஒரு பெரியவர் சரிபார்ப்பார்.', 'தேர்வு முடிந்தது {name}! ஒரு பெரியவர் பதில்களைப் பார்ப்பார்.'],
    },
  },
  te: {
    intro: ['హలో {name}! ఈరోజు ఒక చిన్న పరీక్ష.', 'రా, పరీక్షను మొదలుపెడదాం!', 'సిద్ధమా? మొదలుపెడదాం!'],
    ready: ['ఈ ప్రశ్న గురించి ఆలోచించు!', 'ప్రశాంతంగా చదువు. నువ్వు చేయగలవు!', 'ఇదిగో తదుపరి ప్రశ్న.', 'దీనికి సమయం తీసుకో.'],
    selected: ['సరే, నువ్వు ఒకటి ఎంచుకున్నావు. సిద్ధమైనప్పుడు తదుపరి నొక్కు.', 'సరే, నీ జవాబు నమోదైంది. సిద్ధమైతే తదుపరి నొక్కు.', 'జవాబు ఎంచుకున్నావు. సిద్ధమైనప్పుడు తదుపరి నొక్కు.'],
    checking: ['నీ జవాబు చూస్తున్నాను...', 'ఆగు, సరిచూస్తున్నాను.'],
    correct: ['వావ్! నువ్వు సరిగ్గా చెప్పావు!', 'అద్భుతం! ఇదే సరైన జవాబు!', 'అద్భుతమైన పని!', 'అవును! అదే సరైన జవాబు!', 'మంచి ఆలోచన!', 'నువ్వు చేసేశావు!'],
    wrong: ['పర్వాలేదు! దీని నుంచి నేర్చుకుందాం.', 'మంచి ప్రయత్నం! సరైన జవాబు ఇదిగో.', 'కంగారుపడకు. ఈ దశను కలిసి అర్థం చేసుకుందాం.', 'సరైనది కాదు, కానీ నువ్వు నేర్చుకుంటున్నావు!', 'తప్పులు మనకు నేర్పుతాయి.'],
    unmarked: ['నీ జవాబును సేవ్ చేశాను. ఒక పెద్దవారు చూస్తారు.', 'జవాబు భద్రపరిచాను. ఒక పెద్దవారు సరిచూస్తారు.'],
    skipped: ['ఈ ప్రశ్న దాటవేయబడింది. పర్వాలేదు.', 'దీన్ని వదిలేశావు. పర్వాలేదు.'],
    almost: ['నువ్వు దాదాపు చేరుకున్నావు!', 'ఇంకొంచెం!', 'కొనసాగించు! నువ్వు బాగా చేస్తున్నావు!', 'బలంగా ముగిద్దాం!'],
    final: ['చివరి ప్రశ్న! నువ్వు చేయగలవు!', 'ఇదే చివరి ప్రశ్న. నువ్వు చేస్తావు!'],
    complete: {
      high: ['అద్భుతం {name}! నువ్వు చాలా బాగా చేశావు!', 'శభాష్! నీ ఫలితాలు అద్భుతంగా ఉన్నాయి!', 'చాలా బాగుంది! నువ్వు చాలా నేర్చుకున్నావు!'],
      medium: ['మంచి పని {name}! ఇంకొంచెం సాధన చేద్దాం.', 'బాగుంది! మరికొన్ని సాధన చేద్దాం.', 'మంచి ప్రయత్నం! తదుపరిసారి ఇంకా బాగుంటుంది.'],
      low: ['కంగారుపడకు. ప్రతి ప్రయత్నం నీకు నేర్పుతుంది.', 'పర్వాలేదు {name}! కలిసి సాధన చేద్దాం.', 'తప్పులు పర్వాలేదు. ప్రతిరోజూ నువ్వు మెరుగవుతావు.'],
      unmarked: ['నీ జవాబులు భద్రపరిచాం. ఒక పెద్దవారు సరిచూస్తారు.', 'పరీక్ష ముగిసింది {name}! ఒక పెద్దవారు జవాబులు చూస్తారు.'],
    },
  },
};

/** Extra English lines that give each character its own voice. Only used for language 'en'. */
const CHARACTER_EXTRAS: Record<CharacterId, { correct: string[]; almost: string[] }> = {
  pip: { correct: ['Beep beep! Correct!', 'Beep boop! You got it!'], almost: ['Beep boop! Almost there!'] },
  momo: { correct: ['Woohoo! You nailed it!', 'Super! Your brain is sparkling!'], almost: ['Almost, almost! Keep going!'] },
  astra: { correct: ['Mission complete! Great work, explorer!', 'Awesome, explorer! Keep it up!'], almost: ['Nearly at base camp, explorer!'] },
  fern: { correct: ['Hoo! Well spotted.', 'Hoo hoo! Clever thinking!'], almost: ['Hoo, nearly there!'] },
  cosmo: { correct: ['Stellar answer!', 'Out of this world! Correct!'], almost: ['Nearly in orbit!'] },
};

/** Shown on the results page so a child (and a grown-up) never reads a score as a label. */
export const NOT_DEFINED = {
  en: 'Your score tells us what to practise next. It does not define your ability.',
  ta: 'உன் மதிப்பெண் அடுத்து எதைப் பயிற்சி செய்வது என்று சொல்கிறது. அது உன் திறமையை வரையறுப்பதில்லை.',
  te: 'నీ స్కోరు తర్వాత ఏమి సాధన చేయాలో చెబుతుంది. అది నీ సామర్థ్యాన్ని నిర్వచించదు.',
} as const;

/** FNV-1a, 32-bit. Small and deterministic. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function poolFor(moment: TestMoment, language: Lang, character: CharacterId, band: ResultBand): string[] {
  const pools = POOLS[language];
  if (moment === 'complete') return pools.complete[band];
  if (language === 'en') {
    if (moment === 'correct') return [...pools.correct, ...CHARACTER_EXTRAS[character].correct];
    if (moment === 'almost') return [...pools.almost, ...CHARACTER_EXTRAS[character].almost];
  }
  return pools[moment];
}

/** Fills or removes the {name} placeholder without leaving double spaces. */
function fillName(line: string, name: string | undefined): string {
  const clean = name?.trim();
  const filled = clean ? line.replace('{name}', () => clean) : line.replace(/\s*\{name\}/, '');
  return filled.replace(/\s{2,}/g, ' ').trim();
}

/** One short line for the teacher to say. Other languages fall back to English. */
export function teacherLine(input: { moment: TestMoment; character: CharacterId; language: LanguageId; index: number; total: number; seed: string; band?: ResultBand; name?: string }): string {
  const { moment, character, language, index, seed, band = 'unmarked', name } = input;
  const lang: Lang = language === 'ta' || language === 'te' ? language : 'en';
  const pool = poolFor(moment, lang, character, band);
  const slot = (((hash(seed + moment) + index) % pool.length) + pool.length) % pool.length;
  return fillName(pool[slot], name);
}
