import type { CSSProperties, ReactNode } from 'react';
import type { CharacterId } from '@/lib/characters/registry';

/**
 * The five original NEBULA teachers, drawn as rigs on a 200 x 300 canvas with the feet on y = 288.
 * Every figure uses the same named parts, so one set of animations (globals.css, "Cartoon teachers")
 * moves all of them:
 *   .ch-arm-l / .ch-arm-r  arms that rotate about their shoulder (the right arm points)
 *   .ch-head               the head, which turns about its neck
 *   .ch-eyes / .ch-pupils  blinking and looking
 *   .ch-brows              raised when listening, knitted when thinking
 *   .ch-mouth              one shape per mouth position, shown by state (m-rest, m-a, m-o, m-e, m-grin, m-flat)
 * Nothing here is taken from an existing character: shapes, outfits and props were made for NEBULA.
 */

type Point = [number, number];
const origin = ([x, y]: Point): CSSProperties => ({ transformOrigin: `${x}px ${y}px` });

/** Mouth positions shared by every character. Shown and hidden by CSS. */
function Mouth({ at: [x, y], s = 1, ink, inside = '#7a2330', tongue = '#f08a8a', lit = false }: { at: Point; s?: number; ink: string; inside?: string; tongue?: string; lit?: boolean }) {
  const w = 3 * Math.max(0.8, s);
  // A screen mouth (Pip) is drawn in light, so its open shapes are outlines.
  const fill = lit ? 'none' : inside;
  const stroke = lit ? ink : 'none';
  return (
    <g className="ch-mouth">
      <path className="m-rest" d={`M${x - 9 * s} ${y} Q${x} ${y + 7 * s} ${x + 9 * s} ${y}`} fill="none" stroke={ink} strokeWidth={w} strokeLinecap="round" />
      <g className="m-a">
        <path d={`M${x - 8 * s} ${y - 1} Q${x} ${y + 13 * s} ${x + 8 * s} ${y - 1} Z`} fill={fill} stroke={lit ? ink : inside} strokeWidth={lit ? w : 1} strokeLinejoin="round" />
        {!lit && <path d={`M${x - 4 * s} ${y + 6 * s} Q${x} ${y + 3 * s} ${x + 4 * s} ${y + 6 * s} Q${x} ${y + 9 * s} ${x - 4 * s} ${y + 6 * s}`} fill={tongue} />}
      </g>
      <ellipse className="m-o" cx={x} cy={y + 3 * s} rx={4.5 * s} ry={6 * s} fill={fill} stroke={stroke} strokeWidth={w} />
      <rect className="m-e" x={x - 9 * s} y={y - 1} width={18 * s} height={6 * s} rx={3 * s} fill={fill} stroke={stroke} strokeWidth={w} />
      <g className="m-grin">
        <path d={`M${x - 11 * s} ${y - 2} Q${x} ${y + 16 * s} ${x + 11 * s} ${y - 2} Z`} fill={fill} stroke={lit ? ink : inside} strokeWidth={lit ? w : 1} strokeLinejoin="round" />
        {!lit && <path d={`M${x - 9 * s} ${y - 1} L${x + 9 * s} ${y - 1} L${x + 7 * s} ${y + 3 * s} L${x - 7 * s} ${y + 3 * s} Z`} fill="#fff" />}
      </g>
      <path className="m-flat" d={`M${x - 5 * s} ${y + 2} Q${x + 1} ${y + 1} ${x + 6 * s} ${y + 3}`} fill="none" stroke={ink} strokeWidth={w} strokeLinecap="round" />
    </g>
  );
}

