'use client';

import { useState } from 'react';
import { LANGUAGE_IDS, LANGUAGES } from '@/lib/languages';
import { PICKED_LANGUAGE } from '@/lib/picked-language';

/** The language a new student will be set up with. The app's screens themselves are in English. */
export function LanguagePick() {
  const [picked, setPicked] = useState('');
  return (
    <>
      <select className="hm-lang" aria-label="Select language" value={picked} onChange={(e) => {
        setPicked(e.target.value);
        try { localStorage.setItem(PICKED_LANGUAGE, e.target.value); } catch { /* private mode */ }
      }}>
        <option value="" disabled>Select language</option>
        {LANGUAGE_IDS.map((id) => <option key={id} value={id}>{LANGUAGES[id].own}</option>)}
        <option value="hi" disabled>हिन्दी (Soon)</option>
      </select>
      <span role="status" className="sr-only">{picked ? `Lessons for a new student will start in ${LANGUAGES[picked as keyof typeof LANGUAGES].name}.` : ''}</span>
    </>
  );
}
