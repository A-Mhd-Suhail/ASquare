'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BOARD, paintInk } from '@/lib/airwrite/read';
import type { Stroke } from '@/lib/airwrite/recognise';
import { tidy } from '@/lib/airwrite/tidy';
import { HandToggle, useHands } from './HandControl';
import { HAND_PEN } from './pen';

/** A place marked on the writing: the box is parts of the board, from 0 to 1. */
export interface InkMark { box: [number, number, number, number]; right: boolean; note?: string }

/**
 * The writing board. In front of the camera a pinch puts the pen down and opening the fingers
 * lifts it; a finger, a stylus or the mouse write on it too.
 */
export function AirPad({ onCheck, busy = false, checkLabel = 'Check my writing', marks = [], onChange, question }: {
  onCheck(strokes: Stroke[]): void;
  busy?: boolean;
  checkLabel?: string;
  marks?: InkMark[];
  /** The writing changed, so old marks no longer belong to it. */
  onChange?(): void;
  /** Shown above the board when it fills the screen and hides the page. */
  question?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const drawing = useRef<number | null>(null);
  const [count, setCount] = useState(0);
  const { status } = useHands();

  // With the hand on, the board fills the screen; after checking it steps back to show the result.
  const [small, setSmall] = useState(false);
  const big = status === 'on' && !small;

  const redraw = () => { if (canvas.current) paintInk(canvas.current, strokes.current); };
  // The canvas is made afresh when the board grows or shrinks, and the writing is put back on it.
  const attach = useCallback((el: HTMLCanvasElement | null) => { canvas.current = el; if (el) paintInk(el, strokes.current); }, []);
  useEffect(() => {
    if (!big) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setSmall(true); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [big]);

  const point = (e: React.PointerEvent) => {
    const box = canvas.current!.getBoundingClientRect();
    const within = (n: number) => Math.min(1, Math.max(0, n));
    return { x: within((e.clientX - box.left) / box.width) * BOARD.width, y: within((e.clientY - box.top) / box.height) * BOARD.height };
  };
  function down(e: React.PointerEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    try { canvas.current!.setPointerCapture(e.pointerId); } catch { /* the hand's pen has nothing to capture */ }
    drawing.current = e.pointerId;
    strokes.current.push([point(e)]);
    redraw();
  }
  function moved(e: React.PointerEvent) {
    if (drawing.current !== e.pointerId) return;
    strokes.current.at(-1)!.push(point(e));
    redraw();
  }
  function up(e: React.PointerEvent) {
    if (drawing.current !== e.pointerId) return;
    drawing.current = null;
    const last = strokes.current.at(-1)!;
    // Writing by hand in the air (the pen the hand control makes) is evened out.
    if (e.pointerType === 'pen' && e.pointerId === HAND_PEN) { strokes.current[strokes.current.length - 1] = tidy(last); redraw(); }
    // A dot is a tap: give it a little length so it is seen.
    if (last.length === 1) last.push({ x: last[0].x + 1, y: last[0].y });
    setCount(strokes.current.length);
    onChange?.();
  }
  const change = (next: Stroke[]) => { strokes.current = next; setCount(next.length); redraw(); onChange?.(); };

  const board = (
    <div className="air-board">
      <canvas ref={attach} width={BOARD.width} height={BOARD.height} data-hand-draw data-hand-full={big || undefined} data-testid="air-canvas" data-strokes={count} role="img" aria-label="Writing board. You can type your answer instead." onPointerDown={down} onPointerMove={moved} onPointerUp={up} onPointerCancel={up} />
      {marks.length > 0 && (
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="air-marks" aria-hidden="true" data-testid="air-marks">
          {marks.map((m, i) => (
            <rect key={i} data-right={m.right} x={Math.max(0, m.box[0] - 0.015)} y={Math.max(0, m.box[1] - 0.025)} width={m.box[2] + 0.03} height={m.box[3] + 0.05} rx="0.02" fill="none" stroke={m.right ? '#1f8a4c' : '#c62828'} strokeWidth="3" vectorEffect="non-scaling-stroke" strokeDasharray={m.right ? undefined : '8 5'} />
          ))}
        </svg>
      )}
      {marks.map((m, i) => m.note && <p key={i} className="air-note" style={{ left: `${m.box[0] * 100}%`, top: `${Math.min(86, (m.box[1] + m.box[3]) * 100 + 3)}%` }}>{m.note}</p>)}
    </div>
  );
  const buttons = (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn btn-sun" data-testid="air-check" disabled={!count || busy} onClick={() => { setSmall(true); onCheck(strokes.current.map((s) => [...s])); }}>{busy ? 'Reading…' : checkLabel}</button>
      <button type="button" className="btn btn-quiet" data-testid="air-undo" disabled={!count || busy} onClick={() => change(strokes.current.slice(0, -1))}>Undo</button>
      <button type="button" className="btn btn-quiet" data-testid="air-clear" data-no-dwell disabled={!count || busy} onClick={() => change([])}>Rub out all</button>
      {big && <button type="button" className="btn btn-quiet" data-testid="air-small" onClick={() => setSmall(true)}>Close</button>}
      {!big && status === 'on' && <button type="button" className="btn btn-primary" data-testid="air-big" onClick={() => setSmall(false)}>Write big with my hand</button>}
      {status !== 'on' && <span className="holo-hands"><HandToggle className="btn btn-quiet" /></span>}
    </div>
  );

  if (big) {
    return (
      <div data-testid="air-pad">
        {createPortal(
          <div className="air-full" role="dialog" aria-modal="true" aria-label="Write with your hand" data-testid="air-full">
            {question && <p className="air-question">{question}</p>}
            <p className="air-how"><strong>One finger</strong> up (or pinch) writes. <strong>Open hand</strong> moves. Write big.</p>
            <p className="air-turn">Turn your phone sideways for more room.</p>
            {buttons}
            {board}
          </div>, document.body)}
      </div>
    );
  }
  return (
    <div className="space-y-2" data-testid="air-pad">
      <p className="text-soft">{status === 'on' ? 'Press “Write big with my hand” to write in the air.' : 'Write with your finger or the mouse, or turn on your hand to write in the air.'}</p>
      {board}
      {buttons}
    </div>
  );
}
