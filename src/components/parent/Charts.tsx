'use client';

/** The parent's graphs. Plain SVG; every chart has the same numbers as words or a table beside it. */
import { useState } from 'react';

export interface Point { label: string; value: number; tip: string; colour?: string }
/** Fixed order, checked for colour-blind readers against white. Every mark also has its name or number in words. */
export const COLOURS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const OTHER = '#8a8f8c';

function Card({ title, note, points, unit, empty, children }: { title: string; note?: string; points: Point[]; unit: string; empty: string; children: React.ReactNode }) {
  return (
    <figure className="chart-card" data-testid="chart">
      <figcaption><strong>{title}</strong>{note && <span>{note}</span>}</figcaption>
      {points.some((p) => p.value > 0) ? (
        <>
          {children}
          <details className="chart-table"><summary>See the numbers</summary>
            <table><thead><tr><th scope="col">{title}</th><th scope="col">{unit}</th></tr></thead>
              <tbody>{points.map((p, i) => <tr key={i}><th scope="row">{p.label}</th><td>{p.value}</td></tr>)}</tbody></table>
          </details>
        </>
      ) : <p className="chart-empty">{empty}</p>}
    </figure>
  );
}

/** What is under the finger or the pointer, said in words above the plot. */
function useTip() {
  const [tip, setTip] = useState('');
  const on = (text: string) => ({ onPointerEnter: () => setTip(text), onPointerDown: () => setTip(text), onPointerLeave: () => setTip('') });
  return { tip, on };
}

const W = 320; const H = 140; const BASE = 118;
/** Every label if there is room, else the first, the middle and the last. */
const named = (i: number, n: number) => n <= 7 || i === 0 || i === n - 1 || i === Math.floor((n - 1) / 2);

export function Bars({ title, note, points, unit, empty, colour = COLOURS[0] }: { title: string; note?: string; points: Point[]; unit: string; empty: string; colour?: string }) {
  const { tip, on } = useTip();
  const most = Math.max(...points.map((p) => p.value), 1);
  const step = W / points.length;
  return (
    <Card title={title} note={note} points={points} unit={unit} empty={empty}>
      <p className="chart-tip" aria-hidden="true">{tip || `Most: ${most} ${unit.toLowerCase()}`}</p>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}. ${points.filter((p) => p.value > 0).map((p) => p.tip).join('. ')}`}>
        <line x1="0" y1={BASE} x2={W} y2={BASE} className="chart-axis" />
        {points.map((p, i) => {
          const h = p.value ? Math.max(3, (p.value / most) * (BASE - 8)) : 0;
          const x = i * step + 1; const w = step - 2; const r = Math.min(4, h, w / 2);
          return (
            <g key={i} {...on(p.tip)}>
              <rect x={i * step} y="0" width={step} height={BASE} fill="transparent" />
              {h > 0 && <path className="chart-bar" style={{ animationDelay: `${i * 30}ms` }} fill={colour} d={`M${x} ${BASE}V${BASE - h + r}q0 ${-r} ${r} ${-r}H${x + w - r}q${r} 0 ${r} ${r}V${BASE}Z`} />}
              {named(i, points.length) && <text x={i * step + step / 2} y={H - 6} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'} dx={i === 0 ? -step / 2 + 1 : i === points.length - 1 ? step / 2 - 1 : 0}>{p.label}</text>}
            </g>
          );
        })}
      </svg>
    </Card>
  );
}

export function Line({ title, note, points, unit, empty, colour = COLOURS[0] }: { title: string; note?: string; points: Point[]; unit: string; empty: string; colour?: string }) {
  const { tip, on } = useTip();
  const x = (i: number) => (points.length === 1 ? W / 2 : 30 + (i * (W - 40)) / (points.length - 1));
  const y = (v: number) => BASE - (Math.min(100, v) / 100) * (BASE - 10);
  const last = points.at(-1);
  return (
    <Card title={title} note={note} points={points} unit={unit} empty={empty}>
      <p className="chart-tip" aria-hidden="true">{tip || (last ? `Latest: ${last.value}%` : '')}</p>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}. ${points.map((p) => p.tip).join('. ')}`}>
        {[0, 50, 100].map((v) => <g key={v}><line x1="28" y1={y(v)} x2={W} y2={y(v)} className="chart-axis" /><text x="22" y={y(v) + 3} textAnchor="end">{v}</text></g>)}
        <polyline className="chart-line" pathLength={1} fill="none" stroke={colour} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} />
        {points.map((p, i) => (
          <g key={i} {...on(p.tip)}>
            <circle cx={x(i)} cy={y(p.value)} r="12" fill="transparent" />
            <circle cx={x(i)} cy={y(p.value)} r="4.5" fill={colour} stroke="#fff" strokeWidth="2" />
          </g>
        ))}
        {points.map((p, i) => named(i, points.length) && <text key={i} x={x(i)} y={H - 6} textAnchor={i === points.length - 1 && i > 0 ? 'end' : 'middle'}>{p.label}</text>)}
      </svg>
    </Card>
  );
}

