'use client';

/**
 * Reads what was written on the air-writing board. Numbers and sums are read on this device.
 * Words go to the AI reader, only when the student asks and a parent has allowed it, as a plain
 * picture of the lines drawn: the camera's picture is never part of it.
 */
import { authHeaders } from '@/lib/client/supabase';
import { ReadLines } from '@/lib/handwriting/schema';
import type { RawLine } from '@/lib/handwriting/steps';
import { recognise, type Stroke } from './recognise';

/** The board's own size. Strokes are kept in these units whatever size it is shown at. */
export const BOARD = { width: 900, height: 520 };

export function paintInk(canvas: HTMLCanvasElement, strokes: Stroke[]) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#10261f';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of strokes) {
    ctx.beginPath();
    s.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    if (s.length === 1) ctx.lineTo(s[0].x + 0.1, s[0].y);
    ctx.stroke();
  }
}

/** Rows with their places as parts of the board, the same shape as rows read from paper. */
export const readOnDevice = (strokes: Stroke[]): RawLine[] => recognise(strokes).map((l) => ({
  text: l.text, confidence: l.confidence,
  box: [l.box[0] / BOARD.width, l.box[1] / BOARD.height, l.box[2] / BOARD.width, l.box[3] / BOARD.height] as [number, number, number, number],
}));

export async function readWithAI(strokes: Stroke[], studentRef: string): Promise<{ lines: RawLine[] } | { problem: string }> {
  const canvas = document.createElement('canvas');
  canvas.width = BOARD.width;
  canvas.height = BOARD.height;
  paintInk(canvas, strokes);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) return { problem: 'The writing could not be prepared. Type it instead.' };
  const form = new FormData();
  form.append('image', blob, 'writing.png');
  form.append('studentRef', studentRef);
  form.append('ai', '1');
  const response = await fetch('/api/work', { method: 'POST', body: form, headers: await authHeaders() }).catch(() => null);
  const body = (await response?.json().catch(() => null)) as unknown;
  if (!response?.ok) return { problem: (body as { error?: string } | null)?.error ?? 'The writing could not be read. Try again, or type it.' };
  const parsed = ReadLines.safeParse(body);
  if (!parsed.success) return { problem: 'The reader sent something unexpected, so nothing was marked.' };
  // Places come from the strokes themselves, when the rows match up one to one.
  const places = readOnDevice(strokes);
  return { lines: parsed.data.lines.map((l, i) => ({ text: l.text, confidence: l.confidence, box: places.length === parsed.data.lines.length ? places[i].box : undefined })) };
}
