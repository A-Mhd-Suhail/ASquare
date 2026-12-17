'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';

/** Pages that are the front door, or draw their own full screen with a back arrow already. */
const NONE = ['/', '/classroom', '/phone-camera'];

/** One step up from where you are, for someone who opened the page straight from a link. */
const parentOf = (path: string) => {
  const parts = path.split('/').filter(Boolean);
  parts.pop();
  return parts.length ? `/${parts.join('/')}` : '/';
};

/**
 * One Back button on every inner page, in the same corner, so nobody gets stuck inside a portal.
 * It goes back to the page you came from inside the app; if there is none (a link opened in a new tab) it goes up one level.
 */
export function BackButton() {
  const path = usePathname();
  const router = useRouter();
  // The pages visited inside the app, so Back never leaves it: with nothing before, it goes up one level.
  const trail = useRef<string[]>([]);
  useEffect(() => {
    const t = trail.current;
    if (t[t.length - 1] === path) return;
    if (t.length > 1 && t[t.length - 2] === path) t.pop();
    else t.push(path);
  }, [path]);
  if (NONE.some((p) => path === p || (p !== '/' && path.startsWith(`${p}/`)))) return null;
  const back = () => {
    if (trail.current.length > 1) router.back();
    else router.push(parentOf(path));
  };
  return (
    <button type="button" onClick={back} className="back-fab" aria-label="Go back" data-testid="back-button">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M19 12H5m6-6-6 6 6 6" /></svg>
      <span>Back</span>
    </button>
  );
}
