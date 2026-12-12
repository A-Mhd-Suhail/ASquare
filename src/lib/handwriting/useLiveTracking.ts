'use client';

import { inkRows } from './rows';
import { useCallback, useEffect, useRef, useState } from 'react';
import { pageAspect, pageToFrame, type Matrix, type Quad } from './geometry';
import { PaperTracker, detectPaper, type Snapshot } from './paper';
import { inkMap, WritingWatcher, type WritePhase } from './changes';
import { toGrey, warpToPage } from './rectify';

const DETECT_W = 320;
const TICK_MS = 110;
const INK_W = 120;

export interface LiveTracking {
  snapshot: Snapshot;
  /** Paper's width over height as it really is. */
  aspect: number;
  /** Page-to-frame homography, null while there is no paper. */
  matrix: Matrix | null;
  writing: WritePhase;
  /** The paper straightened, as a JPEG no wider than 1100 pixels. Null if no paper is in view. */
  /** The straightened page as a picture, and where the written lines are on it. */
  capture(): Promise<{ blob: Blob; aspect: number; rows(): [number, number, number, number][] } | null>;
  /** The page was analysed by hand: do not analyse the same writing again. */
  markAnalysed(): void;
}

const EMPTY: Snapshot = { state: 'searching', phase: 'searching', quad: null, confidence: 0, steady: false };

/**
 * Follows the paper in a live video: finds it, steadies it, straightens it and notices when the
 * writing on it has settled. Runs only while a video is given. Everything stays in this page.
 */
export function useLiveTracking(video: HTMLVideoElement | null, onSettled: () => void, upsideDown = false): LiveTracking {
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY);
  const [writing, setWriting] = useState<WritePhase>('idle');
  const [aspect, setAspect] = useState(1.414);
  const [matrix, setMatrix] = useState<Matrix | null>(null);
  const latest = useRef<{ snap: Snapshot; aspect: number; matrix: Matrix | null }>({ snap: EMPTY, aspect: 1.414, matrix: null });
  const watcher = useRef(new WritingWatcher());
  const settled = useRef(onSettled);
  const flipped = useRef(upsideDown);
  useEffect(() => { settled.current = onSettled; flipped.current = upsideDown; });

  useEffect(() => {
    if (!video) return;
    const tracker = new PaperTracker();
    watcher.current = new WritingWatcher();
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    let alive = true;
    const timer = setInterval(() => {
      if (!alive || !context || !video.videoWidth || video.readyState < 2) return;
      const frameAspect = video.videoWidth / video.videoHeight;
      canvas.width = DETECT_W;
      canvas.height = Math.round(DETECT_W / frameAspect);
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      const grey = toGrey(image.data);
      const snap = tracker.update(detectPaper(grey, canvas.width, canvas.height));
      let m: Matrix | null = null;
      let asp = latest.current.aspect;
      if (snap.quad) {
        // Shown upside down, the paper is read from its other corner so that the page stands upright.
        const q = snap.quad;
        const upright: Quad = flipped.current ? [q[2], q[3], q[0], q[1]] : q;
        m = pageToFrame(upright);
        asp = pageAspect(upright, frameAspect);
      }
      latest.current = { snap, aspect: asp, matrix: m };
      setSnapshot(snap);
      setAspect(asp);
      setMatrix(m);
      if (snap.state === 'tracking' && m) {
        const h = Math.max(32, Math.round(INK_W / asp));
        const page = toGrey(warpToPage(image.data, canvas.width, canvas.height, m, INK_W, h));
        const result = watcher.current.push(inkMap(page), performance.now(), snap.steady, INK_W);
        setWriting(result.phase);
        if (result.analyse) settled.current();
      } else setWriting('idle');
    }, TICK_MS);
    return () => { alive = false; clearInterval(timer); setSnapshot(EMPTY); setMatrix(null); setWriting('idle'); };
  }, [video]);

  const capture = useCallback(async () => {
    const { snap, aspect: asp, matrix: m } = latest.current;
    if (!video || !video.videoWidth || snap.state === 'searching' || !m) return null;
    const scale = Math.min(1, 1920 / video.videoWidth);
    const c = document.createElement('canvas');
    c.width = Math.round(video.videoWidth * scale);
    c.height = Math.round(video.videoHeight * scale);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, c.width, c.height);
    const src = ctx.getImageData(0, 0, c.width, c.height);
    const outW = Math.min(1100, Math.round(c.width * 0.9));
    const outH = Math.round(outW / asp);
    const out = document.createElement('canvas');
    out.width = outW; out.height = outH;
    const octx = out.getContext('2d');
    if (!octx) return null;
    octx.putImageData(new ImageData(warpToPage(src.data, c.width, c.height, m, outW, outH), outW, outH), 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, 'image/jpeg', 0.9));
    if (!blob) return null;
    const pixels = octx.getImageData(0, 0, outW, outH).data;
    return { blob, aspect: asp, rows: () => inkRows(toGrey(pixels), outW, outH) };
  }, [video]);

  const markAnalysed = useCallback(() => watcher.current.markAnalysed(), []);
  return { snapshot, aspect, matrix, writing, capture, markAnalysed };
}

export type { Quad };