/** Two eyes with pupils that can look about and lids that blink. */
function Eyes({ at, r = [7, 9], ink, white, shine = '#fff' }: { at: [Point, Point]; r?: [number, number]; ink: string; white?: string; shine?: string }) {
  return (
    <g className="ch-eyes">
      {white && at.map(([x, y], i) => <ellipse key={`w${i}`} cx={x} cy={y} rx={r[0] + 4} ry={r[1] + 4} fill={white} />)}
      <g className="ch-pupils">
        {at.map(([x, y], i) => (
          <g key={i}>
            <ellipse cx={x} cy={y} rx={r[0]} ry={r[1]} fill={ink} />
            <circle cx={x + r[0] * 0.35} cy={y - r[1] * 0.4} r={r[0] * 0.38} fill={shine} />
          </g>
        ))}
      </g>
    </g>
  );
}

const Brows = ({ children }: { children: ReactNode }) => <g className="ch-brows">{children}</g>;

/* ------------------------------------------------------------------ PIP */
function Pip() {
  const line = '#1f3b66';
  const blue = '#1f6fd1';
  const metal = '#d5e3f3';
  const led = '#7fe3ff';
  const arm = (side: 'l' | 'r', [sx, sy]: Point) => (
    <g className={`ch-arm-${side}`} style={origin([sx, sy])}>
      <rect x={sx - 6} y={sy - 4} width="12" height="50" rx="6" fill={metal} stroke={line} strokeWidth="2.5" />
      <circle cx={sx} cy={sy + 20} r="3" fill={line} opacity="0.35" />
      {side === 'r' && (
        <g className="ch-prop">
          <rect x={sx - 2} y={sy + 50} width="4" height="46" rx="2" fill="#8aa4c4" />
          <circle cx={sx} cy={sy + 98} r="4.5" fill="#ffc93c" stroke={line} strokeWidth="1.5" />
        </g>
      )}
      <circle cx={sx} cy={sy + 54} r="11" fill={blue} stroke={line} strokeWidth="2.5" />
      <path d={`M${sx - 5} ${sy + 54} h10`} stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
    </g>
  );
  return (
    <>
      {arm('l', [54, 176])}
      <g className="ch-legs">
        <rect x="80" y="232" width="13" height="42" rx="6" fill={metal} stroke={line} strokeWidth="2.5" />
        <rect x="107" y="232" width="13" height="42" rx="6" fill={metal} stroke={line} strokeWidth="2.5" />
        <rect x="68" y="268" width="30" height="18" rx="9" fill={blue} stroke={line} strokeWidth="2.5" />
        <rect x="102" y="268" width="30" height="18" rx="9" fill={blue} stroke={line} strokeWidth="2.5" />
      </g>
      <g className="ch-body">
        <path d="M100 146 C142 146 150 176 148 200 C146 228 128 244 100 244 C72 244 54 228 52 200 C50 176 58 146 100 146 Z" fill="#fff" stroke={line} strokeWidth="3" />
        <rect x="78" y="176" width="44" height="40" rx="10" fill="#e4f0fd" stroke={line} strokeWidth="2.5" />
        <circle cx="93" cy="196" r="10" fill="#fff" stroke={line} strokeWidth="2" />
        <path className="ch-dial" d="M93 196 L99 190" stroke="#d4402b" strokeWidth="2.5" strokeLinecap="round" style={origin([93, 196])} />
        <circle cx="113" cy="189" r="3.5" fill="#ffc93c" />
        <circle cx="113" cy="201" r="3.5" fill="#57c27a" />
        <path d="M64 226 q36 14 72 0" fill="none" stroke={line} strokeWidth="2" opacity="0.2" />
      </g>
      <g className="ch-head" style={origin([100, 144])}>
        <rect x="92" y="130" width="16" height="18" rx="4" fill={metal} stroke={line} strokeWidth="2.5" />
        <line x1="100" y1="52" x2="100" y2="30" stroke={line} strokeWidth="3" />
        <circle className="ch-bulb" cx="100" cy="25" r="7" fill="#ffc93c" stroke={line} strokeWidth="2.5" />
        <circle cx="44" cy="94" r="11" fill={blue} stroke={line} strokeWidth="2.5" />
        <circle cx="156" cy="94" r="11" fill={blue} stroke={line} strokeWidth="2.5" />
        <rect x="46" y="50" width="108" height="88" rx="32" fill="#fff" stroke={line} strokeWidth="3" />
        <rect x="60" y="64" width="80" height="60" rx="22" fill="#13294b" />
        <rect x="66" y="68" width="30" height="6" rx="3" fill="#fff" opacity="0.12" />
        <Brows>
          <path d="M76 77 q8 -5 16 0" fill="none" stroke={led} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M108 77 q8 -5 16 0" fill="none" stroke={led} strokeWidth="2.5" strokeLinecap="round" />
        </Brows>
        <Eyes at={[[84, 92], [116, 92]]} r={[6.5, 8.5]} ink={led} shine="#fff" />
        <rect x="68" y="102" width="9" height="5" rx="2.5" fill="#ff8fb1" opacity="0.55" />
        <rect x="123" y="102" width="9" height="5" rx="2.5" fill="#ff8fb1" opacity="0.55" />
        <Mouth at={[100, 108]} s={0.85} ink={led} lit />
      </g>
      {arm('r', [146, 176])}
    </>
  );
}

