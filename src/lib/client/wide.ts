'use client';

import { useCallback, useState, useSyncExternalStore } from 'react';

const SIDEWAYS = '(orientation: landscape) and (max-height: 540px)';

function watch(changed: () => void) {
  const query = window.matchMedia?.(SIDEWAYS);
  query?.addEventListener('change', changed);
  return () => query?.removeEventListener('change', changed);
}

/**
 * The wide lesson. It applies by itself when a phone is held sideways. The button also turns it on:
 * phones that allow it rotate the screen, and on the others (iPhone) the lesson itself is drawn turned.
 */
export function useWideLesson() {
  const sideways = useSyncExternalStore(watch, () => Boolean(window.matchMedia?.(SIDEWAYS).matches), () => false);
  const [turned, setTurned] = useState(false);
  const toggle = useCallback(async () => {
    const next = !turned;
    setTurned(next);
    const orientation = window.screen.orientation as ScreenOrientation & { lock?(to: string): Promise<void> };
    try {
      if (next) {
        await document.documentElement.requestFullscreen?.();
        await orientation.lock?.('landscape');
      } else {
        orientation?.unlock?.();
        if (document.fullscreenElement) await document.exitFullscreen();
      }
    } catch { /* The lesson is drawn turned instead. */ }
  }, [turned]);
  return { wide: turned || sideways, turned, toggle };
}
