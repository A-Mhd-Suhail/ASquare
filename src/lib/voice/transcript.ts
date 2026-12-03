import type { HeardLanguage } from './types';

/**
 * What to hand the speech recogniser as a spelling hint, and how to tell when what came back cannot be
 * trusted. Nothing here changes the child's words: an unclear transcript is dropped and the child is asked to
 * say it again; it is never repaired or translated.
 */

/** A short school sentence in the learner's own script. Whisper uses it to keep to that script and spelling. */
const HINTS: Partial<Record<HeardLanguage, string>> = {
  ta: 'இது பள்ளி மாணவர் கேட்கும் கேள்வி. கணிதம், அறிவியல், பின்னம், கூட்டல், கழித்தல்.',
  te: 'ఇది పాఠశాల విద్యార్థి అడిగే ప్రశ్న. గణితం, సైన్స్, భిన్నాలు, కూడిక, తీసివేత.',
};

export const recognitionHint = (language: HeardLanguage): string | undefined => HINTS[language];

/** On near-silence the recogniser sometimes repeats its hint back. That is not the child. */
export function withoutHintEcho(text: string, language: HeardLanguage): string {
  const hint = HINTS[language];
  if (!hint) return text;
  const first = hint.split('.')[0]!.trim();
  return text.includes(first) ? text.replace(hint, '').replace(first, '').trim() : text;
}

// A Tamil or Telugu learner may ask in the other of the two, so either script is expected.
const BOTH = /[\p{Script=Tamil}\p{Script=Telugu}]/u;
const SCRIPTS: Partial<Record<HeardLanguage, RegExp>> = { ta: BOTH, te: BOTH, en: /\p{Script=Latin}/u };

/**
 * `unclear` when the words look like a recogniser failure rather than speech: mostly letters from a script the
 * learner does not use (Latin is always allowed, because Tamil and Telugu children say English words), or the
 * same few words repeated over and over.
 */
export function judgeTranscript(text: string, language: HeardLanguage): 'ok' | 'unclear' {
  const own = SCRIPTS[language];
  if (!own) return 'ok';
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length >= 4) {
    const expected = letters.filter((c) => own.test(c) || /\p{Script=Latin}/u.test(c)).length;
    if (expected / letters.length < 0.7) return 'unclear';
  }
  const words = text.toLowerCase().split(/[\s,.;:!?।]+/).filter(Boolean);
  if (words.length >= 8 && new Set(words).size / words.length < 0.3) return 'unclear';
  return 'ok';
}

/** Said in the learner's language, because this is what the child reads when the microphone missed the words. */
export const UNCLEAR_MESSAGE: Record<'en' | 'ta' | 'te', string> = {
  en: 'I could not make out your question. Please say it again, a little slower, or type it.',
  ta: 'உங்கள் கேள்வியை என்னால் தெளிவாகப் புரிந்துகொள்ள முடியவில்லை. மெதுவாக மீண்டும் சொல்லுங்கள், அல்லது தட்டச்சு செய்யுங்கள்.',
  te: 'మీ ప్రశ్నను నేను స్పష్టంగా అర్థం చేసుకోలేకపోయాను. నెమ్మదిగా మళ్లీ చెప్పండి, లేదా టైప్ చేయండి.',
};