/* ------------------------------------------------------------------ MOMO */
function Momo() {
  const line = '#3a1d16';
  const skin = '#f2b58b';
  const coral = '#e5533d';
  const shirt = '#ffc533';
  const arm = (side: 'l' | 'r', [sx, sy]: Point) => (
    <g className={`ch-arm-${side}`} style={origin([sx, sy])}>
      <path d={`M${sx - 9} ${sy - 4} h18 l-2 22 h-14 z`} fill={shirt} stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
      <rect x={sx - 5.5} y={sy + 16} width="11" height="30" rx="5.5" fill={skin} stroke={line} strokeWidth="2.5" />
      {side === 'r' && (
        <g className="ch-prop">
          <path d={`M${sx - 4} ${sy + 50} h8 v40 l-4 10 l-4 -10 z`} fill="#ffd23f" stroke={line} strokeWidth="2" strokeLinejoin="round" />
          <path d={`M${sx - 4} ${sy + 90} l4 10 l4 -10 z`} fill="#f5d6b0" stroke={line} strokeWidth="1.5" />
          <rect x={sx - 4} y={sy + 46} width="8" height="6" fill="#f08aa8" stroke={line} strokeWidth="1.5" />
        </g>
      )}
      <circle cx={sx} cy={sy + 51} r="9.5" fill={skin} stroke={line} strokeWidth="2.5" />
      <path d={`M${sx - 6} ${sy + 47} q-4 -4 -2 -8`} fill="none" stroke={line} strokeWidth="2" strokeLinecap="round" />
    </g>
  );
  return (
    <>
      {arm('l', [66, 168])}
      <g className="ch-legs">
        <rect x="80" y="226" width="16" height="44" rx="6" fill={coral} stroke={line} strokeWidth="2.5" />
        <rect x="104" y="226" width="16" height="44" rx="6" fill={coral} stroke={line} strokeWidth="2.5" />
        <path d="M70 286 q0 -18 18 -18 q12 0 12 10 v8 z" fill="#fff" stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M130 286 q0 -18 -18 -18 q-12 0 -12 10 v8 z" fill="#fff" stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M76 280 h22 M124 280 h-22" stroke={coral} strokeWidth="3" />
      </g>
      <g className="ch-body">
        <path d="M66 166 Q100 154 134 166 L130 236 H70 Z" fill={shirt} stroke={line} strokeWidth="3" strokeLinejoin="round" />
        <path d="M68 184 h64 M69 200 h62" stroke="#f39a2b" strokeWidth="5" />
        <path d="M78 190 h44 v46 h-44 z" fill={coral} stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M78 190 L72 166 M122 190 L128 166" stroke={coral} strokeWidth="7" strokeLinecap="round" />
        <circle cx="81" cy="193" r="3" fill="#ffd23f" stroke={line} strokeWidth="1.5" />
        <circle cx="119" cy="193" r="3" fill="#ffd23f" stroke={line} strokeWidth="1.5" />
        <rect x="88" y="204" width="24" height="18" rx="4" fill="#f27a63" stroke={line} strokeWidth="2" />
        {/* A gear sticker, Momo's own badge. */}
        <g transform="translate(100 213)">
          <circle r="5.5" fill="#fff4d6" stroke={line} strokeWidth="1.5" />
          <circle r="2" fill={line} />
        </g>
      </g>
      <g className="ch-head" style={origin([100, 160])}>
        <rect x="93" y="146" width="14" height="14" fill={skin} stroke={line} strokeWidth="2.5" />
        {/* Curly bun, with a pencil kept in it. */}
        <g fill="#4a2a1f" stroke={line} strokeWidth="2.5">
          <circle cx="100" cy="42" r="20" />
          <circle cx="84" cy="50" r="12" />
          <circle cx="118" cy="48" r="13" />
        </g>
        <path d="M108 20 L130 46" stroke="#ffd23f" strokeWidth="6" strokeLinecap="round" />
        <path d="M128 43 l6 8" stroke={line} strokeWidth="3" strokeLinecap="round" />
        <circle cx="49" cy="110" r="9" fill={skin} stroke={line} strokeWidth="2.5" />
        <circle cx="151" cy="110" r="9" fill={skin} stroke={line} strokeWidth="2.5" />
        <circle cx="100" cy="106" r="50" fill={skin} stroke={line} strokeWidth="3" />
        <path d="M52 98 C52 62 80 52 100 56 C124 52 150 64 148 98 C138 84 126 78 112 80 C104 70 88 72 80 80 C70 78 58 86 52 98 Z" fill="#4a2a1f" stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
        {/* Goggles pushed up, with a coral strap. */}
        <path d="M54 84 Q100 70 146 84" fill="none" stroke={coral} strokeWidth="6" />
        <g stroke={line} strokeWidth="2.5">
          <circle cx="82" cy="78" r="11" fill="#bfe9ff" />
          <circle cx="118" cy="78" r="11" fill="#bfe9ff" />
        </g>
        <path d="M78 74 l5 -3 M114 74 l5 -3" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
        <Brows>
          <path d="M73 95 q9 -6 18 -1" fill="none" stroke={line} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M109 94 q9 -5 18 1" fill="none" stroke={line} strokeWidth="3.5" strokeLinecap="round" />
        </Brows>
        <Eyes at={[[83, 108], [117, 108]]} r={[6.5, 8.5]} ink={line} />
        <circle cx="70" cy="124" r="7" fill="#f27a63" opacity="0.35" />
        <circle cx="130" cy="124" r="7" fill="#f27a63" opacity="0.35" />
        <g fill="#b86a45"><circle cx="66" cy="118" r="1.4" /><circle cx="72" cy="121" r="1.4" /><circle cx="128" cy="118" r="1.4" /><circle cx="134" cy="121" r="1.4" /></g>
        <path d="M99 112 q3 6 -1 8" fill="none" stroke="#c97c55" strokeWidth="2" strokeLinecap="round" />
        <Mouth at={[100, 130]} ink={line} />
      </g>
      {arm('r', [134, 168])}
    </>
  );
}

