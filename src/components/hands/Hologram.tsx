'use client';

import { useEffect, useRef, useState } from 'react';
import { useLearner } from '@/lib/client/learner';
import { onHands } from '@/lib/hands/camera';
import { Manipulator, type Change } from '@/lib/hands/gestures';
import type { Model, V } from '@/lib/hologram/models';
import { move, project, START, type View } from '@/lib/hologram/view';
import { HandToggle, useHands } from './HandControl';
import { HandPicture } from './Skeleton';

const NONE: Change = { yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0 };

/** The dots that make up some words, from drawing them off screen once. x and y are from the middle, in letter heights. */
function textDots(text: string): [number, number][] {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  const font = '700 96px "Noto Sans Tamil Variable", "Noto Sans Telugu Variable", "Atkinson Hyperlegible Next Variable", sans-serif';
  ctx.font = font;
  canvas.width = Math.min(2000, Math.ceil(ctx.measureText(text).width) + 20);
  canvas.height = 150;
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.fillText(text, canvas.width / 2, 75);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const dots: [number, number][] = [];
  for (let y = 0; y < canvas.height; y += 4) for (let x = 0; x < canvas.width; x += 4) if (data[(y * canvas.width + x) * 4 + 3] > 128) dots.push([(x - canvas.width / 2) / 96, (75 - y) / 96]);
  return dots;
}

