'use client';

import { useEffect, useRef } from 'react';
import { handStream, onHands } from '@/lib/hands/camera';
import type { Hand } from '@/lib/hands/gestures';

const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]];

function draw(canvas: HTMLCanvasElement, hands: Hand[]) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = '#8fe9ff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.5, width / 260);
  for (const hand of hands) {
    ctx.beginPath();
    for (const [a, b] of BONES) { ctx.moveTo((1 - hand[a].x) * width, hand[a].y * height); ctx.lineTo((1 - hand[b].x) * width, hand[b].y * height); }
    ctx.stroke();
    for (const p of hand) { ctx.beginPath(); ctx.arc((1 - p.x) * width, p.y * height, ctx.lineWidth * 1.3, 0, Math.PI * 2); ctx.fill(); }
  }
}

/** The camera's picture, mirrored, with the hands drawn over it, so students see what is being followed. */
export function HandPicture({ className = '' }: { className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const show = video.current;
    if (show && handStream()) { show.srcObject = handStream(); void show.play().catch(() => undefined); }
    return onHands((hands) => { if (canvas.current) draw(canvas.current, hands); });
  }, []);
  return (
    <div className={`hand-picture ${className}`} aria-hidden="true">
      <video ref={video} muted playsInline />
      <canvas ref={canvas} width={640} height={480} />
    </div>
  );
}
