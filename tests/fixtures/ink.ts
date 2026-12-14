import type { Stroke } from '@/lib/airwrite/recognise';

/**
 * Made-up handwriting for the air-writing reader. Deliberately not the reader's own shapes:
 * each character is drawn its own way, then slanted, stretched and shaken.
 */
type P = [number, number];
const oval = (cx: number, cy: number, rx: number, ry: number, from = -90, sweep = 360): P[] =>
  Array.from({ length: 17 }, (_, i) => { const a = ((from + (sweep * i) / 16) * Math.PI) / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as P; });

const SHAPES: Record<string, P[][]> = {
  '0': [oval(0.3, 0.5, 0.28, 0.5, -80, -360)],
  '1': [[[0.32, 0.02], [0.3, 0.5], [0.31, 1]]],
  '2': [[[0.05, 0.22], [0.18, 0.03], [0.45, 0.02], [0.6, 0.2], [0.52, 0.42], [0.04, 0.98], [0.64, 0.97]]],
  '3': [[[0.06, 0.08], [0.35, 0], [0.58, 0.18], [0.42, 0.42], [0.2, 0.48], [0.48, 0.55], [0.6, 0.78], [0.38, 0.99], [0.04, 0.9]]],
  '4': [[[0.45, 0.02], [0.03, 0.66], [0.68, 0.66]], [[0.5, 0.3], [0.5, 1]]],
  '5': [[[0.55, 0.02], [0.1, 0.03], [0.07, 0.44], [0.36, 0.38], [0.6, 0.55], [0.62, 0.8], [0.4, 0.98], [0.04, 0.93]]],
  '6': [[[0.52, 0.02], [0.24, 0.2], [0.06, 0.55], [0.1, 0.85], [0.33, 1], [0.56, 0.86], [0.55, 0.62], [0.33, 0.52], [0.08, 0.68]]],
  '7': [[[0.02, 0.04], [0.62, 0.02], [0.24, 1]]],
  '8': [[[0.34, 0.48], [0.12, 0.3], [0.2, 0.05], [0.48, 0.04], [0.56, 0.27], [0.34, 0.48], [0.08, 0.7], [0.16, 0.95], [0.48, 0.97], [0.6, 0.73], [0.34, 0.48]]],
  '9': [[[0.56, 0.22], [0.36, 0.02], [0.1, 0.12], [0.06, 0.36], [0.26, 0.5], [0.52, 0.4], [0.57, 0.14], [0.55, 0.6], [0.48, 1]]],
  '+': [[[0.02, 0.55], [0.62, 0.55]], [[0.32, 0.25], [0.32, 0.85]]],
  '-': [[[0.04, 0.56], [0.55, 0.54]]],
  '×': [[[0.06, 0.3], [0.56, 0.82]], [[0.56, 0.3], [0.06, 0.82]]],
  '=': [[[0.03, 0.45], [0.6, 0.44]], [[0.04, 0.68], [0.6, 0.67]]],
  '÷': [[[0.02, 0.55], [0.6, 0.55]], [[0.3, 0.32], [0.31, 0.34]], [[0.3, 0.76], [0.31, 0.78]]],
};

let seed = 7;
const shake = (amount: number) => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - 0.5) * 2 * amount; };

/** Writes text in rows ("\n"), each character `tall` high, as the strokes a finger would leave. */
export function ink(text: string, { tall = 120, slant = 0.08, wobble = 0.025, wide = 1 } = {}): Stroke[] {
  return text.split('\n').flatMap((row, line) => {
    let x = 40;
    return [...row.replace(/ /g, '')].flatMap((c) => {
      const left = x;
      x += tall * 0.68 * wide + tall * 0.28;
      return SHAPES[c].map((stroke) => stroke.flatMap((point, i): { x: number; y: number }[] => {
        const at = ([px, py]: P) => ({ x: left + (px + (0.5 - py) * slant) * tall * wide + shake(wobble * tall), y: 40 + line * tall * 1.7 + py * tall + shake(wobble * tall) });
        if (i === 0) return [at(point)];
        const [ax, ay] = stroke[i - 1];
        return [0.25, 0.5, 0.75, 1].map((f) => at([ax + (point[0] - ax) * f, ay + (point[1] - ay) * f]));
      }));
    });
  });
}
