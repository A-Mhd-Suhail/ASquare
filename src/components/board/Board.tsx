'use client';

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Track } from '@/lib/classroom/types';
import { boardAt } from '@/lib/scene/reduce';
import type { BoardAnimator } from './animator';
import { ElementView } from './ElementView';

const Section = memo(function Section({ track, animator, active, doubtNumber }: { track: Track; animator: BoardAnimator; active: boolean; doubtNumber: number }) {
  const ref = useRef<HTMLElement>(null);
  const elements = boardAt(track.steps, track.cursor);

  useLayoutEffect(() => {
    animator.register(track.id, ref.current);
    return () => animator.register(track.id, null);
  }, [animator, track.id]);
  // Runs after the board changes and before the browser paints it.
  useLayoutEffect(() => { animator.commit(track.id, track.cursor); }, [animator, track]);

  const heading = track.kind === 'doubt' ? `Your question ${doubtNumber}: ${track.request}` : track.title;
  return (
    <section
      ref={ref}
      data-section={track.id}
      data-kind={track.kind}
      data-cursor={track.cursor}
      data-active={active || undefined}
      aria-label={heading}
      className={`board-section ${track.kind === 'doubt' ? 'board-section-doubt' : ''} ${active ? '' : 'board-section-waiting'}`}
    >
      <h2 className="board-heading">{heading}</h2>
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
        {elements.map((element) => <ElementView key={element.id} element={element} cursor={track.cursor} />)}
      </div>
    </section>
  );
});

interface BoardProps {
  tracks: Track[];
  activeId?: string;
  animator: BoardAnimator;
  /** Shown in the middle of an empty board. */
  empty?: React.ReactNode;
}

const ZOOMS = [0.6, 0.75, 0.9, 1, 1.15, 1.3, 1.5];

/** A scrollable, zoomable chalkboard. Sections are added below one another and never erased. */
export function Board({ tracks, activeId, animator, empty }: BoardProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(3);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const active = tracks.find((t) => t.id === activeId);
  const count = active ? boardAt(active.steps, active.cursor).length : 0;

  const follow = useCallback(() => {
    const box = viewport.current;
    const section = box?.querySelector<HTMLElement>('[data-section][data-active]');
    if (!box || !section) return;
    const step = section.dataset.cursor;
    let targets = [...section.querySelectorAll(`[data-born="${step}"]`)];
    if (!targets.length) targets = [...section.querySelectorAll(`[data-hl="${step}"]`)];
    if (!targets.length) targets = [section.lastElementChild ?? section];
    const rects = targets.map((t) => t.getBoundingClientRect());
    const boxRect = box.getBoundingClientRect();
    const first = Math.min(...rects.map((r) => r.top));
    const height = Math.max(...rects.map((r) => r.bottom)) - first;
    // Keep everything drawn in this step comfortably inside the board.
    if (first < boxRect.top + 12 || first + height > boxRect.bottom - 12) {
      const top = box.scrollTop + first - boxRect.top;
      box.scrollTo({ top: Math.max(0, top - Math.max(12, (box.clientHeight - height) / 2)), behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [follow, activeId, active?.cursor, count, zoom]);

  const doubts = tracks.filter((t) => t.kind === 'doubt');
  return (
    <div className="board-frame relative flex min-h-0 flex-1 flex-col">
      <div
        ref={viewport}
        data-testid="board"
        tabIndex={0}
        role="region"
        aria-label="Teaching board"
        className="board-surface min-h-0 flex-1 overflow-auto"
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || e.button !== 0) return;
          drag.current = { x: e.clientX, y: e.clientY, left: viewport.current!.scrollLeft, top: viewport.current!.scrollTop };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          viewport.current!.scrollLeft = drag.current.left - (e.clientX - drag.current.x);
          viewport.current!.scrollTop = drag.current.top - (e.clientY - drag.current.y);
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerLeave={() => { drag.current = null; }}
      >
        {tracks.length === 0 ? <div className="grid h-full place-items-center p-6 text-center">{empty}</div> : (
          <div className="mx-auto w-full max-w-5xl space-y-6 p-3 pb-16 sm:p-6" style={{ zoom: ZOOMS[zoom] }}>
            {tracks.map((track) => (
              <Section key={track.id} track={track} animator={animator} active={track.id === activeId || (!activeId && track === tracks[tracks.length - 1])} doubtNumber={doubts.indexOf(track) + 1} />
            ))}
          </div>
        )}
      </div>
      {tracks.length > 0 && (
        <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-black/30 p-1 text-white" role="group" aria-label="Board zoom">
          <button type="button" className="board-tool" onClick={() => setZoom((z) => Math.max(0, z - 1))} disabled={zoom === 0} aria-label="Zoom out">−</button>
          <button type="button" className="board-tool w-14 text-sm" onClick={() => { setZoom(3); requestAnimationFrame(follow); }} aria-label={`${Math.round(ZOOMS[zoom] * 100)}% zoom. Reset and show the latest drawing`}>{Math.round(ZOOMS[zoom] * 100)}%</button>
          <button type="button" className="board-tool" onClick={() => setZoom((z) => Math.min(ZOOMS.length - 1, z + 1))} disabled={zoom === ZOOMS.length - 1} aria-label="Zoom in">+</button>
        </div>
      )}
    </div>
  );
}
