'use client';

import { isUpperSchool } from '@/lib/grades';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { languageOf, storyboard } from '@/lib/animation/storyboard';
import type { Track } from '@/lib/classroom/types';
import type { GradeId } from '@/lib/grades';
import { boardAt } from '@/lib/scene/reduce';
import type { BoardAnimator } from './animator';
import { ElementView } from './ElementView';
import { SceneCard } from './scenes/SceneCard';

/** About how long a sentence takes to say, in seconds. */
const speakingTime = (text: string) => Math.min(6, Math.round(text.length * 5.5) / 100);

const Section = memo(function Section({ track, animator, active, doubtNumber, grade, doubtHeading }: { track: Track; animator: BoardAnimator; active: boolean; doubtNumber: number; grade?: GradeId; doubtHeading?: (n: number) => string }) {
  const ref = useRef<HTMLElement>(null);
  const elements = boardAt(track.steps, track.cursor);
  const { request, title, topicId, source, steps, cursor } = track;
  const cards = useMemo(() => storyboard({ request, title, topicId, source, grade, steps, cursor }), [request, title, topicId, source, grade, steps, cursor]);
  const say = steps[cursor]?.say ?? '';
  const language = languageOf(`${request} ${say}`);
  // Pictures and drawings sit in the order they were made.
  const items = [
    ...cards.map((card) => ({ born: card.bornAt, node: <SceneCard key={`scene:${card.key}`} card={card} cursor={cursor} language={language} /> })),
    ...elements.map((element) => ({ born: element.bornAt, node: <ElementView key={element.id} element={element} cursor={cursor} compact={cards.length > 0} /> })),
  ].sort((a, b) => a.born - b.born);

  useLayoutEffect(() => {
    animator.register(track.id, ref.current);
    return () => animator.register(track.id, null);
  }, [animator, track.id]);
  // Runs after the board changes and before the browser paints it.
  useLayoutEffect(() => { animator.commit(track.id, track.cursor); }, [animator, track]);

  const heading = track.kind === 'doubt' ? `${doubtHeading?.(doubtNumber) ?? `Your question ${doubtNumber}:`} ${track.request}` : track.title;
  return (
    <section
      ref={ref}
      data-section={track.id}
      data-kind={track.kind}
      data-cursor={track.cursor}
      data-say={speakingTime(say)}
      data-active={active || undefined}
      aria-label={heading}
      className={`board-section ${track.kind === 'doubt' ? 'board-section-doubt' : ''} ${active ? '' : 'board-section-waiting'}`}
    >
      <h2 className="board-heading">{heading}</h2>
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
        {items.map((item) => item.node)}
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
  /** The learner's class, used to choose animations. Taken from the topic when absent. */
  grade?: GradeId;
  /** "Your question 2:" in the learner's language. */
  doubtHeading?: (n: number) => string;
  /** The cartoon teacher, drawn standing inside the board. */
  stage?: React.ReactNode;
  /** Hands over the scrolling board, for a teacher that points into it. */
  onViewport?: (element: HTMLDivElement | null) => void;
  /** The lesson is waiting for the child's question. */
  asking?: boolean;
}

const ZOOMS = [0.6, 0.75, 0.9, 1, 1.15, 1.3, 1.5];

/** A scrollable, zoomable chalkboard. Sections are added below one another and never erased. */
export function Board({ tracks, activeId, animator, empty, grade, doubtHeading, stage, onViewport, asking }: BoardProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(3);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const active = tracks.find((t) => t.id === activeId);
  const count = active ? boardAt(active.steps, active.cursor).length : 0;

  /** The section last brought into view. A new one starts at the top of the board, so a new explanation is not left half hidden below the old. */
  const framed = useRef<string | null>(null);
  const follow = useCallback(() => {
    const box = viewport.current;
    const section = box?.querySelector<HTMLElement>('[data-section][data-active]');
    if (!box || !section) return;
    // In the turned view the board's "down" points across the screen, so edges are read that way round.
    const turned = Boolean(box.closest('[data-turned]')) && window.matchMedia('(orientation: portrait)').matches;
    const edges = (element: Element) => {
      const r = element.getBoundingClientRect();
      return turned ? { top: -r.right, bottom: -r.left, height: r.width } : { top: r.top, bottom: r.bottom, height: r.height };
    };
    if (framed.current !== section.dataset.section) {
      framed.current = section.dataset.section ?? null;
      const top = box.scrollTop + edges(section).top - edges(box).top - 12;
      box.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      return;
    }
    const step = section.dataset.cursor;
    let targets = [...section.querySelectorAll(`[data-born="${step}"]`)];
    if (!targets.length) targets = [...section.querySelectorAll(`[data-hl="${step}"]`)];
    if (!targets.length) targets = [section.lastElementChild ?? section];
    // When an animation and the teacher's new drawing cannot both fit, the drawing wins.
    const drawings = targets.filter((t) => t.matches('[data-element]:not([data-compact])'));
    const span = (list: Element[]) => Math.max(...list.map((t) => edges(t).bottom)) - Math.min(...list.map((t) => edges(t).top));
    if (drawings.length && section.querySelector('[data-card]') && span(targets) > box.clientHeight - 24) targets = drawings;
    // A picture that fits is shown whole, not just the part being added to it.
    targets = targets.map((t) => { const card = t.closest('[data-card]'); return card && edges(card).height <= box.clientHeight - 24 ? card : t; });
    const rects = targets.map(edges);
    const boxRect = edges(box);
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
    <div className="board-frame on-board relative flex min-h-0 flex-1 flex-col" data-level={grade && isUpperSchool(grade) ? 'upper' : undefined} data-asking={asking || undefined}>
      <div className="board-shell">
      {stage}
      <div
        ref={(element) => { viewport.current = element; onViewport?.(element); }}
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
          <div className="mx-auto w-full max-w-5xl space-y-4 p-1.5 pb-6 sm:space-y-6 sm:p-6 md:pb-16" style={{ zoom: ZOOMS[zoom] }}>
            {tracks.map((track) => (
              <Section key={track.id} track={track} animator={animator} grade={grade} doubtHeading={doubtHeading} active={track.id === activeId || (!activeId && track === tracks[tracks.length - 1])} doubtNumber={doubts.indexOf(track) + 1} />
            ))}
          </div>
        )}
      </div>
      </div>
      {tracks.length > 0 && (
        <div className="absolute bottom-2 right-2 flex items-center rounded-full bg-black/30 p-0.5 sm:bottom-3 sm:right-3 sm:gap-1 sm:p-1 text-white" role="group" aria-label="Board zoom">
          <button type="button" className="board-tool" onClick={() => setZoom((z) => Math.max(0, z - 1))} disabled={zoom === 0} aria-label="Zoom out">−</button>
          <button type="button" className="board-tool w-12 text-sm sm:w-14" onClick={() => { setZoom(3); requestAnimationFrame(follow); }} aria-label={`${Math.round(ZOOMS[zoom] * 100)}% zoom. Reset and show the latest drawing`}>{Math.round(ZOOMS[zoom] * 100)}%</button>
          <button type="button" className="board-tool" onClick={() => setZoom((z) => Math.min(ZOOMS.length - 1, z + 1))} disabled={zoom === ZOOMS.length - 1} aria-label="Zoom in">+</button>
        </div>
      )}
    </div>
  );
}
