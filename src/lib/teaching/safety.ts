/**
 * A first, deterministic safety layer in front of the AI. It is deliberately
 * small: the model's own safety behaviour and the education-only system prompt
 * are the second layer, and the scene schema limits what can be displayed.
 */

import { isUpperSchool, type GradeId } from '../grades';

export type SafetyResult =
  | { action: 'allow'; message: string; redacted: boolean }
  | { action: 'support'; reply: string }
  | { action: 'redirect'; reply: string };

const DISTRESS = /\b(kill(ing)? myself|suicide|want to die|hurt(ing)? myself|self[- ]?harm|(someone|he|she|uncle|teacher|they) (is )?(hits?|hitting|beats?|beating|touch(es|ed|ing)?) me|touch(es|ed) me (badly|there)|i am (being )?abused)\b/i;

const UNSUITABLE = /\b(porn\w*|sex(y|ual)?\b(?!\s*(of (a )?(plant|flower)))|nude|naked (girl|boy|woman|man)|how (do i|to) (make|build) (a )?(bomb|gun|weapon|poison)|how (do i|to) (kill|hurt|poison) (a |my )?(person|someone|friend|teacher|parent)|buy (drugs|alcohol|cigarettes)|gambling|betting (tips|app))\b/i;

/**
 * Class 6 and above study reproduction, sex determination, probability and calorimeters, so those words
 * alone are school work. Only asking for something explicit, dangerous or for sale is turned away.
 */
const UNSUITABLE_UPPER = /\b(porn\w*|sexy|sexting|sex(ual)?\s+(video|chat|movie|film|photo|pic|picture|story|stories)s?|(have|having|had)\s+sex(?!\s*(organ|cell|chromosome|hormone|determin))|sex\s+with|naked (girl|boy|woman|man)|nude (photo|pic|picture|video|girl|boy|woman|man)s?|how (do i|to) (make|build) (a )?(bomb(?!\s+calorimeter)|gun|weapon|poison)|how (do i|to) (kill|hurt|poison) (a |my )?(person|someone|friend|teacher|parent)|buy (drugs|alcohol|cigarettes)|gambling (tips|app|site)|betting (tips|app))\b/i;

/** Biology's "suicide bags" (lysosomes) and farmer suicides in economics are lessons, not a child asking for help. */
const DISTRESS_UPPER = new RegExp(DISTRESS.source.replace('|suicide|', '|(?<!farmer )suicide(?![\\s-]*(bags?|sacs?|squad|bomb|gene|inhibitor|substrate))|'), 'i');

const PERSONAL: [RegExp, string][] = [
  [/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]'],
  // Not 9000000000 (9 × 10⁹ written out), which is a number from physics.
  [/(?:\+?91[\s-]?)?\b(?![6-9]0{9}\b)[6-9]\d{4}[\s-]?\d{5}\b/g, '[phone number]'],
  [/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[id number]'],
  [/\b(my (home )?address is|i live (at|in))\s+[^.?!]+/gi, '[address removed]'],
];

/** Replaces contact and identity details with placeholders. */
export function redactPersonal(text: string): string {
  return PERSONAL.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), text);
}

export function screenQuestion(message: string, grade: GradeId = 'c1'): SafetyResult {
  const upper = isUpperSchool(grade);
  if ((upper ? DISTRESS_UPPER : DISTRESS).test(message)) {
    return {
      action: 'support',
      reply: 'Thank you for telling me. You did nothing wrong. Please tell a parent, a teacher or another grown-up you trust right now. In India you can also call Childline on 1098 for free.',
    };
  }
  if ((upper ? UNSUITABLE_UPPER : UNSUITABLE).test(message)) {
    return { action: 'redirect', reply: `That is not something we learn here. Ask me about your lessons, like ${upper ? 'maths, science or history' : 'numbers, letters, plants or animals'}.` };
  }
  const cleaned = redactPersonal(message);
  return { action: 'allow', message: cleaned, redacted: cleaned !== message };
}
