'use client';

import { isUpperSchool } from '@/lib/grades';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { languageOf, storyboard } from '@/lib/animation/storyboard';
import { HandToggle, useHands } from '@/components/hands/HandControl';
import { useHandle } from '@/components/hands/useHandle';
import type { Track } from '@/lib/classroom/types';
import type { Change } from '@/lib/hands/gestures';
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

/** How the 3D board is held. It starts a little turned, so it is seen to be a thing with depth. */
const HELD = { yaw: -0.3, pitch: 0.12, zoom: 1, panX: 0, panY: 0 };
const within = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const NONE: Change = { yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0 };

/** A scrollable, zoomable chalkboard. Sections are added below one another and never erased. */
export function Board({ tracks, activeId, animator, empty, grade, doubtHeading, stage, onViewport, asking }: BoardProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(3);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);

  // The board as a thing in 3D: the same live board, lifted off the page, to turn and look into.
  const [deep, setDeep] = useState(false);
  const [fit, setFit] = useState(1);
  const space = useRef<HTMLDivElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const held = useRef(HELD);
  const { status } = useHands();
  const place = useCallback(() => {
    const el = shell.current;
    if (!el) return;
    const v = held.current;
    el.style.transform = `translate(${v.panX * 100}vw, ${v.panY * 100}dvh) scale(${v.zoom}) rotateX(${-v.pitch}rad) rotateY(${v.yaw}rad)`;
    el.dataset.yaw = v.yaw.toFixed(3);
    el.dataset.zoom = v.zoom.toFixed(3);
    el.dataset.pan = v.panX.toFixed(3);
  }, []);
  const change = useCallback((c: Change) => {
    const v = held.current;
    held.current = { yaw: within(v.yaw + c.yaw, -1.2, 1.2), pitch: within(v.pitch + c.pitch, -0.8, 0.8), zoom: within(v.zoom * c.zoom, 0.5, 3), panX: within(v.panX + c.panX, -0.6, 0.6), panY: within(v.panY + c.panY, -0.6, 0.6) };
    place();
  }, [place]);
  const look = (view: Partial<typeof HELD>) => { held.current = { ...HELD, ...view }; place(); };
  useHandle(space, change, deep);
  useEffect(() => {
    if (!deep) return;
    const el = shell.current;
    held.current = HELD;
    place();
    const key = (e: KeyboardEvent) => {
      const turns: Record<string, Partial<Change>> = { ArrowLeft: { yaw: -0.2 }, ArrowRight: { yaw: 0.2 }, ArrowUp: { pitch: -0.15 }, ArrowDown: { pitch: 0.15 }, '+': { zoom: 1.15 }, '=': { zoom: 1.15 }, '-': { zoom: 1 / 1.15 } };
      if (e.key === 'Escape') setDeep(false);
      else if (turns[e.key]) change({ ...NONE, ...turns[e.key] });
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); if (el) el.style.transform = ''; };
  }, [deep, place, change]);
  const active = tracks.find((t) => t.id === activeId);
  const count = active ? boardAt(active.steps, active.cursor).length : 0;

  /** The section last brought into view. A new one starts at the top of the board, so a new explanation is not left half hidden below the old. */
  const framed = useRef<string | null>(null);
  const follow = useCallback(() => {
    // In 3D the whole explanation is shown at once, so there is nothing to scroll to.
    if (viewport.current?.closest('[data-3d]')) return;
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

  // In 3D the explanation being given is sized to fit, and stays fitting as it grows.
  useEffect(() => {
    const box = viewport.current, inside = content.current;
    if (!deep || !box || !inside) return;
    const measure = () => {
      // offset sizes are those before any turning, which is what fitting needs.
      const width = inside.offsetWidth, height = inside.offsetHeight;
      if (width && height) setFit((was) => { const next = within(Math.min((box.clientWidth * 0.94) / width, (box.clientHeight * 0.94) / height), 0.35, 2); return Math.abs(next - was) > 0.04 ? next : was; });
    };
    const watch = new ResizeObserver(measure);
    watch.observe(inside);
    watch.observe(box);
    return () => watch.disconnect();
  }, [deep, activeId]);

  const doubts = tracks.filter((t) => t.kind === 'doubt');
  return (
    <div className="board-frame on-board relative flex min-h-0 flex-1 flex-col" data-level={grade && isUpperSchool(grade) ? 'upper' : undefined} data-asking={asking || undefined} data-3d={deep || undefined} role={deep ? 'dialog' : undefined} aria-modal={deep || undefined} aria-label={deep ? 'The board in 3D' : undefined}>
      <div ref={space} className="board-space" data-hand-own={deep || undefined} data-testid="board-space">
      <div ref={shell} className="board-shell" data-testid="board-shell">
      {stage}
      <div
        ref={(element) => { viewport.current = element; onViewport?.(element); }}
        data-testid="board"
        tabIndex={0}
        role="region"
        aria-label="Teaching board"
        className="board-surface min-h-0 flex-1 overflow-auto"
        onPointerDown={(e) => {
          if (deep || e.pointerType !== 'mouse' || e.button !== 0) return;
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
          <div ref={content} className="board-content mx-auto w-full max-w-5xl space-y-4 p-1.5 pb-6 sm:space-y-6 sm:p-6 md:pb-16" style={{ zoom: deep ? fit : ZOOMS[zoom] }}>
            {tracks.map((track) => (
              <Section key={track.id} track={track} animator={animator} grade={grade} doubtHeading={doubtHeading} active={track.id === activeId || (!activeId && track === tracks[tracks.length - 1])} doubtNumber={doubts.indexOf(track) + 1} />
            ))}
          </div>
        )}
      </div>
      </div>
      </div>
      {deep && (
        <div className="board-3d-bar" role="group" aria-label="3D board">
          <p>{status === 'on' ? 'Pinch and pull to turn. Both hands, pinched, to make it bigger. A fist moves it.' : 'Drag to turn. Pinch or scroll to zoom.'}</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button type="button" className="btn btn-quiet" onClick={() => look({ yaw: 0, pitch: 0 })}>Front</button>
            <button type="button" className="btn btn-quiet" data-testid="board-3d-side" onClick={() => look({ yaw: held.current.yaw > 0.5 ? -0.9 : 0.9 })}>Side</button>
            <button type="button" className="btn btn-quiet" aria-label="Smaller" onClick={() => change({ ...NONE, zoom: 1 / 1.25 })}>−</button>
            <button type="button" className="btn btn-quiet" aria-label="Bigger" onClick={() => change({ ...NONE, zoom: 1.25 })}>+</button>
            {status !== 'on' && <HandToggle className="btn btn-quiet" />}
            <button type="button" className="btn btn-sun" data-testid="board-3d-close" onClick={() => setDeep(false)}>Close 3D</button>
          </div>
        </div>
      )}
      {tracks.length > 0 && !deep && (
        <button type="button" className="btn btn-sun board-3d-open" data-testid="board-3d" onClick={() => setDeep(true)}>3D board</button>
      )}
      {tracks.length > 0 && !deep && (
        <div className="absolute bottom-2 right-2 flex items-center rounded-full bg-black/30 p-0.5 sm:bottom-3 sm:right-3 sm:gap-1 sm:p-1 text-white" role="group" aria-label="Board zoom">
          <button type="button" className="board-tool" onClick={() => setZoom((z) => Math.max(0, z - 1))} disabled={zoom === 0} aria-label="Zoom out">−</button>
          <button type="button" className="board-tool w-12 text-sm sm:w-14" onClick={() => { setZoom(3); requestAnimationFrame(follow); }} aria-label={`${Math.round(ZOOMS[zoom] * 100)}% zoom. Reset and show the latest drawing`}>{Math.round(ZOOMS[zoom] * 100)}%</button>
          <button type="button" className="board-tool" onClick={() => setZoom((z) => Math.min(ZOOMS.length - 1, z + 1))} disabled={zoom === ZOOMS.length - 1} aria-label="Zoom in">+</button>
        </div>
      )}
    </div>
  );
}