/* ------------------------------------------------------------------ ASTRA */
function Astra() {
  const line = '#0a1f42';
  const navy = '#12305f';
  const cyan = '#19b8d6';
  const skin = '#c98a5b';
  const arm = (side: 'l' | 'r', [sx, sy]: Point) => (
    <g className={`ch-arm-${side}`} style={origin([sx, sy])}>
      <rect x={sx - 7} y={sy - 4} width="14" height="48" rx="7" fill={navy} stroke={line} strokeWidth="2.5" />
      <rect x={sx - 8} y={sy + 38} width="16" height="8" rx="3" fill={cyan} stroke={line} strokeWidth="2" />
      {side === 'r' ? (
        <g>
          {/* A pointing hand: closed fist with the first finger out. */}
          <circle cx={sx} cy={sy + 52} r="8.5" fill={skin} stroke={line} strokeWidth="2.5" />
          <rect className="ch-finger" x={sx - 2.8} y={sy + 54} width="5.6" height="16" rx="2.8" fill={skin} stroke={line} strokeWidth="2" />
        </g>
      ) : (
        <circle cx={sx} cy={sy + 52} r="8.5" fill={skin} stroke={line} strokeWidth="2.5" />
      )}
    </g>
  );
  return (
    <>
      {/* The scarf's tail streams out behind. */}
      <path className="ch-scarf" d="M92 150 C70 150 54 140 34 150 C46 156 40 164 30 170 C56 172 74 162 94 160 Z" fill={cyan} stroke={line} strokeWidth="2.5" strokeLinejoin="round" style={origin([92, 152])} />
      {arm('l', [72, 160])}
      <g className="ch-legs">
        <path d="M84 212 h14 l-1 58 h-12 z" fill="#1d4680" stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M102 212 h14 l-1 58 h-12 z" fill="#1d4680" stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M74 287 q2 -20 22 -20 v20 z" fill={line} />
        <path d="M126 287 q-2 -20 -22 -20 v20 z" fill={line} />
        <path d="M76 283 h20 M124 283 h-20" stroke={cyan} strokeWidth="3" />
      </g>
      <g className="ch-body">
        <path d="M70 158 Q100 148 130 158 L120 218 H80 Z" fill={navy} stroke={line} strokeWidth="3" strokeLinejoin="round" />
        <path d="M100 156 V216" stroke={cyan} strokeWidth="2.5" />
        <rect x="78" y="208" width="44" height="9" rx="3" fill="#8fd3ff" stroke={line} strokeWidth="2" />
        {/* City-hero badge: a lightning bolt over a small skyline. */}
        <circle cx="114" cy="178" r="9" fill="#e9f6ff" stroke={line} strokeWidth="2" />
        <path d="M108 184 v-4 h3 v-3 h3 v3 h3 v4 z" fill={navy} />
        <path d="M116 169 l-5 8 h4 l-2 7 l7 -9 h-4 z" fill="#ffd23f" stroke={line} strokeWidth="1" strokeLinejoin="round" />
        <path d="M80 176 l8 -3 M80 186 l8 -3" stroke="#8fd3ff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      </g>
      <g className="ch-head" style={origin([100, 150])}>
        <rect x="93" y="134" width="14" height="16" fill={skin} stroke={line} strokeWidth="2.5" />
        <path d="M80 150 Q100 162 120 150 L118 142 Q100 152 82 142 Z" fill={cyan} stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
        <ellipse cx="66" cy="104" rx="6" ry="8" fill={skin} stroke={line} strokeWidth="2.5" />
        <ellipse cx="134" cy="104" rx="6" ry="8" fill={skin} stroke={line} strokeWidth="2.5" />
        <ellipse cx="100" cy="104" rx="34" ry="38" fill={skin} stroke={line} strokeWidth="3" />
        {/* A swept fringe with one bold peak, and a star clip. */}
        <path d="M64 100 C60 64 84 54 104 58 C116 48 140 46 150 40 C144 54 140 60 136 64 C140 76 138 90 136 100 C128 86 118 78 104 78 C96 86 80 92 64 100 Z" fill="#1b1430" stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M124 70 l2.5 5 l5.5 .8 l-4 3.9 l1 5.5 l-5 -2.6 l-5 2.6 l1 -5.5 l-4 -3.9 l5.5 -.8 z" fill="#ffd23f" stroke={line} strokeWidth="1.5" strokeLinejoin="round" />
        {/* A cyan hero mask across the eyes. */}
        <path d="M68 98 Q100 88 132 98 L132 116 Q120 122 112 114 Q100 109 88 114 Q80 122 68 116 Z" fill={cyan} stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
        <Brows>
          <path d="M78 94 l16 -3" stroke={line} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M106 91 l16 3" stroke={line} strokeWidth="3.5" strokeLinecap="round" />
        </Brows>
        <Eyes at={[[87, 106], [113, 106]]} r={[5, 6.5]} ink={line} />
        <path d="M99 110 q3 5 -1 7" fill="none" stroke="#8d5a35" strokeWidth="2" strokeLinecap="round" />
        <Mouth at={[100, 124]} s={0.85} ink={line} />
      </g>
      {arm('r', [128, 160])}
    </>
  );
}

