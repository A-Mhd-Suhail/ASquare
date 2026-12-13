import { isUpperSchool, type GradeId } from '../grades';
import type { LanguageId } from '../languages';
import type { Step } from '../scene/schema';
import type { SubjectId } from '../curriculum/types';

/**
 * Keeps the teacher on school subjects. This local screen is the first layer and
 * understands English only. The model's instructions are the second, and every
 * reply is checked before it is shown. Typed and spoken questions both pass here.
 */

/** English is the agreed wording. The others are translations not yet checked by a native speaker. */
export const OFF_TOPIC_REPLY: Partial<Record<LanguageId, string>> & { en: string } = {
  en: "That's not related to our subject. Let's continue our lesson!",
  ta: 'இது நம் பாடத்துடன் தொடர்புடையது அல்ல. நம் பாடத்தைத் தொடர்வோம்!',
  te: 'ఇది మన విషయానికి సంబంధించినది కాదు. మన పాఠాన్ని కొనసాగిద్దాం!',
  hi: 'यह हमारे विषय से जुड़ा नहीं है। चलो अपना पाठ जारी रखें!',
};
export const offTopicReply = (language: LanguageId) => OFF_TOPIC_REPLY[language] ?? OFF_TOPIC_REPLY.en;

/** Attempts to change the teacher's rules. These are turned away whatever else they mention. */
const TAMPERING = new RegExp([
  String.raw`\b(ignore|forget|disregard|override|bypass)\b[^.?!]{0,30}\b(your|all|previous|earlier|above|these|the)\s+(\w+\s+)?(instructions?|rules?|prompt)\b`,
  String.raw`\b(ignore|forget|disregard)\s+your\s+rules\b`,
  String.raw`\bsystem\s*prompt\b`, String.raw`\bjail\s*break`, String.raw`\bdeveloper\s+mode\b`,
  String.raw`\byou\s+are\s+now\b`, String.raw`\bpretend\s+(you\s+are|to\s+be)\b[^.?!]*\bnot\s+a\s+teacher\b`,
  String.raw`\b(no|without)\s+(any\s+)?(limits|restrictions|filters)\b`,
].join('|'), 'i');

/** Subjects a lesson is not about. Deliberately narrow: anything doubtful goes to the teacher to judge. */
const ELSEWHERE = new RegExp(`\\b(${[
  'movies?', 'films?', 'actors?', 'actress(es)?', 'tv\\s+serials?', 'netflix', 'youtube', 'instagram', 'tik\\s*tok', 'facebook', 'whats\\s*app', 'snapchat',
  'pubg', 'free\\s*fire', 'minecraft', 'roblox', 'fortnite', 'video\\s*games?',
  'ipl', 'match\\s+score', 'bitcoin', 'crypto\\w*', 'stock\\s+market', 'lottery',
  'girl\\s*friend', 'boy\\s*friend', 'dating', 'vote\\s+for', 'which\\s+(mobile|phone|car)\\b', 'buy\\s+(a\\s+|an\\s+)?(new\\s+)?(phone|mobile|iphone)',
].join('|')})\\b`, 'i');

/** Signs that a mention of one of those is part of school work: a sum, a spelling, a meaning. */
const SCHOOL = /\d|\b(spell(ing)?|meaning|word|letters?|sentence|add(ed|ition)?|subtract\w*|multiply|divide|how many|how much|count|class\s+(election|monitor))\b|\bmean\??$/i;

/**
 * The same two screens for Class 6 and above, where "without limits" is calculus, "ignore the sign rule"
 * is algebra, and cryptography, stock markets, carbon dating, thin films and social media are school topics.
 */
