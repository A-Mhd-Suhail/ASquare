import { LANGUAGE_IDS, LANGUAGES } from '@/lib/languages';

/** The site's language menu. Only English is offered for now; the others are marked as coming. */
export function LanguagePick() {
  const coming = [...LANGUAGE_IDS.filter((id) => id !== 'en').map((id) => LANGUAGES[id].own), 'हिन्दी'];
  return (
    <span className="hm-lang">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9S14.6 18.4 12 21c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3Z" /></svg>
      <select aria-label="Select language" defaultValue="">
        <option value="" disabled>Select language</option>
        <option value="en">English</option>
        {coming.map((name) => <option key={name} disabled>{name} (Soon)</option>)}
      </select>
      <svg className="hm-lang-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </span>
  );
}
