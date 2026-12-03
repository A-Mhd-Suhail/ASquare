/**
 * What the voice is actually given. A Tamil or Telugu voice may skip or mis-say the signs in a sum, so between
 * numbers they are written out as words in that language. Other text is never changed.
 */
const WORDS: Record<string, Record<string, string>> = {
  ta: { '+': 'கூட்டல்', '-': 'கழித்தல்', '−': 'கழித்தல்', '×': 'பெருக்கல்', '÷': 'வகுத்தல்', '=': 'சமம்' },
  te: { '+': 'ప్లస్', '-': 'మైనస్', '−': 'మైనస్', '×': 'గుణకారం', '÷': 'భాగహారం', '=': 'సమానం' },
};

/** The figures 0 to 10 in words: a voice says a bare digit less clearly than the word. */
const FIGURES: Record<string, string[]> = {
  ta: ['பூஜ்ஜியம்', 'ஒன்று', 'இரண்டு', 'மூன்று', 'நான்கு', 'ஐந்து', 'ஆறு', 'ஏழு', 'எட்டு', 'ஒன்பது', 'பத்து'],
  te: ['సున్నా', 'ఒకటి', 'రెండు', 'మూడు', 'నాలుగు', 'ఐదు', 'ఆరు', 'ఏడు', 'ఎనిమిది', 'తొమ్మిది', 'పది'],
};

export function spokenText(sentence: string, language: string): string {
  const words = WORDS[language.slice(0, 2)];
  if (!words) return sentence;
  // Only a sign standing alone between figures or words, so "ice-cream" and "a-b" are untouched.
  const signs = sentence.replace(/(?<=[\d\p{L}])\s+([+\-−×÷=])\s+(?=[\d\p{L}])/gu, (_m, sign: string) => ` ${words[sign]} `);
  // Whole figures only: not part of 25, 2.5 or 1,000.
  const figures = FIGURES[language.slice(0, 2)]!;
  return signs.replace(/(?<!\d|\d[.,])(10|\d)(?!\d|[.,]\d)/g, (m) => figures[Number(m)] ?? m);
}
