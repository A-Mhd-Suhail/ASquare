/**
 * Perspective rectification: re-draws the paper as if seen straight on, so that page
 * coordinates are the same wherever the paper lies. Plain pixel maths: no model, no network.
 */
import { apply, type Matrix } from './geometry';

/** Samples a picture (RGBA) through a page-to-frame homography into an upright page of outW x outH pixels. */
export function warpToPage(src: Uint8ClampedArray, sw: number, sh: number, pageToFrameMatrix: Matrix, outW: number, outH: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(new ArrayBuffer(outW * outH * 4));
  for (let oy = 0; oy < outH; oy++) {
    for (let ox = 0; ox < outW; ox++) {
      const f = apply(pageToFrameMatrix, { x: (ox + 0.5) / outW, y: (oy + 0.5) / outH });
      const sx = f.x * sw - 0.5;
      const sy = f.y * sh - 0.5;
      const o = (oy * outW + ox) * 4;
      if (sx < -0.5 || sy < -0.5 || sx > sw - 0.5 || sy > sh - 0.5) { out[o] = out[o + 1] = out[o + 2] = 255; out[o + 3] = 255; continue; }
      const x0 = Math.max(0, Math.min(sw - 2, Math.floor(sx)));
      const y0 = Math.max(0, Math.min(sh - 2, Math.floor(sy)));
      const fx = Math.min(1, Math.max(0, sx - x0));
      const fy = Math.min(1, Math.max(0, sy - y0));
      const i00 = (y0 * sw + x0) * 4, i10 = i00 + 4, i01 = i00 + sw * 4, i11 = i01 + 4;
      for (let c = 0; c < 3; c++) out[o + c] = src[i00 + c] * (1 - fx) * (1 - fy) + src[i10 + c] * fx * (1 - fy) + src[i01 + c] * (1 - fx) * fy + src[i11 + c] * fx * fy;
      out[o + 3] = 255;
    }
  }
  return out;
}

/** The grey (0 to 255) version of an RGBA picture. */
export function toGrey(rgba: Uint8ClampedArray): Uint8Array {
  const grey = new Uint8Array(rgba.length / 4);
  for (let i = 0; i < grey.length; i++) grey[i] = (rgba[i * 4] * 3 + rgba[i * 4 + 1] * 6 + rgba[i * 4 + 2]) / 10;
  return grey;
}

/** Stretches the lightest and darkest of a picture to fill the range, so faint pencil and dim light show up. Alters a copy. */
export function stretchContrast(rgba: Uint8ClampedArray): Uint8ClampedArray<ArrayBuffer> {
  const grey = toGrey(rgba);
  const hist = new Array<number>(256).fill(0);
  for (const g of grey) hist[g]++;
  const cut = grey.length * 0.01;
  let lo = 0, hi = 255, acc = 0;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > cut) { lo = i; break; } }
  acc = 0;
  for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > cut) { hi = i; break; } }
  const out = new Uint8ClampedArray(new ArrayBuffer(rgba.length));
  if (hi - lo < 20) { out.set(rgba); return out; }
  const scale = 255 / (hi - lo);
  for (let i = 0; i < rgba.length; i += 4) { out[i] = (rgba[i] - lo) * scale; out[i + 1] = (rgba[i + 1] - lo) * scale; out[i + 2] = (rgba[i + 2] - lo) * scale; out[i + 3] = 255; }
  return out;
}