/* ------------------------------------------------------------------ FERN */
function Fern() {
  const line = '#22351f';
  const sage = '#8aa882';
  const cream = '#f6f1e2';
  const forest = '#2f6b3f';
  const wing = (side: 'l' | 'r', [sx, sy]: Point) => {
    const d = side === 'l' ? -1 : 1;
    return (
      <g className={`ch-arm-${side}`} style={origin([sx, sy])}>
        {side === 'r' && (
          <g className="ch-prop">
            <rect x={sx - 2.5} y={sy + 50} width="5" height="24" rx="2" fill="#8a6a45" stroke={line} strokeWidth="1.5" />
            <circle cx={sx} cy={sy + 84} r="11" fill="#dff4ff" fillOpacity="0.6" stroke={line} strokeWidth="3" />
            <path d={`M${sx - 4} ${sy + 79} q3 -3 7 -2`} stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
          </g>
        )}
        <path d={`M${sx - 10} ${sy - 2} C${sx - 12} ${sy + 20} ${sx - 8} ${sy + 42} ${sx} ${sy + 56} C${sx + 8} ${sy + 42} ${sx + 12} ${sy + 20} ${sx + 10} ${sy - 2} Z`} fill="#6f8f69" stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
        <path d={`M${sx - 5} ${sy + 14} q5 4 10 0 M${sx - 5} ${sy + 26} q5 4 10 0`} fill="none" stroke={line} strokeWidth="1.5" opacity="0.45" />
        {/* Feather fingers. */}
        <path d={`M${sx - 6} ${sy + 50} l${-3 * d} 9 M${sx} ${sy + 54} v10 M${sx + 6} ${sy + 50} l${3 * d} 9`} stroke="#6f8f69" strokeWidth="5" strokeLinecap="round" />
      </g>
    );
  };
  return (
    <>
      {wing('l', [50, 170])}
      <g className="ch-legs" stroke="#b2741f" strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M86 248 v30 M86 278 l-9 8 M86 278 v9 M86 278 l9 8" />
        <path d="M114 248 v30 M114 278 l-9 8 M114 278 v9 M114 278 l9 8" />
      </g>
      <g className="ch-body">
        <ellipse cx="100" cy="196" rx="54" ry="60" fill={sage} stroke={line} strokeWidth="3" />
        <ellipse cx="100" cy="204" rx="32" ry="44" fill={cream} />
        <g fill="none" stroke="#c9bfa2" strokeWidth="2" strokeLinecap="round">
          <path d="M86 186 q4 4 8 0 q4 4 8 0 q4 4 8 0" /><path d="M82 204 q4 4 8 0 q4 4 8 0 q4 4 8 0 q4 4 8 0" /><path d="M86 222 q4 4 8 0 q4 4 8 0 q4 4 8 0" />
        </g>
        {/* An open explorer's vest with a leaf pin. */}
        <path d="M54 186 C58 160 70 150 82 148 C76 176 74 210 80 244 C66 238 56 216 54 186 Z" fill={forest} stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M146 186 C142 160 130 150 118 148 C124 176 126 210 120 244 C134 238 144 216 146 186 Z" fill={forest} stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
        <rect x="60" y="206" width="14" height="12" rx="2" fill="#3f8250" stroke={line} strokeWidth="1.5" />
        <rect x="126" y="206" width="14" height="12" rx="2" fill="#3f8250" stroke={line} strokeWidth="1.5" />
        <path d="M128 170 q8 -10 14 -4 q-4 10 -14 4 z" fill="#7cc99a" stroke={line} strokeWidth="1.5" />
      </g>
      <g className="ch-head" style={origin([100, 146])}>
        <path d="M50 70 L46 36 L72 54 Z M150 70 L154 36 L128 54 Z" fill={sage} stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
        <ellipse cx="100" cy="96" rx="58" ry="50" fill={sage} stroke={line} strokeWidth="3" />
        {/* A sprouting leaf on top. */}
        <path d="M100 48 q-2 -10 2 -16" stroke={forest} strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M102 34 q12 -10 20 -2 q-8 10 -20 2 z" fill="#7cc99a" stroke={line} strokeWidth="1.5" />
        <circle cx="78" cy="94" r="24" fill={cream} />
        <circle cx="122" cy="94" r="24" fill={cream} />
        <Brows>
          <path d="M60 70 q18 -10 34 2" fill="none" stroke="#4f6b49" strokeWidth="4" strokeLinecap="round" />
          <path d="M106 72 q16 -12 34 -2" fill="none" stroke="#4f6b49" strokeWidth="4" strokeLinecap="round" />
        </Brows>
        <Eyes at={[[79, 94], [121, 94]]} r={[9, 10]} ink="#2a2018" />
        <g fill="none" stroke={forest} strokeWidth="3">
          <circle cx="78" cy="94" r="21" />
          <circle cx="122" cy="94" r="21" />
          <path d="M99 92 q1 -4 2 0" />
        </g>
        <path d="M93 110 L107 110 L100 121 Z" fill="#e0a43a" stroke={line} strokeWidth="2" strokeLinejoin="round" />
        <Mouth at={[100, 128]} s={0.7} ink={line} />
      </g>
      {wing('r', [150, 170])}
    </>
  );
}

