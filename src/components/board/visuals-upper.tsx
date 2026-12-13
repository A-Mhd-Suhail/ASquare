/**
 * Class 6 and above: graphs, geometry figures, line by line working and tables.
 * Every position is worked out here from the numbers in the visual.
 */
import { angleAt, distance, type Plot, type WorkingLine } from '@/lib/scene/schema';
import { checkChemical } from '@/lib/scene/math';
import { CHALK, CYCLE } from './chalk';
import { chalkText, looksMathy, renderMath } from './latex';
import { Label, Svg, type VisualProps } from './visuals-basic';

const tidy = (value: number) => String(+value.toFixed(4)).replace('-', '−');
type Spot = { x: number; y: number };

/** What the teacher is pointing at right now, without spaces or case. */
const pointedAt = (part: string | undefined) => part?.replace(/\s+/g, '').toLowerCase();

/* ------------------------------------------------------------------ Graph */

const POWERS = ['', '', '²', '³', '⁴', '⁵'];
/** "y = x² − 3x + 2" written from the very numbers that are plotted. */
export function plotName(plot: Plot): string {
  if (plot.type === 'vertical') return `x = ${tidy(plot.x)}`;
  const join = (terms: { value: number; body: string }[]) => terms
    .filter((t) => t.value !== 0)
    .map((t, i) => {
      const size = Math.abs(t.value);
      const sign = t.value < 0 ? (i ? ' − ' : '−') : (i ? ' + ' : '');
      return `${sign}${size === 1 && t.body ? '' : tidy(size)}${t.body}`;
    }).join('') || '0';
  if (plot.type === 'poly') {
    const degree = plot.coefficients.length - 1;
    return `y = ${join(plot.coefficients.map((value, i) => ({ value, body: degree - i === 0 ? '' : `x${POWERS[degree - i]}` })))}`;
  }
  const inside = `${plot.b === 1 ? '' : plot.b === -1 ? '−' : tidy(plot.b)}x`;
  const body = plot.fn === 'sqrt' ? `√(${inside})` : plot.fn === 'abs' ? `|${inside}|` : plot.fn === 'reciprocal' ? (Math.abs(plot.a) === 1 && inside === 'x' ? '1/x' : `(1/${inside === 'x' ? 'x' : `(${inside})`})`) : plot.fn === 'exp' ? `e^(${inside})` : `${plot.fn}(${inside})`;
  return `y = ${join([{ value: plot.a, body }, { value: plot.c, body: '' }])}`;
}

export function plotValue(plot: Exclude<Plot, { type: 'vertical' }>, x: number): number {
  if (plot.type === 'poly') return plot.coefficients.reduce((sum, c) => sum * x + c, 0);
  const t = plot.b * x;
  const radians = plot.degrees ? (t * Math.PI) / 180 : t;
  const value = plot.fn === 'sin' ? Math.sin(radians) : plot.fn === 'cos' ? Math.cos(radians) : plot.fn === 'tan' ? Math.tan(radians)
    : plot.fn === 'sqrt' ? Math.sqrt(t) : plot.fn === 'abs' ? Math.abs(t) : plot.fn === 'log' ? Math.log10(t) : plot.fn === 'ln' ? Math.log(t)
      : plot.fn === 'exp' ? Math.exp(t) : 1 / t;
  return plot.a * value + plot.c;
}

/** Which unbroken branch of the curve x is on, so the two sides of an asymptote are never joined. */
function branch(plot: Plot, x: number): number {
  if (plot.type !== 'fn') return 0;
  if (plot.fn === 'reciprocal') return Math.sign(x);
  if (plot.fn !== 'tan') return 0;
  const radians = plot.degrees ? (plot.b * x * Math.PI) / 180 : plot.b * x;
  return Math.floor(radians / Math.PI + 0.5);
}

