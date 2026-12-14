/**
 * A shaded drawing of a hand that the real tracker (MediaPipe) recognises, painted on a canvas that
 * stands in for the camera. It is run in the page by Playwright, so it must not use anything outside.
 */
export interface DrawnHand {
  /** The middle of the palm in the 640 by 480 picture. */
  x: number; y: number;
  /** 0 is open; 1 is thumb meeting index finger. */
  pinch: number;
  show: boolean;
  /** Pixels from wrist to middle knuckle. */
  size: number;
}

export function cameraOfADrawnHand() {
  type P = [number, number];
  const w = window as unknown as { __cam: DrawnHand };
  w.__cam = { x: 320, y: 300, pinch: 0, show: true, size: 70 };

  function draw(ctx: CanvasRenderingContext2D, cx: number, cy: number, S: number, pinch: number) {
    const P = (x: number, y: number): P => [cx + x * S, cy + y * S];
    const skin = '#d9a07a', dark = '#a86f50', light = '#eec3a0';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const seg = (points: P[], width: number) => {
      for (const [color, part, shift] of [[dark, 1, 0], [skin, 0.86, 0], [light, 0.4, -0.05]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width * S * part;
        ctx.beginPath();
        points.forEach(([x, y], i) => { const at = P(x + shift, y); if (i) ctx.lineTo(...at); else ctx.moveTo(...at); });
        ctx.stroke();
      }
    };
    const mix = (a: number, b: number) => a + (b - a) * pinch;
    // Arm, five fingers, then the palm over their roots.
    seg([[0, 0.55], [0.05, 1.8]], 0.72);
    seg([[-0.3, -0.3], [mix(-0.4, -0.47), mix(-0.85, -0.76)], [mix(-0.45, -0.41), mix(-1.2, -1.18)], [mix(-0.5, -0.32), mix(-1.5, -1)]], 0.27);
    seg([[0, -0.35], [0, -0.95], [0, -1.38], [0, -1.72]], 0.28);
    seg([[0.27, -0.3], [0.33, -0.86], [0.37, -1.27], [0.4, -1.58]], 0.27);
    seg([[0.5, -0.18], [0.62, -0.63], [0.7, -0.93], [0.76, -1.18]], 0.23);
    seg([[-0.3, 0.4], [-0.62, 0.05], [mix(-0.86, -0.6), mix(-0.28, -0.45)], [mix(-1.05, -0.3), mix(-0.55, -0.97)]], 0.3);
    const shade = ctx.createRadialGradient(...P(-0.1, -0.05), S * 0.1, ...P(0, 0), S * 0.8);
    shade.addColorStop(0, light); shade.addColorStop(0.6, skin); shade.addColorStop(1, dark);
    ctx.fillStyle = shade;
    const curve = (a: number, b: number, c: number, d: number) => ctx.quadraticCurveTo(...P(a, b), ...P(c, d));
    ctx.beginPath();
    ctx.moveTo(...P(-0.34, 0.62));
    curve(-0.66, 0.25, -0.44, -0.3); curve(-0.2, -0.55, 0.1, -0.48); curve(0.45, -0.45, 0.62, -0.2); curve(0.6, 0.3, 0.4, 0.65); curve(0, 0.8, -0.34, 0.62);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,50,.45)';
    ctx.lineWidth = S * 0.025;
    ctx.beginPath(); ctx.moveTo(...P(-0.4, -0.1)); curve(0, 0.05, 0.5, -0.15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(...P(-0.38, -0.12)); curve(-0.05, 0.2, -0.05, 0.6); ctx.stroke();
  }

  navigator.mediaDevices.getUserMedia = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext('2d')!;
    let n = 0;
    const paint = () => {
      const s = w.__cam;
      n++;
      ctx.fillStyle = '#2a3b55';
      ctx.fillRect(0, 0, 640, 480);
      // A little shake, as a real hand has.
      if (s.show) draw(ctx, s.x + Math.sin(n * 1.7) * 1.2, s.y + Math.cos(n * 2.3) * 1.2, s.size, s.pinch);
    };
    paint();
    setInterval(paint, 33);
    return canvas.captureStream(30);
  };
}
