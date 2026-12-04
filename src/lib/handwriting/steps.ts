/**
 * Turns what a reader saw into steps, and decides which lines are still being written.
 * A line like "25 -" is unfinished: it must never be judged, because the student has not
 * finished it yet.
 */
import { boxFrom, type PageBox } from './schema';

export interface RawLine {
  text: string;
  confidence: number;
  /** [x, y, w, h] in page coordinates, 0 to 1. */
  box?: [number, number, number, number];
  confirmed?: boolean;
  page?: number;
}

/** A line that stops in the middle: ends in an operator, "=", or an open bracket, or has an operator and no number after it. */
export function isUnfinished(text: string): boolean {
  const t = text.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!t) return false;
  if ((t.match(/\(/g)?.length ?? 0) > (t.match(/\)/g)?.length ?? 0)) return true;
  if (/[+\-−–—×x÷*/=(]\s*$/.test(t) && /\d|[+\-−–—×÷*/=]/.test(t)) {
    // "x" only counts as a times sign between numbers.
    if (/[xX]\s*$/.test(t) && !/\d\s*[xX]\s*$/.test(t)) return false;
    // A lone "-" or "_" is a column rule, not an unfinished sum.
    if (/^[-_=−–—\s.]{2,}$/.test(t)) return false;
    return true;
  }
  return false;
}

const centre = (b: [number, number, number, number]) => b[1] + b[3] / 2;

/** Joins pieces that sit on the same row ("47 + 38" and "= 75" read apart) and orders rows top to bottom. */
export function segmentSteps(lines: RawLine[]): RawLine[] {
  const withBox = lines.filter((l) => l.box);
  if (withBox.length !== lines.length || lines.length < 2) return lines.map((l) => ({ ...l }));
  const ordered = [...lines].sort((a, b) => centre(a.box!) - centre(b.box!) || a.box![0] - b.box![0]);
  const rows: RawLine[][] = [];
  for (const line of ordered) {
    const row = rows.at(-1);
    const last = row?.at(-1);
    const overlap = last ? Math.min(last.box![1] + last.box![3], line.box![1] + line.box![3]) - Math.max(last.box![1], line.box![1]) : 0;
    const smaller = last ? Math.min(last.box![3], line.box![3]) : 1;
    if (row && last && smaller > 0 && overlap / smaller > 0.6) row.push(line);
    else rows.push([line]);
  }
  return rows.map((row) => {
    if (row.length === 1) return { ...row[0] };
    const sorted = [...row].sort((a, b) => a.box![0] - b.box![0]);
    const x0 = Math.min(...sorted.map((l) => l.box![0]));
    const y0 = Math.min(...sorted.map((l) => l.box![1]));
    const x1 = Math.max(...sorted.map((l) => l.box![0] + l.box![2]));
    const y1 = Math.max(...sorted.map((l) => l.box![1] + l.box![3]));
    return {
      text: sorted.map((l) => l.text.trim()).join(' '),
      confidence: Math.min(...sorted.map((l) => l.confidence)),
      confirmed: sorted.every((l) => l.confirmed),
      page: sorted[0].page,
      box: [x0, y0, x1 - x0, y1 - y0] as [number, number, number, number],
    };
  });
}

export const stepId = (page: number, index: number) => `p${page + 1}s${index + 1}`;
export const bboxOf = (line: RawLine): PageBox | null => boxFrom(line.box);

/** Whether two reads of a step are the same words, ignoring spacing and case. */
export const sameWords = (a: string, b: string) => a.replace(/\s+/g, '').toLowerCase() === b.replace(/\s+/g, '').toLowerCase();
