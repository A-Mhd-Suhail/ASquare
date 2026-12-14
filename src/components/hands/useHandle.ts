'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { onHands, wantTwoHands } from '@/lib/hands/camera';
import { Manipulator, type Change } from '@/lib/hands/gestures';

const NONE: Change = { yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0 };

/**
 * Takes hold of something on screen: hands in front of the camera, fingers, or the mouse and its
 * wheel all turn, zoom and move it in the same way. Off while `active` is false.
 */
export function useHandle(ref: RefObject<HTMLElement | null>, change: (c: Change) => void, active = true) {
  const latest = useRef(change);
  useEffect(() => { latest.current = change; });

  useEffect(() => {
    if (!active) return;
    // Both hands can stretch it.
    const fewer = wantTwoHands();
    const hands = new Manipulator();
    const stop = onHands((seen) => {
      const c = hands.update(seen);
      if (c.yaw || c.pitch || c.panX || c.panY || c.zoom !== 1) latest.current(c);
    });
    return () => { stop(); fewer(); };
  }, [active]);

  // Fingers and the mouse.
  useEffect(() => {
    const el = ref.current;
    if (!el || !active) return;
    const down = new Map<number, { x: number; y: number; move: boolean }>();
    const middle = () => { const all = [...down.values()]; return { x: all.reduce((s, p) => s + p.x, 0) / all.length, y: all.reduce((s, p) => s + p.y, 0) / all.length, spread: all.length > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0 }; };
    const start = (e: PointerEvent) => { try { el.setPointerCapture(e.pointerId); } catch { /* a made-up pointer has nothing to capture */ } down.set(e.pointerId, { x: e.clientX, y: e.clientY, move: e.button === 2 || e.shiftKey }); };
    const drag = (e: PointerEvent) => {
      const point = down.get(e.pointerId);
      if (!point) return;
      const before = middle();
      down.set(e.pointerId, { ...point, x: e.clientX, y: e.clientY });
      const after = middle();
      const dx = (after.x - before.x) / el.clientWidth, dy = (after.y - before.y) / el.clientHeight;
      if (down.size > 1) latest.current({ ...NONE, zoom: before.spread > 8 ? after.spread / before.spread : 1, panX: dx, panY: dy });
      else if (point.move) latest.current({ ...NONE, panX: dx, panY: dy });
      else latest.current({ ...NONE, yaw: dx * 6, pitch: dy * 5 });
    };
    const end = (e: PointerEvent) => { down.delete(e.pointerId); };
    const wheel = (e: WheelEvent) => { e.preventDefault(); latest.current({ ...NONE, zoom: Math.exp(-e.deltaY * 0.0015) }); };
    const menu = (e: Event) => e.preventDefault();
    el.addEventListener('pointerdown', start);
    el.addEventListener('pointermove', drag);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('contextmenu', menu);
    return () => {
      el.removeEventListener('pointerdown', start); el.removeEventListener('pointermove', drag); el.removeEventListener('pointerup', end);
      el.removeEventListener('pointercancel', end); el.removeEventListener('wheel', wheel); el.removeEventListener('contextmenu', menu);
    };
  }, [ref, active]);
}