/* ------------------------------------------------------------------ COSMO */
function Cosmo() {
  const line = '#2a2270';
  const suit = '#ece7ff';
  const indigo = '#5146c9';
  const skin = '#e8b896';
  const arm = (side: 'l' | 'r', [sx, sy]: Point) => (
    <g className={`ch-arm-${side}`} style={origin([sx, sy])}>
      <g fill={suit} stroke={line} strokeWidth="2.5">
        <rect x={sx - 9} y={sy - 6} width="18" height="20" rx="9" />
        <rect x={sx - 8.5} y={sy + 10} width="17" height="18" rx="8.5" />
        <rect x={sx - 8} y={sy + 24} width="16" height="18" rx="8" />
      </g>
      {side === 'r' && (
        <g className="ch-prop">
          <rect x={sx - 2} y={sy + 50} width="4" height="34" rx="2" fill="#9a90e8" />
          <path d={`M${sx} ${sy + 80} l4 8 l9 1 l-7 6 l2 9 l-8 -5 l-8 5 l2 -9 l-7 -6 l9 -1 z`} fill="#ffd23f" stroke={line} strokeWidth="1.8" strokeLinejoin="round" />
        </g>
      )}
      <circle cx={sx} cy={sy + 48} r="11" fill={indigo} stroke={line} strokeWidth="2.5" />
      <path d={`M${sx - 6} ${sy + 42} h12`} stroke="#b9a6ff" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  );
  return (
    <>
      <rect x="58" y="160" width="84" height="64" rx="16" fill="#b9a6ff" stroke={line} strokeWidth="2.5" />
      {arm('l', [62, 168])}
      <g className="ch-legs" fill={suit} stroke={line} strokeWidth="2.5">
        <rect x="78" y="226" width="20" height="22" rx="10" />
        <rect x="102" y="226" width="20" height="22" rx="10" />
        <rect x="79" y="244" width="18" height="22" rx="9" />
        <rect x="103" y="244" width="18" height="22" rx="9" />
        <path d="M68 287 q0 -24 22 -24 q10 0 10 10 v14 z" fill={indigo} />
        <path d="M132 287 q0 -24 -22 -24 q-10 0 -10 10 v14 z" fill={indigo} />
      </g>
      <g className="ch-body">
        <rect x="64" y="150" width="72" height="86" rx="30" fill={suit} stroke={line} strokeWidth="3" />
        <rect x="84" y="176" width="32" height="28" rx="7" fill={indigo} stroke={line} strokeWidth="2" />
        <circle cx="93" cy="186" r="3.5" fill="#ffd23f" />
        <circle cx="107" cy="186" r="3.5" fill="#7fe3ff" />
        <rect x="90" y="195" width="20" height="4" rx="2" fill="#b9a6ff" />
        {/* Ringed-planet patch. */}
        <circle cx="76" cy="168" r="7" fill="#ffb38a" stroke={line} strokeWidth="1.5" />
        <ellipse cx="76" cy="168" rx="12" ry="3.5" fill="none" stroke={line} strokeWidth="1.5" transform="rotate(-20 76 168)" />
        <path d="M70 222 q30 10 60 0" fill="none" stroke={line} strokeWidth="2" opacity="0.25" />
      </g>
      <g className="ch-head" style={origin([100, 150])}>
        <line x1="128" y1="56" x2="140" y2="30" stroke={line} strokeWidth="3" />
        <circle className="ch-bulb" cx="141" cy="27" r="5.5" fill="#ffd23f" stroke={line} strokeWidth="2" />
        <circle cx="100" cy="100" r="54" fill="#e6f4ff" stroke={indigo} strokeWidth="4" />
        <circle cx="100" cy="106" r="36" fill={skin} stroke={line} strokeWidth="2.5" />
        <path d="M66 100 C64 74 84 64 100 66 C118 64 136 74 134 100 C128 90 120 84 110 86 C106 80 96 80 90 86 C80 84 70 90 66 100 Z" fill="#2b1f3d" stroke={line} strokeWidth="2" strokeLinejoin="round" />
        <Brows>
          <path d="M80 94 q7 -4 14 0" fill="none" stroke="#2b1f3d" strokeWidth="3" strokeLinecap="round" />
          <path d="M106 94 q7 -4 14 0" fill="none" stroke="#2b1f3d" strokeWidth="3" strokeLinecap="round" />
        </Brows>
        <Eyes at={[[88, 106], [112, 106]]} r={[5.5, 7]} ink="#241a3a" />
        <circle cx="78" cy="118" r="5" fill="#f08aa8" opacity="0.4" />
        <circle cx="122" cy="118" r="5" fill="#f08aa8" opacity="0.4" />
        <Mouth at={[100, 122]} s={0.8} ink="#5b2a2a" />
        {/* Helmet glass reflection and collar, in front of the face. */}
        <path d="M62 80 Q70 56 96 50" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.75" />
        <circle cx="140" cy="118" r="3" fill="#fff" opacity="0.7" />
        <rect x="68" y="146" width="64" height="12" rx="6" fill={indigo} stroke={line} strokeWidth="2.5" />
      </g>
      {arm('r', [138, 168])}
    </>
  );
}

export const FIGURES: Record<CharacterId, () => ReactNode> = { pip: Pip, momo: Momo, astra: Astra, fern: Fern, cosmo: Cosmo };

/** Where each character's pointing shoulder is, on the 200 x 300 canvas. */
export const SHOULDER: Record<CharacterId, Point> = { pip: [146, 176], momo: [134, 168], astra: [128, 160], fern: [150, 170], cosmo: [138, 168] };
