'use client';

/**
 * Getting an uploaded picture of paper ready to read: the right way up, cropped to the paper,
 * straightened, with the light evened out. The original is never changed: each step makes a new
 * picture from it, so the student can always see and use the original.
 */
import { judgeFrame, type PictureHint } from '@/components/work/frame';
import { pageAspect, pageToFrame } from './geometry';
import { detectPaper } from './paper';
import { stretchContrast, toGrey, warpToPage } from './rectify';

export interface Options { rotate: 0 | 90 | 180 | 270; straighten: boolean; enhance: boolean }
export interface Prepared { blob: Blob; width: number; height: number; /** Whether a paper edge was found to crop and straighten along. */ straightened: boolean }

export async function decode(file: Blob): Promise<ImageBitmap | null> {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { return null; }
}

function draw(bitmap: ImageBitmap, rotate: Options['rotate'], maxEdge: number): HTMLCanvasElement {
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale), h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  const turned = rotate === 90 || rotate === 270;
  canvas.width = turned ? h : w;
  canvas.height = turned ? w : h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotate * Math.PI) / 180);
  ctx.drawImage(bitmap, -w / 2, -h / 2, w, h);
  return canvas;
}

export async function prepare(bitmap: ImageBitmap, options: Options): Promise<Prepared> {
  let canvas = draw(bitmap, options.rotate, 1800);
  let straightened = false;
  if (options.straighten) {
    const small = draw(bitmap, options.rotate, 320);
    const g = toGrey(small.getContext('2d')!.getImageData(0, 0, small.width, small.height).data);
    const found = detectPaper(g, small.width, small.height);
    if (found && found.confidence >= 0.6 && found.coverage >= 0.2 && found.coverage < 0.97) {
      const m = pageToFrame(found.quad);
      if (m) {
        const src = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
        const outW = Math.min(1600, canvas.width);
        const outH = Math.round(outW / pageAspect(found.quad, canvas.width / canvas.height));
        const out = document.createElement('canvas');
        out.width = outW; out.height = outH;
        out.getContext('2d')!.putImageData(new ImageData(warpToPage(src.data, canvas.width, canvas.height, m, outW, outH), outW, outH), 0, 0);
        canvas = out;
        straightened = true;
      }
    }
  }
  if (options.enhance) {
    const ctx = canvas.getContext('2d')!;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    ctx.putImageData(new ImageData(stretchContrast(data.data), canvas.width, canvas.height), 0, 0);
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  return { blob: blob ?? new Blob(), width: canvas.width, height: canvas.height, straightened };
}

/** Whether a picture is dark, bright, blurry or fine, judged on a small grey copy. */
export function judgePicture(bitmap: ImageBitmap): PictureHint {
  const c = document.createElement('canvas');
  c.width = 320; c.height = 240;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0, 320, 240);
  return judgeFrame(toGrey(ctx.getImageData(0, 0, 320, 240).data), 320, 240);
}
