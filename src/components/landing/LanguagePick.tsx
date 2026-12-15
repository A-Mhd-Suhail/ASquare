import { LANGUAGE_IDS, LANGUAGES } from '@/lib/languages';

/** The site's language menu. Only English is offered for now; the others are marked as coming. */
export function LanguagePick() {
  const coming = [...LANGUAGE_IDS.filter((id) => id !== 'en').map((id) => LANGUAGES[id].own), 'हिन्दी'];
  return (
    <select className="hm-lang" aria-label="Select language" defaultValue="">
      <option value="" disabled>Select language</option>
      <option value="en">English</option>
      {coming.map((name) => <option key={name} disabled>{name} (Soon)</option>)}
    </select>
  );
}
