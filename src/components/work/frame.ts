/** Simple checks made in the browser on the live picture. Nothing leaves the page. */
export type PictureHint = 'dark' | 'bright' | 'blurry' | 'good';

/** Judges a small grey copy of a frame: how light it is and how sharp its edges are. */
export function judgeFrame(grey: Uint8Array, width: number, height: number): PictureHint {
  let sum = 0;
  for (const value of grey) sum += value;
  const mean = sum / grey.length;
  if (mean < 60) return 'dark';
  if (mean > 235) return 'bright';
  let edges = 0;
  let squares = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const change = 4 * grey[i] - grey[i - 1] - grey[i + 1] - grey[i - width] - grey[i + width];
      edges += change; squares += change * change; count++;
    }
  }
  const spread = squares / count - (edges / count) ** 2;
  return spread < 40 ? 'blurry' : 'good';
}

export const HINTS: Record<PictureHint, string> = {
  dark: 'Too dark. Add more light.',
  bright: 'Too bright. Move away from the glare.',
  blurry: 'Hold the paper still, with the writing filling the frame.',
  good: 'Looks clear. Press Capture.',
};

/** A video frame as a JPEG no wider or taller than 1600 pixels, turned over if asked. */
export function capture(video: HTMLVideoElement, upsideDown: boolean): Promise<Blob | null> {
  const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const context = canvas.getContext('2d');
  if (!context || !canvas.width) return Promise.resolve(null);
  if (upsideDown) { context.translate(canvas.width, canvas.height); context.rotate(Math.PI); }
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
}
