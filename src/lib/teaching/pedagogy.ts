import type { GradeId } from '../grades';
/**
 * What a child is asking of the teacher, worked out on this computer from their words.
 * "Say that again" and "I don't understand" are different requests and get different answers:
 * the first replays the sentence, the second must be taught another way.
 */
export const INTENTS = ['question', 'repeat', 'example', 'dont_understand', 'deeper', 'other_method', 'solve_step', 'why', 'wrong_answer', 'slower', 'visual'] as const;
export type TeachingIntent = (typeof INTENTS)[number];

// Tamil and Telugu are covered for the commonest phrases only.
const REPEAT = /^(?:please\s+)?(?:can you\s+)?(?:repeat|say)(?:\s+(?:that|it|this|the last (?:line|sentence|part)))?(?:\s+again)?[?.! ]*$|what did you say|\b(?:that|the last|this) (?:sentence|line|word|part)\b.*\bagain|\bagain\b.*\b(?:that|the last|this) (?:sentence|line|word|part)\b|மீண்டும் சொல்(?:லுங்கள்|லு)|மறுபடியும் சொல்(?:லுங்கள்|லு)|திரும்ப(?:ச்)? சொல்|మళ్ళీ చెప్పండి|మళ్లీ చెప్పండి/i;
const DONT = /(?:do(?:n'?t| not)|did(?:n'?t| not)|can(?:'?t|not)|still not) (?:understand|get)|not (?:able to )?understand|(?:i am|i'm) (?:confused|lost)|\bconfus(?:ed|ing)\b|not clear|(?:makes?|made) no sense|doesn'?t make sense|still (?:don'?t|not)|explain (?:it |this |that )?(?:again|once more|differently|simply|slowly)|teach (?:it |me )?again|too (?:hard|difficult)|i (?:forgot|do(?:n'?t| not) know)|(?:it(?:'?s| is)|this is) (?:hard|difficult|tough)|can(?:'?t|not) do (?:it|this)|do(?:n'?t| not) know how|புரியவில்லை|புரியல|புரியலை|தெரியல|தெரியவில்லை|மறந்துட்டேன்|கஷ்டமா|అర్థం కాలేదు|తెలియదు|మర్చిపోయాను|కష్టంగా ఉంది|అర్థంకాలేదు|అర్థం కావడం లేదు|తెలియలేదు/i;
const EXAMPLE = /(?:another|one more|more|an|some|different|other) examples?\b|give (?:me )?(?:an )?examples?|இன்னொரு உதாரணம்|உதாரணம் (?:சொல்|கொடு)|ఉదాహరణ(?:\s*(?:చెప్పండి|ఇవ్వండి))?/i;
const OTHER_METHOD = /(?:another|different|other|new) (?:way|method|approach|picture|diagram|drawing)|(?:in )?a different way|differently|வேறு (?:முறை|வழி)|మరో (?:పద్ధతి|విధంగా|రకంగా)/i;
const DEEPER = /(?:more|deeper|in) (?:deeply|detail|depth|details)|explain (?:it )?more|tell me more|go deeper|இன்னும் (?:விளக்கமாக|விரிவாக)|మరింత (?:వివరంగా|లోతుగా)/i;
const SOLVE = /(?:solve|work out|do|calculate|show) (?:this|that|the|next) step|solve (?:it|this|that) (?:for me|step by step)|what(?:'s| is) the answer (?:to|for) (?:this|that)/i;
const WHY = /why did you\b|why (?:are|were) you\b|how did you (?:get|know|do|work)|why (?:is|was) that (?:the (?:answer|result)|done|so)\b|ஏன் (?:அப்படி|இப்படி)|ఎందుకు (?:అలా|ఇలా)/i;

const SLOWER = /\b(?:slow(?:ly|er)?|too fast|go slow(?:er|ly)?)\b|மெதுவாக|நிதானமாக|నెమ్మదిగా/i;
const VISUAL = /\b(?:show me|can you show|draw (?:it|this|that)|with a (?:picture|drawing|diagram))\b|காட்டு(?:ங்கள்)?|படம் (?:போடு|வரை)|చూపించు|చూపించండి|బొమ్మ వేయ/i;
/** Only when a lesson is running: a bare "why" about a number or "that" points at the step on the board. */
const WHY_THERE = /^(?:but |wait )?why (?:(?:is|was) (?:that|this|it)|(?:did|does) (?:that|this)) (?:\w+ ?){0,3}[?.!]*$|^(?:but |wait )?why (?:is |was )?(?:it )?(?:\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten|half|a half)[?.! ]*$|^why (?:this|that) (?:came|is|was|happened|like)\b|(?:இது|அது) ஏன் (?:\S+ ?){0,3}[?.!]*$|ఇది ఎందుకు (?:\S+ ?){0,3}[?.!]*$/i;
/** Inside a lesson, a bare request to explain what is on the board means "teach it to me again". */
const EXPLAIN_HERE = /^(?:please )?(?:can you |could you )?explain(?: (?:this|that|it|the answer|the steps?))?(?: (?:step by step|in steps|in simple words))?[?.! ]*$|விளக்(?:கு|குங்கள்|குங்க|க முடியுமா)|వివరించ(?:ండి|ు|గలవా)/i;
// "Again." alone asks to be taught again, not for the same sentence to be replayed.
const AGAIN = /^(?:again|once more|one more time|what|huh)[?.! ]*$|^(?:மறுபடியும்|மீண்டும்|மறுபடி)[?.! ]*$|^మళ్ళీ[?.! ]*$|^మళ్లీ[?.! ]*$/i;

export function classifyIntent(message: string, inLesson = false): TeachingIntent {
  const text = message.trim().replace(/\s+/g, ' ');
  if (!text) return 'question';
  if (REPEAT.test(text)) return 'repeat';
  if (DONT.test(text)) return 'dont_understand';
  if (inLesson && (AGAIN.test(text) || EXPLAIN_HERE.test(text))) return 'dont_understand';
  if (OTHER_METHOD.test(text)) return 'other_method';
  if (SLOWER.test(text)) return 'slower';
  if (VISUAL.test(text)) return 'visual';
  if (EXAMPLE.test(text)) return 'example';
  if (DEEPER.test(text)) return 'deeper';
  if (SOLVE.test(text)) return 'solve_step';
  if (WHY.test(text) || (inLesson && WHY_THERE.test(text))) return 'why';
  return 'question';
}

/** Whether the child is asking about what was just taught, rather than something new. */
export const isFollowUp = (intent: TeachingIntent) => intent !== 'question';

/** What each request means for the teacher. Shown to the model with what has already been tried. */
/** What good teaching looks like for each class, sent with every question from that class. */
export const CLASS_GUIDE: Record<GradeId, string> = {
  prek: 'One thing at a time. Name it, show it big, say it again. Ask the child to point or count along. No written explanation and no new words beyond the thing itself.',
  lkg: 'Very short sentences. Name, show and count real things the child knows from home. Repeat the key word three times in different sentences.',
  ukg: 'Short sentences. Start from something at home or school, show it, count or compare it, then one easy "which one?" question.',
  c1: 'Use real objects before any symbol: show the things, then write the number or word. One action per step. Explain every new word with a thing the child has seen.',
  c2: 'Objects first, then the written form. Show each move of a method separately and say why it is done in one short sentence.',
  c3: 'Give the idea, then a worked example with every step on the board, then let the child try a similar one. Define each new term in one plain sentence.',
  c4: 'Explain how and why, not only what. Use the correct term and say what it means. Work one full example, point out the mistake children usually make, then check understanding.',
  c5: 'Explain the reason behind the rule, use correct terms with their meanings, work one full example, then ask the child to use the idea in a new everyday situation.',
  c6: 'Start from what they know from primary school, give the idea and its definition, work one example with every step written, name the common mistake, then one question to try.',
  c7: 'Definition, reason, one fully written example, the common mistake, then a similar question. Never skip a sign or a step.',
  c8: 'State the rule, show why it holds, work an example line by line, then check with a slightly different case.',
  c9: 'Teach as for a board exam: exact definitions and laws, each derivation line with its reason, units on every quantity, one solved problem and one to try.',
  c10: 'Board exam standard: exact statements, complete steps with reasons as marks are given for each, balanced equations, units, then a likely exam question.',
  c11: 'Rigorous and concept first: state assumptions, define symbols, derive step by step, solve a numerical with units, point out where students confuse this with a related idea.',
  c12: 'Board and entrance exam standard: precise definitions, full derivation or mechanism, a solved problem with units, the limits of the formula, then an exam-style question.',
};

export const INTENT_GUIDE: Record<TeachingIntent, string> = {
  question: 'A new question: choose the approach that suits the idea best.',
  repeat: 'The child wants the last sentence again.',
  example: 'The child wants another example: keep the same approach but use different numbers or things.',
  dont_understand: 'The child did not understand your last explanation. Do NOT repeat it or reword it. Use a DIFFERENT approach and a DIFFERENT kind of picture from everything already tried, start from simpler ground (what they must know first), go in smaller steps, and end with one easy check question.',
  deeper: 'The child wants it explained more deeply: keep the same approach and add the reason behind it, with one new detail beyond what was said.',
  other_method: 'The child asks for another method: use a different approach and a different kind of picture from everything already tried.',
  solve_step: 'The child wants the step they point at solved: do it for them one move at a time, showing the working.',
  why: 'The child asks why that step was done: give the reason in simple words, pointing at the picture.',
  slower: 'The child wants it slowly: keep the same idea, but say one small thing per sentence in very short sentences, and show each thing on the board before you speak of the next. Do not add new ideas.',
  visual: 'The child wants to be shown: lead with a picture or a moving drawing for every step, and keep the words few. Use a kind of picture not yet used for this idea.',
  wrong_answer: 'The child chose a wrong answer to your check question (shown below). Never just give the right answer. First work out the most likely misconception from what they chose and say it kindly in one sentence ("You may have thought…"). Say which part of your explanation did not reach them. Then teach THAT part with a different approach and a different picture from everything already tried, in small steps, and end with a simpler check question.',
};

/** Each time a child is still lost, the next explanation goes further back and further in. */
export function deeperStep(intent: TeachingIntent, tried: number): string {
  if (intent !== 'dont_understand' && intent !== 'wrong_answer') return '';
  if (tried >= 3) return 'They are still lost after several ways. Go right back to the first idea underneath this one, check that with one tiny question, then rebuild one small link at a time, having the child do each link (count, point, say or work it out) before the next.';
  if (tried === 2) return 'Two ways have not worked. Go inside the idea itself: show WHY it is true with something from their own day, using very small numbers, one move at a time, and only then join it back to the question.';
  return 'Find the one step the first explanation took for granted, teach that step on its own, then walk back up to the question.';
}
