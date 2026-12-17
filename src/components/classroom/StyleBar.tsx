'use client';

import { LEARNING_STYLES, STYLE_NAMES, type LearningStyle } from '@/lib/teaching/style';
import type { LanguageId } from '@/lib/languages';

const TITLE: Partial<Record<LanguageId, string>> = { en: 'Learning style', ta: 'கற்கும் முறை', te: 'నేర్చుకునే పద్ధతి' };
const nameIn = (id: LearningStyle, language: LanguageId) => (language === 'ta' || language === 'te' ? STYLE_NAMES[id][language] : STYLE_NAMES[id].en);
const ICONS: Record<LearningStyle, string> = {
  animation: 'M5 4l14 8-14 8z',
  writing: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3',
  audio: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
};

/** A small control above the board: how this student likes to be taught. Remembered for the student. */
export function StyleBar({ value, language, onChange, disabled }: { value: LearningStyle; language: LanguageId; onChange(style: LearningStyle): void; disabled?: boolean }) {
  return (
    <section className="style-bar" aria-label={TITLE[language] ?? TITLE.en} data-testid="style-bar" data-style={value}><div role="radiogroup" aria-label={TITLE[language] ?? TITLE.en} className="style-bar-row">
      <span className="style-bar-title">{TITLE[language] ?? TITLE.en}</span>
      {LEARNING_STYLES.map((id) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} disabled={disabled} data-testid={`style-${id}`} title={STYLE_NAMES[id].hint} onClick={() => onChange(id)}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[id]} /></svg>
          {nameIn(id, language)}
        </button>
      ))}
    </div></section>
  );
}
