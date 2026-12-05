'use client';

import { useEffect, useState } from 'react';
import { apply, containRect, frameToScreen, type Matrix, type Quad } from '@/lib/handwriting/geometry';
import type { PagePoint } from '@/lib/handwriting/schema';
import { MarkLayer, type Mark } from './MarkLayer';

interface Box { left: number; top: number; w: number; h: number; vw: number; vh: number }

/**
 * Sits over the live video (a separate layer: the video itself is never touched) and draws the
 * paper's outline and the marks. Marks are in page coordinates; the paper's current place in the
 * picture, and how the picture fits its box, carry them to the right pixels.
 */
export function LiveOverlay({ video, matrix, quad, marks, tone, upsideDown, dim }: { video: HTMLVideoElement; matrix: Matrix | null; quad: Quad | null; marks: Mark[]; tone: 'ok' | 'moving' | 'lost'; upsideDown: boolean; dim: boolean }) {
  const [box, setBox] = useState<Box>({ left: 0, top: 0, w: 0, h: 0, vw: 0, vh: 0 });
  useEffect(() => {
    const read = () => setBox({ left: video.offsetLeft, top: video.offsetTop, w: video.clientWidth, h: video.clientHeight, vw: video.videoWidth, vh: video.videoHeight });
    read();
    const observer = new ResizeObserver(read);
    observer.observe(video);
    video.addEventListener('loadedmetadata', read);
    video.addEventListener('resize', read);
    return () => { observer.disconnect(); video.removeEventListener('loadedmetadata', read); video.removeEventListener('resize', read); };
  }, [video]);
  const rect = containRect(box.w, box.h, box.vw, box.vh);
  const flip = (p: PagePoint): PagePoint => (upsideDown ? { x: 1 - p.x, y: 1 - p.y } : p);
  const map = (p: PagePoint) => { const f = matrix ? flip(apply(matrix, p)) : p; return frameToScreen(f, rect); };
  const outline = quad ? { points: quad.map((q) => frameToScreen(flip(q), rect)), tone } : null;
  return (
    <div className="pointer-events-none absolute" style={{ left: box.left, top: box.top, width: box.w, height: box.h }} data-testid="live-overlay" data-has-paper={matrix ? 'true' : 'false'}>
      <MarkLayer marks={matrix ? marks : []} map={map} width={box.w} height={box.h} dim={dim} outline={outline} testId="live-marks" />
    </div>
  );
}
