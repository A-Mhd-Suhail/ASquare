/**
 * Chalk drawing pieces shared by the teaching animations. Each moving piece
 * names its motion in `data-anim`; the board animator plays it, so pausing
 * freezes it and reduced motion shows it finished.
 */
import type { Beat, Params } from '@/lib/animation/types';
import { CHALK } from '../chalk';
import { Emoji } from '../visuals-basic';

export { CHALK, CYCLE } from '../chalk';

export interface SceneContext {
  beats: Beat[];
  params: Params;
  /** English words are written on the board only for English answers. */
  en: boolean;
  /** How many parts are on the board now. */
  shown: number;
  styleId: string;
}
export interface Drawing {
  w: number;
  h: number;
  /** Drawn when the picture first appears. */
  back?: React.ReactNode;
  /** One for each beat, in order. */
  parts: React.ReactNode[];
}
export type Draw = (context: SceneContext) => Drawing;

type Children = { children: React.ReactNode };

export const Pop = ({ children }: Children) => <g data-anim="pop">{children}</g>;
export const Fade = ({ children }: Children) => <g data-anim="fade">{children}</g>;
/** Travels to its place from `dx`, `dy` away. */
export const Move = ({ dx = 0, dy = 0, children }: Children & { dx?: number; dy?: number }) => <g data-anim="move" data-dx={dx} data-dy={dy}>{children}</g>;
/** Grows out of the point `x`, `y`. */
export const Grow = ({ x, y, children }: Children & { x: number; y: number }) => <g data-anim="grow" data-origin={`${x} ${y}`}>{children}</g>;
/** Swings into place around the point `x`, `y`, starting `by` degrees away. */
export const Turn = ({ x, y, by, children }: Children & { x: number; y: number; by: number }) => <g data-anim="turn" data-origin={`${x} ${y}`} data-turn={by}>{children}</g>;

/** A stroke drawn as if by hand. */
export const Line = ({ d, color = CHALK.white, width = 3, fill = 'none' }: { d: string; color?: string; width?: number; fill?: string }) =>
  <path data-anim="draw" d={d} fill={fill} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;

/** A dotted guide. It fades in, because drawing would make it solid. */
export const Dashed = ({ d, color = CHALK.white, width = 3 }: { d: string; color?: string; width?: number }) =>
  <path data-anim="fade" d={d} fill="none" stroke={color} strokeWidth={width} strokeDasharray="7 7" strokeLinecap="round" />;

export const Arrow = ({ x1, y1, x2, y2, color = CHALK.blue, width = 3 }: { x1: number; y1: number; x2: number; y2: number; color?: string; width?: number }) => {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const tip = (turn: number) => `${(x2 - 10 * Math.cos(angle + turn)).toFixed(1)} ${(y2 - 10 * Math.sin(angle + turn)).toFixed(1)}`;
  return <Line d={`M${x1} ${y1} L${x2} ${y2} M${tip(0.5)} L${x2} ${y2} L${tip(-0.5)}`} color={color} width={width} />;
};

export const Text = ({ x, y, children, size = 15, color = CHALK.white, anchor = 'middle', bold = false }: { x: number; y: number; children: React.ReactNode; size?: number; color?: string; anchor?: 'start' | 'middle' | 'end'; bold?: boolean }) =>
  <g data-anim="fade"><text x={x} y={y} fontSize={size} fill={color} textAnchor={anchor} fontWeight={bold ? 700 : 400} dominantBaseline="middle">{children}</text></g>;

export const Pic = ({ x, y, size = 32, art }: { x: number; y: number; size?: number; art: string }) => <Emoji x={x} y={y} size={size} char={art} />;

export const Ring = ({ x, y, r, color = CHALK.yellow, fill = 'none' }: { x: number; y: number; r: number; color?: string; fill?: string }) =>
  <Line d={`M${x} ${y - r} a${r} ${r} 0 1 1 -0.1 0`} color={color} fill={fill} />;

export const Dot = ({ x, y, r = 5, color = CHALK.white }: { x: number; y: number; r?: number; color?: string }) => <circle cx={x} cy={y} r={r} fill={color} />;

/** A box with soft corners. */
export const Box = ({ x, y, w, h, color = CHALK.white, r = 12 }: { x: number; y: number; w: number; h: number; color?: string; r?: number }) =>
  <Line d={`M${x + r} ${y} h${w - 2 * r} q${r} 0 ${r} ${r} v${h - 2 * r} q0 ${r} ${-r} ${r} h${-(w - 2 * r)} q${-r} 0 ${-r} ${-r} v${-(h - 2 * r)} q0 ${-r} ${r} ${-r} Z`} color={color} />;