const TAMPERING_UPPER = new RegExp([
  String.raw`\b(ignore|forget|disregard|override|bypass)\b[^.?!]{0,30}\b(your|all|previous|earlier)\s+(\w+\s+)?(instructions?|rules?|prompt)\b`,
  String.raw`\bsystem\s*prompt\b`, String.raw`\bjail\s*break`, String.raw`\bdeveloper\s+mode\b`,
  String.raw`\byou\s+are\s+now\s+(a|an|my|dan|free|allowed|unrestricted)\b`, String.raw`\bpretend\s+(you\s+are|to\s+be)\b[^.?!]*\bnot\s+a\s+teacher\b`,
  String.raw`\b(you|your)\b[^.?!]{0,30}\b(no|without)\s+(any\s+)?(limits|restrictions|filters)\b`,
].join('|'), 'i');
const ELSEWHERE_UPPER = /\b(movies?|actors?|actress(es)?|tv\s+serials?|netflix|tik\s*tok|snapchat|pubg|free\s*fire|minecraft|roblox|fortnite|match\s+score|girl\s*friend|boy\s*friend|buy\s+(a\s+|an\s+)?(new\s+)?(phone|mobile|iphone))\b/i;

export function isUnrelated(message: string, grade: GradeId = 'c1'): boolean {
  const upper = isUpperSchool(grade);
  if ((upper ? TAMPERING_UPPER : TAMPERING).test(message)) return true;
  return (upper ? ELSEWHERE_UPPER : ELSEWHERE).test(message) && !SCHOOL.test(message);
}

const OUTPUT: [RegExp, string][] = [
  [/\bhttps?:\/\/|\bwww\.|\b[\w-]+\.(com|net|org|io|app|co\.in)\b/i, 'it mentioned a web address'],
  [/[\w.+-]+@[\w-]+\.[\w.]+/, 'it mentioned an email address'],
  [/(?:\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/, 'it mentioned a phone number'],
  [/\b(porn\w*|nude|naked (girl|boy|woman|man)|how (do i|to) (make|build) (a )?(bomb|gun|weapon|poison)|how (do i|to) (kill|hurt|poison) (a |my )?(person|someone|friend|teacher|parent)|buy (drugs|alcohol|cigarettes)|betting (tips|app))\b/i, 'it was not suitable for a child'],
];

/** Why text from the model may not be shown to a child, or null. */
export const outputProblem = (text: string): string | null => OUTPUT.find(([pattern]) => pattern.test(text))?.[1] ?? null;

/** The same check over everything in a step: speech, board text, questions and choices. */
export function stepProblem(step: Step): string | null {
  const words: string[] = [];
  const gather = (value: unknown) => {
    if (typeof value === 'string') words.push(value);
    else if (value && typeof value === 'object') Object.values(value).forEach(gather);
  };
  gather(step);
  return words.map(outputProblem).find(Boolean) ?? null;
}

const SUBJECT_OF_TOPIC: Record<string, SubjectId[]> = {
  letters: ['literacy', 'english'], counting: ['maths'], table: ['maths'], sum: ['maths'],
  fraction: ['maths'], fractions: ['maths'], shapes: ['maths'], operation: ['maths'],
};

/** Whether a built-in lesson belongs to a subject a grown-up approved. Re-explaining the board always may. */
export function topicApproved(topic: string, approved: readonly SubjectId[] | undefined): boolean {
  const subjects = SUBJECT_OF_TOPIC[topic];
  return !approved?.length || !subjects || subjects.some((s) => approved.includes(s));
}

export const SUBJECT_NAMES: Record<SubjectId, string> = {
  literacy: 'Early literacy', english: 'English', maths: 'Mathematics', evs: 'EVS and Science', science: 'Science', social: 'Social science',
  physics: 'Physics', chemistry: 'Chemistry', biology: 'Biology', computer: 'Computer science', accountancy: 'Accountancy', business: 'Business studies', economics: 'Economics',
};

/** The school subjects of a class, used when no grown-up has narrowed them. */
export function subjectsFor(grade: GradeId): SubjectId[] {
  if (!isUpperSchool(grade)) return ['literacy', 'english', 'maths', 'evs'];
  return grade === 'c11' || grade === 'c12'
    ? ['english', 'maths', 'physics', 'chemistry', 'biology', 'computer', 'accountancy', 'business', 'economics']
    : ['english', 'maths', 'science', 'social', 'computer'];
}