function paint(ctx: CanvasRenderingContext2D, model: Model, view: View, size: { width: number; height: number }, t: number, words: Map<string, [number, number][]>) {
  ctx.clearRect(0, 0, size.width, size.height);
  const at = (p: V) => project(p, view, size);
  const unit = Math.min(size.width, size.height) * 0.38 * view.zoom;
  const shapes = model.shapes(t);
  const balls: { x: number; y: number; r: number; color: string; depth: number }[] = [];
  const labels: { x: number; y: number; text: string; depth: number }[] = [];
  const dots = (points: V[], color: string, radius: number) => {
    ctx.fillStyle = color;
    for (const p of points) {
      const s = at(p);
      // Further dots are fainter, which gives the picture its depth.
      ctx.globalAlpha = Math.max(0.08, Math.min(1, 0.55 - s.depth * 0.75));
      const r = radius * (s.scale / unit) * view.zoom;
      ctx.fillRect(s.x - r, s.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const shape of shapes) {
    if (shape.kind === 'dots') dots(shape.points, shape.color, (shape.size ?? 2) * 0.9);
    else if (shape.kind === 'path') {
      ctx.beginPath();
      shape.points.forEach((p, i) => { const s = at(p); if (i) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y); });
      if (shape.closed) ctx.closePath();
      // A wide faint line under a thin bright one reads as a glow, without slow shadows.
      ctx.strokeStyle = shape.color;
      ctx.globalAlpha = 0.22; ctx.lineWidth = (shape.width ?? 1) * 3.5; ctx.stroke();
      ctx.globalAlpha = 0.9; ctx.lineWidth = shape.width ?? 1; ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (shape.kind === 'ball') { const s = at(shape.at); balls.push({ x: s.x, y: s.y, r: shape.r * s.scale, color: shape.color, depth: s.depth }); }
    else if (shape.kind === 'label') labels.push({ ...at(shape.at), text: shape.text });
    else {
      let letters = words.get(shape.text);
      if (!letters) words.set(shape.text, (letters = textDots(shape.text)));
      // Shrink long words to fit, and give them thickness with layers.
      const widest = Math.max(1, ...letters.map(([x]) => Math.abs(x)));
      const h = Math.min(shape.height, 1.35 / widest);
      for (let layer = 3; layer >= 0; layer--) dots(letters.map(([x, y]): V => [shape.at[0] + x * h, shape.at[1] + y * h, shape.at[2] + layer * 0.07]), layer ? '#2f8fd8' : shape.color, layer ? 1.6 : 2.4);
    }
  }
  for (const b of balls.sort((a, c) => c.depth - a.depth)) {
    const shade = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.1, b.x, b.y, b.r);
    shade.addColorStop(0, '#ffffff'); shade.addColorStop(0.35, b.color); shade.addColorStop(1, '#0b2233');
    ctx.fillStyle = shade;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.font = `700 ${Math.max(12, Math.min(20, unit / 16))}px "Atkinson Hyperlegible Next Variable", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 4; ctx.strokeStyle = '#06141f'; ctx.fillStyle = '#ffffff';
  for (const l of labels) { ctx.strokeText(l.text, l.x, l.y); ctx.fillText(l.text, l.x, l.y); }
}

/**
 * The topic in 3D, over the whole screen. Turned, zoomed and moved by hand in front of the camera,
 * or with a finger, the mouse or the keys.
 */
export function Hologram({ model, onClose }: { model: Model; onClose(): void }) {
  const { profile } = useLearner();
  const { status } = useHands();
  const canvas = useRef<HTMLCanvasElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const view = useRef<View>(START);
  const touched = useRef(false);
  const [zoom, setZoom] = useState(1);

  /** Every way of handling it comes through here; what it shows is written on the canvas for tests. */
  const change = useRef((c: Change) => {
    touched.current = true;
    view.current = move(view.current, c);
    const el = canvas.current;
    if (el) for (const key of ['yaw', 'pitch', 'zoom', 'panX', 'panY'] as const) el.dataset[key] = view.current[key].toFixed(3);
  });

  useEffect(() => { close.current?.focus(); }, []);

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    const words = new Map<string, [number, number][]>();
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const began = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const width = el.clientWidth, height = el.clientHeight;
      if (el.width !== Math.round(width * ratio) || el.height !== Math.round(height * ratio)) { el.width = Math.round(width * ratio); el.height = Math.round(height * ratio); }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const t = calm ? 0 : (now - began) / 1000;
      // It turns gently by itself until someone takes hold of it.
      const shown = touched.current || calm ? view.current : { ...view.current, yaw: view.current.yaw + t * 0.25 };
      if (!touched.current) el.dataset.spin = shown.yaw.toFixed(3);
      paint(ctx, model, shown, { width, height }, t, words);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [model]);

  useEffect(() => {
    const hands = new Manipulator();
    return onHands((seen) => {
      const c = hands.update(seen);
      if (c.yaw || c.pitch || c.panX || c.panY || c.zoom !== 1) { change.current(c); setZoom(view.current.zoom); }
    });
  }, []);

  // Fingers and the mouse.
  useEffect(() => {
    const el = canvas.current!;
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
      if (down.size > 1) change.current({ ...NONE, zoom: before.spread > 8 ? after.spread / before.spread : 1, panX: dx, panY: dy });
      else if (point.move) change.current({ ...NONE, panX: dx, panY: dy });
      else change.current({ ...NONE, yaw: dx * 6, pitch: dy * 5 });
      setZoom(view.current.zoom);
    };
    const end = (e: PointerEvent) => { down.delete(e.pointerId); };
    const wheel = (e: WheelEvent) => { e.preventDefault(); change.current({ ...NONE, zoom: Math.exp(-e.deltaY * 0.0015) }); setZoom(view.current.zoom); };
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
  }, []);

  const by = (c: Partial<Change>) => { change.current({ ...NONE, ...c }); setZoom(view.current.zoom); };
  const reset = () => { view.current = START; touched.current = true; by({}); };
  function key(e: React.KeyboardEvent) {
    const turns: Record<string, Partial<Change>> = { ArrowLeft: { yaw: -0.2 }, ArrowRight: { yaw: 0.2 }, ArrowUp: { pitch: -0.15 }, ArrowDown: { pitch: 0.15 }, '+': { zoom: 1.15 }, '=': { zoom: 1.15 }, '-': { zoom: 1 / 1.15 } };
    if (e.key === 'Escape') onClose();
    else if (turns[e.key]) by(turns[e.key]);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  return (
    <div className="holo" role="dialog" aria-modal="true" aria-label={`${model.name} in 3D`} data-testid="hologram" data-model={model.id} onKeyDown={key}>
      {status === 'on' && <HandPicture className="holo-camera" />}
      <canvas ref={canvas} className="holo-canvas" data-hand-own data-testid="hologram-canvas" data-zoom={zoom.toFixed(3)} tabIndex={0} role="img" aria-label={`${model.name}. Arrow keys turn it, plus and minus zoom.`} />
      <div className="holo-top">
        <h2 className="font-display text-xl font-bold sm:text-2xl">{model.name}</h2>
        <button ref={close} type="button" className="btn btn-sun" data-testid="hologram-close" onClick={onClose}>Back to the lesson</button>
      </div>
      <div className="holo-bottom">
        <p className="holo-help">{status === 'on' ? 'Pinch and pull to turn. Pinch with both hands and stretch to zoom. Make a fist to move it.' : 'Drag to turn. Pinch or scroll to zoom. Drag with two fingers to move.'}</p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button type="button" className="btn btn-quiet" aria-label="Zoom out" onClick={() => by({ zoom: 1 / 1.2 })}>−</button>
          <button type="button" className="btn btn-quiet" aria-label="Zoom in" onClick={() => by({ zoom: 1.2 })}>+</button>
          <button type="button" className="btn btn-quiet" onClick={reset}>Start again</button>
          {status !== 'on' && <span className="holo-hands"><HandToggle className="btn btn-quiet" /></span>}
        </div>
        {profile && !profile.camera && <p className="holo-help text-sm">To use your hands, a grown-up can allow the camera in the Parent area.</p>}
      </div>
    </div>
  );
}
