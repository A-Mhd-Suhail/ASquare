'use client';

import type { PagePoint, PageBox } from '@/lib/handwriting/schema';

export type Shape = 'circle' | 'rectangle' | 'underline' | 'arrow' | 'label';
export type Tone = 'wrong' | 'focus' | 'ok' | 'unclear';
export interface Mark { id: string; box: PageBox; tone: Tone; shapes: Shape[]; label?: string; /** What should have been written, shown under the line. */ fix?: string; /** Whether the teacher is pointing at this one. */ target?: boolean }

const COLOR: Record<Tone, string> = { wrong: '#ff5a4d', focus: '#ffd23f', ok: '#53d38a', unclear: '#ffb000' };

/**
 * Marks drawn over a picture of the paper, never into it. Every mark is given in page
 * coordinates and mapped to the screen by "map", so it stays on the same words however the
 * paper is placed. Used over live video (map = through the tracked homography) and over a
 * still picture (map = straight scaling).
 */
export function MarkLayer({ marks, map, width, height, dim = false, testId = 'mark-layer', outline = null }: { outline?: { points: PagePoint[]; tone: 'ok' | 'moving' | 'lost' } | null; marks: Mark[]; map(p: PagePoint): PagePoint; width: number; height: number; dim?: boolean; testId?: string }) {
  if (!width || !height) return null;
  const pt = (p: PagePoint) => { const q = map(p); return `${q.x.toFixed(1)},${q.y.toFixed(1)}`; };
  return (
    <svg className="paper-overlay" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" data-testid={testId} style={{ opacity: dim ? 0.45 : 1 }}>
      <defs>
        {(Object.keys(COLOR) as Tone[]).map((t) => (
          <marker key={t} id={`arrowhead-${t}`} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill={COLOR[t]} /></marker>
        ))}
      </defs>
      {outline && <PaperOutline points={outline.points} tone={outline.tone} />}
      {marks.map((m) => {
        const { x, y, w, h } = m.box;
        const pad = 0.008;
        const x0 = x - pad, y0 = y - pad, x1 = x + w + pad, y1 = y + h + pad;
        const color = COLOR[m.tone];
        const corners = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }].map(map);
        const left = Math.min(...corners.map((c) => c.x)), right = Math.max(...corners.map((c) => c.x));
        const top = Math.min(...corners.map((c) => c.y)), bottom = Math.max(...corners.map((c) => c.y));
        const cx = x + w / 2, cy = y + h / 2;
        const ring = Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return pt({ x: cx + Math.cos(a) * (w / 2 + 0.03) * 1.05, y: cy + Math.sin(a) * (h / 2 + 0.03) * 1.25 }); }).join(' ');
        const labelAt = map({ x: x0, y: y0 - 0.02 });
        return (
          <g key={m.id} data-testid="mark-shape" data-tone={m.tone} data-mark={m.id}>
            {/* The teacher points at this box: invisible, but it has a place on screen. */}
            <rect data-mark-target={m.target ? 'true' : undefined} data-testid={m.target ? 'mark-target' : undefined} x={left} y={top} width={Math.max(1, right - left)} height={Math.max(1, bottom - top)} fill="none" stroke="none" />
            {m.shapes.includes('rectangle') && <polygon points={corners.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')} fill={m.tone === 'wrong' ? 'rgba(255,90,77,0.16)' : 'none'} stroke={color} strokeWidth="3" strokeLinejoin="round" />}
            {m.shapes.includes('circle') && <polygon points={ring} fill="none" stroke={color} strokeWidth="3.5" strokeLinejoin="round" />}
            {m.shapes.includes('underline') && <polyline points={`${pt({ x: x0, y: y1 + 0.012 })} ${pt({ x: x1, y: y1 + 0.012 })}`} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" />}
            {m.shapes.includes('arrow') && <polyline points={`${pt({ x: x1 + 0.12, y: cy - 0.06 })} ${pt({ x: x1 + 0.015, y: cy })}`} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" markerEnd={`url(#arrowhead-${m.tone})`} />}
            {m.shapes.includes('label') && m.label && (
              <g transform={`translate(${Math.max(4, labelAt.x).toFixed(1)} ${Math.max(18, Math.min(labelAt.y, top - h * 0.3 - 8)).toFixed(1)})`}>
                <rect x="-4" y="-16" width={Math.min(width - 8, 11 + m.label.length * 8.6)} height="22" rx="6" fill="rgba(10,18,15,0.88)" stroke={color} strokeWidth="1.5" />
                <text x="3" y="0" fontSize="14" fontWeight="700" fill={color}>{m.label}</text>
              </g>
            )}
            {m.fix && (
              <g transform={`translate(${Math.max(4, left).toFixed(1)} ${Math.min(height - 8, bottom + 30).toFixed(1)})`} data-testid="mark-fix">
                <rect x="-4" y="-17" width={Math.min(width - 8, 14 + m.fix.length * 9.6)} height="24" rx="6" fill="rgba(10,18,15,0.9)" stroke={COLOR.ok} strokeWidth="1.5" />
                <text x="3" y="0" fontSize="16" fontWeight="700" fill={COLOR.ok}>{m.fix}</text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** The tracked paper's outline, in screen points (frame coordinates already mapped). */
export function PaperOutline({ points, tone }: { points: PagePoint[]; tone: 'ok' | 'moving' | 'lost' }) {
  const color = tone === 'ok' ? '#53d38a' : tone === 'moving' ? '#ffd23f' : '#ff5a4d';
  return <polygon points={points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')} fill="none" stroke={color} strokeWidth="3" strokeDasharray={tone === 'lost' ? '10 8' : undefined} strokeLinejoin="round" opacity={tone === 'lost' ? 0.7 : 0.9} data-testid="paper-outline" data-tone={tone} />;
}