/** The curve as path data, cut off at the edges of the graph. */
export function curve(plot: Exclude<Plot, { type: 'vertical' }>, [x0, x1]: [number, number], [y0, y1]: [number, number], to: (x: number, y: number) => Spot): string {
  const xs = Array.from({ length: 241 }, (_, i) => x0 + ((x1 - x0) * i) / 240);
  // Where roots and logs begin must be sampled exactly.
  if (plot.type === 'fn' && x0 < 0 && x1 > 0) xs.push(0);
  xs.sort((a, b) => a - b);
  let path = '';
  let joined = false;
  let last: { x: number; y: number; branch: number } | null = null;
  for (const x of xs) {
    const y = plotValue(plot, x);
    if (!Number.isFinite(y)) { last = null; joined = false; continue; }
    const here = { x, y, branch: branch(plot, x) };
    if (last && last.branch === here.branch) {
      // The part of this short line that is inside the graph.
      let enter = 0;
      let leave = 1;
      const dy = here.y - last.y;
      if (dy === 0) { if (last.y < y0 || last.y > y1) leave = -1; }
      else {
        const [a, b] = [(y0 - last.y) / dy, (y1 - last.y) / dy].sort((p, q) => p - q);
        enter = Math.max(0, a);
        leave = Math.min(1, b);
      }
      if (enter <= leave) {
        const at = (t: number) => { const p = to(last!.x + (here.x - last!.x) * t, last!.y + dy * t); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`; };
        if (!joined || enter > 0) path += `M${at(enter)} `;
        path += `L${at(leave)} `;
        joined = leave === 1;
      } else joined = false;
    } else joined = false;
    last = here;
  }
  return path.trim();
}

/** Round steps of 1, 2 or 5 for the grid. */
export function ticks(low: number, high: number): number[] {
  const rough = (high - low) / 8;
  const scale = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].find((n) => n * scale >= rough)! * scale;
  const found: number[] = [];
  for (let i = Math.ceil(low / step - 1e-9); i * step <= high + step * 1e-9; i++) found.push(+(i * step).toFixed(10));
  return found;
}

/** The height of the graph when the teacher gave none: enough for what is plotted, and the x axis if it is near. */
export function heightFor(plots: Plot[], points: Spot[], [x0, x1]: [number, number]): [number, number] {
  const values = points.map((p) => p.y);
  for (const plot of plots) {
    if (plot.type === 'vertical') continue;
    const runsAway = plot.type === 'fn' && (plot.fn === 'tan' || plot.fn === 'reciprocal');
    for (let i = 0; i <= 120; i++) {
      const y = plotValue(plot, x0 + ((x1 - x0) * i) / 120);
      if (Number.isFinite(y) && !(runsAway && Math.abs(y - (plot.type === 'fn' ? plot.c : 0)) > 10)) values.push(y);
    }
  }
  if (!values.length) return [-5, 5];
  let low = Math.min(...values);
  let high = Math.max(...values);
  if (high - low < 1e-9) { low -= 1; high += 1; }
  const span = high - low;
  if (low > 0 && low < span * 0.6) low = 0;
  if (high < 0 && -high < span * 0.6) high = 0;
  return [low - span * 0.08, high + span * 0.08];
}

export function Graph({ v, element }: VisualProps<'graph'>) {
  const x = v.x;
  const y = v.y ?? heightFor(v.plots, v.points, x);
  const [w, h, left, top, right, bottom] = [380, 290, 40, 16, 16, 26];
  const to = (px: number, py: number): Spot => ({ x: left + ((px - x[0]) / (x[1] - x[0])) * (w - left - right), y: top + ((y[1] - py) / (y[1] - y[0])) * (h - top - bottom) });
  const zero = to(Math.min(x[1], Math.max(x[0], 0)), Math.min(y[1], Math.max(y[0], 0)));
  const [across, up] = [ticks(...x), ticks(...y)];
  const lit = pointedAt(element.highlight?.part);
  const names = v.plots.map(plotName);
  const label = `Graph of ${names.join(', ') || 'points'}${v.points.length ? `. Points ${v.points.map((p) => `(${p.x}, ${p.y})`).join(', ')}` : ''}`;
  return (
    <div className="flex max-w-full flex-col items-center gap-1">
      {v.title && <div data-anim="write" className="text-lg">{chalkText(v.title)}</div>}
      <Svg w={w} h={h + v.plots.length * 20} label={label} max={460}>
        <g data-anim="fade">
          {across.map((t) => <line key={`x${t}`} x1={to(t, 0).x} x2={to(t, 0).x} y1={top} y2={h - bottom} stroke={CHALK.white} opacity={0.14} />)}
          {up.map((t) => <line key={`y${t}`} x1={left} x2={w - right} y1={to(0, t).y} y2={to(0, t).y} stroke={CHALK.white} opacity={0.14} />)}
        </g>
        <path data-anim="draw" d={`M${left} ${zero.y} L${w - right} ${zero.y}`} stroke={CHALK.white} strokeWidth={2} fill="none" />
        <path data-anim="draw" d={`M${zero.x} ${h - bottom} L${zero.x} ${top}`} stroke={CHALK.white} strokeWidth={2} fill="none" />
        <g data-anim="fade">
          {across.filter((t) => t !== 0).map((t) => <Label key={`x${t}`} x={to(t, 0).x} y={Math.min(h - 10, zero.y + 13)} size={11}>{tidy(t)}</Label>)}
          {up.filter((t) => t !== 0).map((t) => <Label key={`y${t}`} x={Math.max(34, zero.x - 6)} y={to(0, t).y} size={11} anchor="end">{tidy(t)}</Label>)}
          {across.includes(0) && up.includes(0) && <Label x={zero.x - 8} y={zero.y + 12} size={11}>O</Label>}
          <Label x={w - right + 8} y={zero.y - 10} size={14} color={CHALK.blue}>{chalkText(v.xLabel ?? 'x')}</Label>
          <Label x={zero.x + 10} y={top - 4} size={14} color={CHALK.blue} anchor="start">{chalkText(v.yLabel ?? 'y')}</Label>
        </g>
        {v.plots.map((plot, i) => {
          const d = plot.type === 'vertical'
            ? (plot.x >= x[0] && plot.x <= x[1] ? `M${to(plot.x, y[0]).x} ${to(plot.x, y[0]).y} L${to(plot.x, y[1]).x} ${to(plot.x, y[1]).y}` : '')
            : curve(plot, x, y, to);
          const on = lit === String(i + 1);
          return (
            <g key={i} data-plot={i + 1} data-hl={on ? element.highlight!.step : undefined}>
              {d && <path data-anim="draw" d={d} fill="none" stroke={CYCLE[i % CYCLE.length]} strokeWidth={on ? 6 : 3} strokeLinecap="round" strokeLinejoin="round" />}
              <g data-anim="fade"><Label x={w / 2} y={h + i * 20 + 6} size={15} color={CYCLE[i % CYCLE.length]}>{names[i]}</Label></g>
            </g>
          );
        })}
        {v.points.map((p, i) => {
          if (p.x < x[0] || p.x > x[1] || p.y < y[0] || p.y > y[1]) return null;
          const at = to(p.x, p.y);
          const on = Boolean(lit) && lit === pointedAt(p.label);
          const flip = at.x > w - 90;
          return (
            <g key={i} data-anim="pop" data-hl={on ? element.highlight!.step : undefined}>
              <circle cx={at.x} cy={at.y} r={on ? 8 : 5} fill={CHALK.yellow} />
              <g className="board-point-label"><Label x={at.x + (flip ? -8 : 8)} y={at.y - 12} size={13} anchor={flip ? 'end' : 'start'} color={CHALK.yellow}>{chalkText(p.label ?? `(${tidy(p.x)}, ${tidy(p.y)})`)}</Label></g>
            </g>
          );
        })}
      </Svg>
    </div>
  );
}

/* ------------------------------------------------------------------ Geometry */

const unit = (from: Spot, to: Spot): Spot => {
  const length = distance(from, to) || 1;
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
};

export function GeometryFigure({ v, element }: VisualProps<'geometry'>) {
  const points = new Map(v.points.map((p) => [p.id, p]));
  const radius = (c: (typeof v.circles)[number]) => c.radius ?? distance(points.get(c.center)!, points.get(c.through!)!);
  const xs = [...v.points.map((p) => p.x), ...v.circles.flatMap((c) => [points.get(c.center)!.x - radius(c), points.get(c.center)!.x + radius(c)])];
  const ys = [...v.points.map((p) => p.y), ...v.circles.flatMap((c) => [points.get(c.center)!.y - radius(c), points.get(c.center)!.y + radius(c)])];
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const margin = 36;
  // One scale for both directions, or the angles and lengths would be drawn wrong.
  const fit = Math.min(300 / (maxX - minX || 1e-9), 240 / (maxY - minY || 1e-9));
  const scale = maxX === minX && maxY === minY ? 1 : fit;
  const w = Math.max(200, (maxX - minX) * scale + margin * 2);
  const h = Math.max(120, (maxY - minY) * scale + margin * 2);
  const offX = (w - (maxX - minX) * scale) / 2;
  const offY = (h - (maxY - minY) * scale) / 2;
  const at = (id: string): Spot => { const p = points.get(id)!; return { x: offX + (p.x - minX) * scale, y: offY + (maxY - p.y) * scale }; };
  const spots = v.points.map((p) => at(p.id));
  const middle = { x: spots.reduce((s, p) => s + p.x, 0) / spots.length, y: spots.reduce((s, p) => s + p.y, 0) / spots.length };
  const lit = pointedAt(element.highlight?.part);
  const isLit = (...names: string[]) => Boolean(lit) && names.some((n) => n.toLowerCase() === lit);
  const hl = (on: boolean) => (on ? element.highlight!.step : undefined);
  const label = `Figure: points ${v.points.map((p) => p.id).join(', ')}${v.segments.map((s) => `, line ${s.from}${s.to}`).join('')}${v.circles.map((c) => `, circle centre ${c.center}`).join('')}${v.angles.map((a) => `, angle ${a.from}${a.at}${a.to} ${Math.round(angleAt(points.get(a.at)!, points.get(a.from)!, points.get(a.to)!))} degrees`).join('')}`;
  return (
    <div className="flex max-w-full flex-col items-center gap-1">
      {v.title && <div data-anim="write" className="text-lg">{chalkText(v.title)}</div>}
      <Svg w={w} h={h} label={label} max={w * 1.15}>
        {v.circles.map((c, i) => {
          const o = at(c.center);
          const r = radius(c) * scale;
          return (
            <g key={i}>
              <path data-anim="draw" d={`M${o.x + r} ${o.y} A${r} ${r} 0 1 1 ${o.x - r} ${o.y} A${r} ${r} 0 1 1 ${o.x + r} ${o.y}`} fill="none" stroke={CHALK.blue} strokeWidth={3} />
              {c.label && <g data-anim="fade"><Label x={o.x + r * 0.72} y={o.y - r * 0.72 - 10} size={14} color={CHALK.blue} anchor="start">{chalkText(c.label)}</Label></g>}
            </g>
          );
        })}
        {v.segments.map((s, i) => {
          const [a, b] = [at(s.from), at(s.to)];
          const along = unit(a, b);
          const centre = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          let normal = { x: -along.y, y: along.x };
          // Lengths are written outside the figure.
          if (normal.x * (centre.x - middle.x) + normal.y * (centre.y - middle.y) < 0) normal = { x: -normal.x, y: -normal.y };
          const text = s.label ?? (s.length === undefined ? '' : `${s.length} ${v.unit ?? ''}`.trim());
          const on = isLit(s.from + s.to, s.to + s.from);
          return (
            <g key={i} data-segment={s.from + s.to} data-hl={hl(on)}>
              {/* A dashed line fades in: drawing it stroke by stroke would fill the gaps. */}
              <path data-anim={s.dashed ? 'fade' : 'draw'} d={`M${a.x} ${a.y} L${b.x} ${b.y}`} fill="none" stroke={on ? CHALK.yellow : CHALK.white} strokeWidth={on ? 5 : 3} strokeLinecap="round" strokeDasharray={s.dashed ? '7 6' : undefined} />
              {text && <g data-anim="fade"><Label x={centre.x + normal.x * 14} y={centre.y + normal.y * 14} size={14} color={CHALK.orange} anchor={normal.x > 0.5 ? 'start' : normal.x < -0.5 ? 'end' : 'middle'}>{chalkText(text)}</Label></g>}
            </g>
          );
        })}
        {v.angles.map((g, i) => {
          const [corner, from, towards] = [at(g.at), at(g.from), at(g.to)];
          const [a, b] = [unit(corner, from), unit(corner, towards)];
          const real = angleAt(points.get(g.at)!, points.get(g.from)!, points.get(g.to)!);
          const right = g.right ?? Math.abs(real - 90) < 0.01;
          const r = Math.min(24, distance(corner, from) * 0.4, distance(corner, towards) * 0.4);
          const point = (d: Spot, size: number) => `${corner.x + d.x * size} ${corner.y + d.y * size}`;
          const mark = right
            ? `M${point(a, r * 0.6)} L${corner.x + (a.x + b.x) * r * 0.6} ${corner.y + (a.y + b.y) * r * 0.6} L${point(b, r * 0.6)}`
            : `M${point(a, r)} A${r} ${r} 0 0 ${a.x * b.y - a.y * b.x > 0 ? 1 : 0} ${point(b, r)}`;
          const sum = { x: a.x + b.x, y: a.y + b.y };
          const size = Math.hypot(sum.x, sum.y);
          const out = size > 0.05 ? { x: sum.x / size, y: sum.y / size } : { x: -a.y, y: a.x };
          const text = g.label ?? (g.degrees === undefined ? '' : `${g.degrees}°`);
          const on = isLit(g.from + g.at + g.to, g.to + g.at + g.from);
          return (
            <g key={i} data-angle={g.from + g.at + g.to} data-hl={hl(on)}>
              <path data-anim="draw" d={mark} fill="none" stroke={on ? CHALK.yellow : CHALK.pink} strokeWidth={on ? 4 : 2.5} />
              {text && <g data-anim="fade"><Label x={corner.x + out.x * (r + 16)} y={corner.y + out.y * (r + 16)} size={14} color={CHALK.pink}>{chalkText(text)}</Label></g>}
            </g>
          );
        })}
        {v.points.map((p) => {
          const spot = at(p.id);
          const away = distance(spot, middle) > 1 ? unit(middle, spot) : { x: 0.7, y: 0.7 };
          const on = isLit(p.id);
          return (
            <g key={p.id} data-anim="pop" data-hl={hl(on)}>
              <circle cx={spot.x} cy={spot.y} r={on ? 7 : 4} fill={CHALK.yellow} />
              <Label x={spot.x + away.x * 15} y={spot.y + away.y * 15} size={16} color={CHALK.yellow}>{chalkText(p.label ?? p.id)}</Label>
            </g>
          );
        })}
      </Svg>
    </div>
  );
}

/* ------------------------------------------------------------------ Working and tables */

/** Maths is set with KaTeX, which escapes its input and allows no links or HTML. */
function Maths({ text }: { text: string }) {
  return <span dangerouslySetInnerHTML={{ __html: renderMath(text) }} />;
}

export function Working({ v, element }: VisualProps<'working'>) {
  // The first lines, then those written under them later, each with the step that wrote it.
  const batches = [{ lines: v.lines, step: element.bornAt }, ...(element.writes ?? [])];
  const rows: { line: WorkingLine; step: number; at: number }[] = batches.flatMap((batch) =>
    batch.lines.map((line, i) => ({ line, step: batch.step, at: (i / batch.lines.length) * 0.9 })));
  const lit = pointedAt(element.highlight?.part)?.replace(/^line/, '');
  return (
    <div className="board-working">
      {v.title && <div data-anim="write" className="board-working-title">{chalkText(v.title)}</div>}
      <ol>
        {rows.map(({ line, step, at }, i) => {
          const on = lit === String(i + 1);
          return (
            // Each line waits its turn, spread over the sentence being spoken.
            <li key={i} data-born={step} data-at={at} data-hl={on ? element.highlight!.step : undefined} className={on ? 'board-row-lit' : undefined}>
              <span data-anim="fade" className="board-working-n" aria-hidden="true">{i + 1}</span>
              <div data-anim="write" className="board-working-math" style={line.isWrongExample ? { color: CHALK.pink } : undefined}><Maths text={line.math} /></div>
              {line.isWrongExample && <span data-anim="fade" className="board-working-why" style={{ color: CHALK.pink }}>{checkChemical(line.math) === 'unbalanced' ? 'not balanced' : 'not correct'}</span>}
              {line.why && <div data-anim="fade" className="board-working-why">{chalkText(line.why)}</div>}
              {on && (
                <span key={element.highlight!.step} data-born={element.highlight!.step} data-ghost className="board-underline-host" aria-hidden="true">
                  <span data-anim="write" className="board-underline" />
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const Cell = ({ text }: { text: string }) => (looksMathy(text) ? <Maths text={text} /> : <>{chalkText(text)}</>);

export function Table({ v, element }: VisualProps<'table'>) {
  const lit = pointedAt(element.highlight?.part)?.replace(/^row/, '');
  return (
    <div className="board-table-wrap">
      <table className="board-table">
        {v.title && <caption data-anim="write">{chalkText(v.title)}</caption>}
        <thead>
          <tr data-anim="fade">{v.headers.map((head, i) => <th key={i} scope="col"><Cell text={head} /></th>)}</tr>
        </thead>
        <tbody>
          {v.rows.map((row, r) => {
            const on = lit === String(r + 1) || Boolean(lit) && lit === pointedAt(row[0]);
            return (
              <tr key={r} data-anim="fade" data-hl={on ? element.highlight!.step : undefined} className={on ? 'board-row-lit' : undefined}>
                {row.map((cell, c) => <td key={c}><Cell text={cell} /></td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