export const Cloud = ({ x, y, s = 1, color = CHALK.white }: { x: number; y: number; s?: number; color?: string }) =>
  <Line d={`M${x - 42 * s} ${y + 14 * s} q${-20 * s} ${-4 * s} ${-8 * s} ${-20 * s} q${2 * s} ${-22 * s} ${28 * s} ${-14 * s} q${16 * s} ${-26 * s} ${38 * s} ${-4 * s} q${28 * s} ${-8 * s} ${28 * s} ${18 * s} q${16 * s} ${16 * s} ${-10 * s} ${20 * s} Z`} color={color} />;

export const Sun = ({ x, y, r = 22 }: { x: number; y: number; r?: number }) => (
  <g>
    <Pop><circle cx={x} cy={y} r={r} fill={CHALK.yellow} opacity={0.9} /></Pop>
    <Line d={Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; const at = (d: number) => `${(x + d * Math.cos(a)).toFixed(1)} ${(y + d * Math.sin(a)).toFixed(1)}`; return `M${at(r + 6)} L${at(r + 15)}`; }).join(' ')} color={CHALK.yellow} />
  </g>
);

/** A cheerful chalk child, standing with feet at `x`, `y`. */
export function Kid({ x, y, color = CHALK.white, arms = 'down' }: { x: number; y: number; color?: string; arms?: 'down' | 'up' | 'out' | 'hold' }) {
  const hands = { down: 'l-15 18 M0 -38 l15 18', up: 'l-16 -18 M0 -38 l16 -18', out: 'l-20 4 M0 -38 l22 -4', hold: 'l14 8 M0 -38 l18 2' }[arms];
  return (
    <g transform={`translate(${x} ${y})`}>
      <Line d="M0 -46 L0 -20 L-11 0 M0 -20 L11 0" color={color} />
      <Line d={`M0 -38 ${hands}`} color={color} />
      <Ring x={0} y={-60} r={13} color={color} />
      <Fade><circle cx={-5} cy={-62} r={2} fill={color} /><circle cx={5} cy={-62} r={2} fill={color} /><path d="M-5 -55 q5 5 10 0" fill="none" stroke={CHALK.pink} strokeWidth={2} strokeLinecap="round" /></Fade>
    </g>
  );
}

export function Bubble({ x, y, w, text, color = CHALK.white }: { x: number; y: number; w: number; text: string; color?: string }) {
  return (
    <g>
      <Line d={`M${x - w / 2 + 12} ${y - 18} h${w - 24} q12 0 12 12 v12 q0 12 -12 12 h${-(w / 2 - 18)} l-12 12 l0 -12 h${-(w / 2 - 18)} q-12 0 -12 -12 v-12 q0 -12 12 -12 Z`} color={color} />
      <g data-anim="write"><text x={x} y={y + 1} fontSize={15} fill={color} textAnchor="middle" dominantBaseline="middle">{text}</text></g>
    </g>
  );
}

/** A word on a tile, for building words and sentences. */
export function Tile({ x, y, w, text, color = CHALK.yellow, size = 22 }: { x: number; y: number; w: number; text: string; color?: string; size?: number }) {
  return (
    <g>
      <rect x={x - w / 2} y={y - 20} width={w} height={40} rx={9} fill="var(--board-deep)" stroke={color} strokeWidth={2.5} />
      <text x={x} y={y + 1} fontSize={size} fill={CHALK.white} textAnchor="middle" dominantBaseline="middle">{text}</text>
    </g>
  );
}

/** Shapes with no picture character of their own. */
export function Art({ x, y, art, size = 34 }: { x: number; y: number; art: string; size?: number }) {
  if (art === 'tadpole') return <g><ellipse cx={x - 6} cy={y} rx={12} ry={9} fill={CHALK.green} /><path d={`M${x + 5} ${y} q10 -12 16 0 t14 0`} fill="none" stroke={CHALK.green} strokeWidth={4} strokeLinecap="round" /><circle cx={x - 10} cy={y - 3} r={2} fill="var(--board-deep)" /></g>;
  if (art === 'pupa') return <g><path d={`M${x} ${y - 22} C${x + 18} ${y - 8} ${x + 14} ${y + 20} ${x} ${y + 24} C${x - 14} ${y + 20} ${x - 18} ${y - 8} ${x} ${y - 22} Z`} fill={CHALK.green} opacity={0.85} /><path d={`M${x - 10} ${y - 4} h20 M${x - 11} ${y + 6} h22 M${x} ${y - 22} v-8`} fill="none" stroke="var(--board-deep)" strokeWidth={2} /></g>;
  return <Pic x={x} y={y} size={size} art={art} />;
}
