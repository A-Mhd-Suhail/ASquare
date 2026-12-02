import type { LanguageId } from '../languages';

/** The same school words every time, so a concept keeps one name from lesson to lesson. */
const TERMS: Partial<Record<LanguageId, Record<string, string>>> = {
  ta: {
    addition: 'கூட்டல்', subtraction: 'கழித்தல்', multiplication: 'பெருக்கல்', division: 'வகுத்தல்', fraction: 'பின்னம்',
    'place value': 'இட மதிப்பு', 'equal groups': 'சம குழுக்கள்', shape: 'வடிவம்', noun: 'பெயர்ச்சொல்', verb: 'வினைச்சொல்',
    sentence: 'வாக்கியம்', 'water cycle': 'நீர் சுழற்சி', photosynthesis: 'ஒளிச்சேர்க்கை', plant: 'தாவரம்', habitat: 'வாழிடம்', 'food chain': 'உணவுச் சங்கிலி',
  },
  te: {
    addition: 'కూడిక', subtraction: 'తీసివేత', multiplication: 'గుణకారం', division: 'భాగహారం', fraction: 'భిన్నం',
    'place value': 'స్థాన విలువ', 'equal groups': 'సమాన సమూహాలు', shape: 'ఆకారం', noun: 'నామవాచకం', verb: 'క్రియ',
    sentence: 'వాక్యం', 'water cycle': 'నీటి చక్రం', photosynthesis: 'కిరణజన్య సంయోగక్రియ', plant: 'మొక్క', habitat: 'ఆవాసం', 'food chain': 'ఆహార గొలుసు',
  },
};

export const glossaryLine = (language: LanguageId) => {
  const terms = TERMS[language];
  return terms ? `Use these school words every time: ${Object.entries(terms).map(([english, word]) => `${english} = ${word}`).join('; ')}.` : null;
};
