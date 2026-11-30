/**
 * A first, deterministic safety layer in front of the AI. It is deliberately
 * small: the model's own safety behaviour and the education-only system prompt
 * are the second layer, and the scene schema limits what can be displayed.
 */

export type SafetyResult =
  | { action: 'allow'; message: string; redacted: boolean }
  | { action: 'support'; reply: string }
  | { action: 'redirect'; reply: string };

const DISTRESS = /\b(kill(ing)? myself|suicide|want to die|hurt(ing)? myself|self[- ]?harm|(someone|he|she|uncle|teacher|they) (is )?(hits?|hitting|beats?|beating|touch(es|ed|ing)?) me|touch(es|ed) me (badly|there)|i am (being )?abused)\b/i;

const UNSUITABLE = /\b(porn\w*|sex(y|ual)?\b(?!\s*(of (a )?(plant|flower)))|nude|naked (girl|boy|woman|man)|how (do i|to) (make|build) (a )?(bomb|gun|weapon|poison)|how (do i|to) (kill|hurt|poison) (a |my )?(person|someone|friend|teacher|parent)|buy (drugs|alcohol|cigarettes)|gambling|betting (tips|app))\b/i;

const PERSONAL: [RegExp, string][] = [
  [/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]'],
  [/(?:\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g, '[phone number]'],
  [/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[id number]'],
  [/\b(my (home )?address is|i live (at|in))\s+[^.?!]+/gi, '[address removed]'],
];

/** Replaces contact and identity details with placeholders. */
export function redactPersonal(text: string): string {
  return PERSONAL.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), text);
}

export function screenQuestion(message: string): SafetyResult {
  if (DISTRESS.test(message)) {
    return {
      action: 'support',
      reply: 'Thank you for telling me. You did nothing wrong. Please tell a parent, a teacher or another grown-up you trust right now. In India you can also call Childline on 1098 for free.',
    };
  }
  if (UNSUITABLE.test(message)) {
    return { action: 'redirect', reply: 'That is not something we learn here. Ask me about your lessons, like numbers, letters, plants or animals.' };
  }
  const cleaned = redactPersonal(message);
  return { action: 'allow', message: cleaned, redacted: cleaned !== message };
}