export function Pie({ title, note, points, unit, empty }: { title: string; note?: string; points: Point[]; unit: string; empty: string }) {
  const { tip, on } = useTip();
  const sorted = points.filter((p) => p.value > 0).sort((a, b) => b.value - a.value);
  // Never more colours than can be told apart: the rest are counted together.
  const rest = sorted.slice(7).reduce((n, p) => n + p.value, 0);
  const slices: Point[] = [...sorted.slice(0, 7).map((p, i) => ({ ...p, colour: p.colour ?? COLOURS[i] })), ...(rest ? [{ label: 'Other', value: rest, tip: `Other: ${rest}`, colour: OTHER }] : [])];
  const total = slices.reduce((n, p) => n + p.value, 0);
  const starts = slices.map((_, i) => slices.slice(0, i).reduce((n, p) => n + p.value, 0));
  return (
    <Card title={title} note={note} points={points.filter((p) => p.value > 0)} unit={unit} empty={empty}>
      <div className="chart-pie">
        <svg viewBox="0 0 42 42" role="img" aria-label={`${title}. ${slices.map((p) => p.tip).join('. ')}`}>
          {slices.map((p, i) => (
            <circle key={p.label} className="chart-slice" cx="21" cy="21" r="15.9155" fill="none" strokeWidth="8" stroke={p.colour} pathLength={100}
              strokeDasharray={`${Math.max(0.1, (p.value / total) * 100 - (slices.length > 1 ? 0.8 : 0))} 100`} strokeDashoffset={-(starts[i] / total) * 100} transform="rotate(-90 21 21)" {...on(p.tip)} />
          ))}
          <text x="21" y="23" textAnchor="middle" className="chart-total">{total}</text>
        </svg>
        <ul>{slices.map((p) => <li key={p.label}><i style={{ background: p.colour }} />{p.label} <strong>{p.value}</strong></li>)}</ul>
      </div>
      <p className="chart-tip" aria-hidden="true">{tip}</p>
    </Card>
  );
}

export interface RingProps { label: string; used: number; limit: number; unit: string; note?: string; colour?: string }

/** How much of one allowance is gone: a ring, the percentage used, and what is left in words. */
export function Ring({ label, used, limit, unit, note, colour = COLOURS[0] }: RingProps) {
  const share = limit > 0 ? Math.min(100, (used / limit) * 100) : 100;
  // A little use must not read as none.
  const percent = used > 0 && share < 1 ? 1 : Math.round(share);
  const stroke = share >= 90 ? '#c62828' : share >= 70 ? '#b26a00' : colour;
  const number = (n: number) => (Number.isInteger(n) ? n.toLocaleString('en-IN') : n.toFixed(n < 1 ? 4 : 1));
  const left = Math.max(0, limit - used);
  return (
    <figure className="chart-card ring-card" data-testid="ring">
      <svg viewBox="0 0 42 42" role="img" aria-label={`${label}: ${percent}% used, ${number(used)} of ${number(limit)} ${unit}`}>
        <circle cx="21" cy="21" r="15.9155" fill="none" strokeWidth="5" stroke={colour} opacity="0.16" />
        {share > 0 && <circle className="chart-slice" cx="21" cy="21" r="15.9155" fill="none" strokeWidth="5" strokeLinecap="round" stroke={stroke} pathLength={100} strokeDasharray={`${Math.max(0.5, share)} 100`} transform="rotate(-90 21 21)" />}
        <text x="21" y="22" textAnchor="middle" className="chart-total">{percent}%</text>
        <text x="21" y="28" textAnchor="middle" className="ring-small">used</text>
      </svg>
      <figcaption>
        <strong>{label}</strong>
        <span>{number(used)} of {number(limit)} {unit}</span>
        <span className="ring-left">{100 - percent}% left ({number(left)})</span>
        {note && <span>{note}</span>}
      </figcaption>
    </figure>
  );
}
