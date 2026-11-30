/**
 * The languages a learner can choose. These are the ones both Azure and Sarvam
 * list for listening and speaking (checked 1 December 2026). Built-in lessons
 * and the app's own screens are in English only.
 */
export const LANGUAGE_IDS = ['en', 'hi', 'ta', 'te', 'kn', 'ml', 'mr', 'bn', 'gu', 'pa', 'or'] as const;
export type LanguageId = (typeof LANGUAGE_IDS)[number];

export const LANGUAGES: Record<LanguageId, { name: string; own: string; azureVoice: string }> = {
  en: { name: 'English', own: 'English', azureVoice: 'en-IN-NeerjaNeural' },
  hi: { name: 'Hindi', own: 'हिन्दी', azureVoice: 'hi-IN-AnanyaNeural' },
  ta: { name: 'Tamil', own: 'தமிழ்', azureVoice: 'ta-IN-PallaviNeural' },
  te: { name: 'Telugu', own: 'తెలుగు', azureVoice: 'te-IN-ShrutiNeural' },
  kn: { name: 'Kannada', own: 'ಕನ್ನಡ', azureVoice: 'kn-IN-SapnaNeural' },
  ml: { name: 'Malayalam', own: 'മലയാളം', azureVoice: 'ml-IN-SobhanaNeural' },
  mr: { name: 'Marathi', own: 'मराठी', azureVoice: 'mr-IN-AarohiNeural' },
  bn: { name: 'Bengali', own: 'বাংলা', azureVoice: 'bn-IN-TanishaaNeural' },
  gu: { name: 'Gujarati', own: 'ગુજરાતી', azureVoice: 'gu-IN-DhwaniNeural' },
  pa: { name: 'Punjabi', own: 'ਪੰਜਾਬੀ', azureVoice: 'pa-IN-VaaniNeural' },
  or: { name: 'Odia', own: 'ଓଡ଼ିଆ', azureVoice: 'or-IN-SubhasiniNeural' },
};

/** Anything unknown, including data saved before languages could be chosen, is English. */
export const asLanguage = (value: unknown): LanguageId => (LANGUAGE_IDS.includes(value as LanguageId) ? (value as LanguageId) : 'en');

export const languageTag = (id: LanguageId) => `${id}-IN`;
