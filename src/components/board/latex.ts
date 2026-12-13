/**
 * Turns plain classroom maths and chemistry into KaTeX source, and into plain
 * chalk text for labels. The text is read piece by piece and the LaTeX is written
 * here, so no command the model typed can ever reach KaTeX.
 */
import katex from 'katex';
import { atomsOf, checkChemical } from '@/lib/scene/math';

const GREEK_NAMES = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'theta', 'lambda', 'mu', 'pi', 'rho', 'sigma', 'tau', 'phi', 'psi', 'omega', 'Delta', 'Sigma', 'Omega', 'Theta', 'Phi', 'Lambda'];
const GREEK: Record<string, string> = {
  α: 'alpha', β: 'beta', γ: 'gamma', δ: 'delta', ε: 'epsilon', ζ: 'zeta', η: 'eta', θ: 'theta', κ: 'kappa', λ: 'lambda', μ: 'mu', ν: 'nu', ξ: 'xi', π: 'pi', ρ: 'rho', σ: 'sigma', τ: 'tau', φ: 'phi', χ: 'chi', ψ: 'psi', ω: 'omega',
  Γ: 'Gamma', Δ: 'Delta', Θ: 'Theta', Λ: 'Lambda', Ξ: 'Xi', Π: 'Pi', Σ: 'Sigma', Φ: 'Phi', Ψ: 'Psi', Ω: 'Omega',
};
const SYMBOLS: Record<string, string> = {
  '×': '\\times', '✕': '\\times', '*': '\\times', '·': '\\cdot', '⋅': '\\cdot', '÷': '\\div', '−': '-', '–': '-', '≠': '\\neq', '≤': '\\le', '≥': '\\ge', '≈': '\\approx', '±': '\\pm', '∓': '\\mp',
  '∞': '\\infty', '∴': '\\therefore', '∵': '\\because', '⇒': '\\Rightarrow', '⟹': '\\Rightarrow', '⇔': '\\Leftrightarrow', '→': '\\rightarrow', '⟶': '\\rightarrow', '⇌': '\\rightleftharpoons', '←': '\\leftarrow', '↑': '\\uparrow', '↓': '\\downarrow',
  '∠': '\\angle', '△': '\\triangle', '⊥': '\\perp', '∥': '\\parallel', '≅': '\\cong', '∼': '\\sim', '∈': '\\in', '∪': '\\cup', '∩': '\\cap', '⊂': '\\subset', '∫': '\\int', '∑': '\\sum', '∂': '\\partial', '∇': '\\nabla',
  '<=>': '\\rightleftharpoons', '<->': '\\leftrightarrow', '->': '\\rightarrow', '=>': '\\Rightarrow', '<=': '\\le', '>=': '\\ge', '!=': '\\neq',
};
const FUNCTIONS = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'cosec', 'log', 'ln', 'lim', 'max', 'min']);
const UNITS = new Set(['mm', 'cm', 'km', 'kg', 'mg', 'ml', 'mL', 'mol', 'Hz', 'Pa', 'min']);
const WORDS = new Set(['is', 'of', 'in', 'to', 'so', 'if', 'or', 'as', 'an', 'on', 'by', 'be', 'we', 'it', 'no', 'do', 'up', 'Rs']);
const SUPER = '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ';
const SUB = '₀₁₂₃₄₅₆₇₈₉₊₋ₙ';
const PLAIN = '0123456789+-n';

interface Piece {
  tex: string;
  /** Joins into a numerator or denominator. Signs and relations do not. */
  atom: boolean;
  /** Written with a space before it. */
  spaced: boolean;
  kind?: 'number' | 'letter' | 'unit' | 'group' | 'text' | 'slash' | 'function';
  /** The inside of a bracket, used when the bracket is only there for grouping. */
  inner?: string;
}

const TOKEN = new RegExp(`(\\s*)(<=>|<->|->|=>|<=|>=|!=|\\d+(?:\\.\\d+)?|[${SUPER}]+|[${SUB}]+|[A-Za-z]+|[\\u0370-\\u03ff]|[\\u0900-\\u0dff\\u200c\\u200d]+|[\\s\\S])`, 'y');

function tokens(source: string): { text: string; spaced: boolean }[] {
  const found: { text: string; spaced: boolean }[] = [];
  TOKEN.lastIndex = 0;
  for (let match = TOKEN.exec(source); match; match = TOKEN.exec(source)) {
    // Backslashes and the like are never passed on.
    if (!/[\\$#&~`]/.test(match[2])) found.push({ text: match[2], spaced: match[1].length > 0 });
    if (TOKEN.lastIndex >= source.length) break;
  }
  return found;
}

const plain = (text: string, marks: string) => [...text].map((c) => PLAIN[marks.indexOf(c)]).join('');

function convert(source: string, chemistry: boolean): string {
  const list = tokens(source);
  let position = 0;
  const equation = source.includes('=');

  /** What follows ^ or _ : a bracket, or a signed number or letter. */
  function script(): string {
    const next = list[position];
    if (!next) return '';
    if (next.text === '(' || next.text === '{') return group(next.text === '(' ? ')' : '}').inner ?? '';
    let out = '';
    if (next.text === '-' || next.text === '+' || next.text === '−') { out = next.text === '+' ? '+' : '-'; position++; }
    const value = list[position];
    // A charge such as Cu^2+ or Na^+.
    if (!value || (chemistry && out && value.spaced)) return out;
    if (/^\d/.test(value.text) || /^[A-Za-z]$/.test(value.text) || GREEK[value.text]) {
      position++;
      out += GREEK[value.text] ? `\\${GREEK[value.text]} ` : value.text;
      const sign = list[position];
      if (chemistry && sign && !sign.spaced && /^[+\-−]$/.test(sign.text)) { out += sign.text === '+' ? '+' : '-'; position++; }
    }
    return out;
  }

  /** A bracket and what is in it. */
  function group(close: string): Piece {
    const open = list[position++];
    const inside = sequence(close);
    const closed = list[position]?.text === close;
    if (closed) position++;
    const [left, right] = close === ')' ? ['(', ')'] : close === ']' ? ['[', ']'] : ['\\{', '\\}'];
    return { tex: `${left}${inside}${closed ? right : ''}`, inner: inside, atom: true, spaced: open.spaced, kind: 'group' };
  }

  function piece(): Piece | null {
    const token = list[position];
    const { text, spaced } = token;
    if (text === '(' || text === '[' || text === '{') return group(text === '(' ? ')' : text === '[' ? ']' : '}');
    position++;
    const atom = (tex: string, kind: Piece['kind']): Piece => ({ tex, atom: true, spaced, kind });
    const sign = (tex: string): Piece => ({ tex, atom: false, spaced });

    if (/^\d/.test(text)) return atom(text, 'number');
    if (text === '√' || text === '∛' || (text === 'sqrt' && list[position]?.text === '(')) {
      const next = list[position];
      if (!next) return sign(text === '∛' ? '\\sqrt[3]{\\square}' : '\\sqrt{\\square}');
      const radicand = next.text === '(' ? group(')').inner ?? '' : scripted()?.tex ?? '';
      return atom(`\\sqrt${text === '∛' ? '[3]' : ''}{${radicand}}`, 'group');
    }
    if (/^[A-Za-z]+$/.test(text)) {
      if (GREEK_NAMES.includes(text)) return atom(`\\${text} `, 'letter');
      if (FUNCTIONS.has(text) && !(text === 'min' && /^\d/.test(list[position - 2]?.text ?? ''))) return { tex: text === 'cosec' ? '\\operatorname{cosec}' : `\\${text} `, atom: true, spaced, kind: 'function' };
      if (chemistry && atomsOf(text)) return atom(`\\mathrm{${text}}`, 'letter');
      if (UNITS.has(text)) return atom(`\\text{${text}}`, 'unit');
      if (text.length === 1) return atom(text, 'letter');
      // ab, xy, at, dx are letters side by side in a formula, not words.
      if (text.length === 2 && !WORDS.has(text) && (equation || /\d/.test(list[position - 2]?.text ?? ''))) return atom(text, 'letter');
      let words = text;
      while (list[position] && /^[A-Za-z]{2,}$/.test(list[position].text) && !FUNCTIONS.has(list[position].text) && !GREEK_NAMES.includes(list[position].text) && !UNITS.has(list[position].text) && !chemistry) words += ` ${list[position++].text}`;
      return { tex: `\\text{ ${words} }`, atom: false, spaced, kind: 'text' };
    }
    if (GREEK[text]) return atom(`\\${GREEK[text]} `, 'letter');
    if (/^[ऀ-෿]/.test(text)) return { tex: `\\text{ ${text} }`, atom: false, spaced, kind: 'text' };
    if (text === '/') return { tex: '/', atom: false, spaced, kind: 'slash' };
    if (text === '□' || text === '_') return atom('\\square ', 'group');
    if (text === '₹') return { tex: '\\text{Rs }', atom: false, spaced };
    if (text === '%') return atom('\\%', 'group');
    if (text === '°') return atom('{}^{\\circ}', 'group');
    if (chemistry && (text === '+' || text === '-') && !spaced && (!list[position] || list[position].spaced)) return atom(`{}^{${text}}`, 'group');
    return sign(SYMBOLS[text] ? `${SYMBOLS[text]} ` : /^[{}^]$/.test(text) ? '' : text);
  }

  /** A piece with the powers and subscripts written after it. */
  function scripted(): Piece | null {
    const base = piece();
    if (!base?.atom) return base;
    let up = '';
    let down = '';
    for (let next = list[position]; next && !next.spaced; next = list[position]) {
      if (next.text === '^') { position++; up += script(); }
      else if (next.text === '_' && list[position + 1] && !list[position + 1].spaced && !/^[=+)]/.test(list[position + 1].text)) { position++; down += script(); }
      else if (SUPER.includes(next.text[0])) { position++; up += plain(next.text, SUPER); }
      else if (SUB.includes(next.text[0])) { position++; down += plain(next.text, SUB); }
      // x1 and H2: a number written straight after a letter sits below it.
      else if (/^\d+$/.test(next.text) && (base.kind === 'letter' || (chemistry && base.kind === 'group'))) { position++; down += next.text; }
      else break;
    }
    const marked: Piece = up || down ? { ...base, kind: 'group', inner: undefined, tex: `${base.tex}${down ? `_{${down}}` : ''}${up ? `^{${up}}` : ''}` } : base;
    if (base.kind !== 'function') return marked;
    // sin θ and log_10 (x) are one thing, so a fraction takes the function with what it is of.
    const startsValue = (text?: string) => Boolean(text) && /^(?:[\d(√∛]|[A-Za-z]|[\u0370-\u03ff])/.test(text!);
    let tex = marked.tex;
    for (let first = true; startsValue(list[position]?.text) && (first || !list[position].spaced); first = false) tex += scripted()?.tex ?? '';
    return { ...marked, kind: 'group', tex };
  }

  function sequence(close?: string): string {
    const pieces: Piece[] = [];
    while (position < list.length && list[position].text !== close) {
      const next = scripted();
      if (next?.tex) pieces.push(next);
    }
    return fractions(pieces);
  }

  return sequence();
}

/** Turns "a / b" into a fraction built from what touches the line on each side. */
function fractions(pieces: Piece[]): string {
  const out: Piece[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const current = pieces[i];
    const above = out.at(-1);
    const below = pieces[i + 1];
    if (current.kind !== 'slash' || !above?.atom || !below?.atom) { out.push(current); continue; }
    // m/s and km/h are units, written on one line.
    if ((above.kind === 'unit' || /^(m|s|N|J)$/.test(above.tex)) && (below.kind === 'unit' || /^(s|h|m|C|A|kg)\b/.test(below.tex))) {
      out[out.length - 1] = { ...above, tex: `\\text{${above.tex.replace(/\\text\{|\}/g, '')}}` };
      out.push({ ...current, tex: '/' }, { ...below, tex: below.tex.replace(/^(s|h|m|C|A|kg)(?![a-z{])/, '\\text{$1}') });
      i++;
      continue;
    }
    const top: Piece[] = [out.pop()!];
    while (!top[0].spaced && out.at(-1)?.atom) top.unshift(out.pop()!);
    const bottom: Piece[] = [below];
    i++;
    // 1/2mv^2 is a half of mv^2.
    const numbers = top.length === 1 && top[0].kind === 'number' && below.kind === 'number';
    while (!numbers && pieces[i + 1]?.atom && !pieces[i + 1].spaced) bottom.push(pieces[++i]);
    const join = (side: Piece[]) => (side.length === 1 && side[0].inner !== undefined && side[0].tex.startsWith('(') ? side[0].inner! : side.map((p) => p.tex).join(''));
    out.push({ tex: `\\frac{${join(top)}}{${join(bottom)}}`, atom: true, spaced: top[0].spaced, kind: 'group' });
  }
  // Spaces are kept as written: they do not change the typeset maths, and the source stays readable.
  return out.map((p, i) => `${i && p.spaced && !/ $/.test(out[i - 1].tex) ? ' ' : ''}${p.tex}`).join('');
}

const looksChemical = (source: string) => checkChemical(source) !== 'unknown'
  || (/^[\sA-Za-z0-9()[\]₀-₉+\-^·]+$/.test(source) && /[A-Z][a-z]?(?:[\d₀-₉)]|\^\d*[+\-])/.test(source) && source.trim().split(/\s+\+?\s*/).every((term) => Boolean(atomsOf(term.replace(/^\d+/, '').replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080)).replace(/\^?\d*[+-]$/, '')))));

export function toLatex(expression: string): string {
  return convert(expression.slice(0, 200), looksChemical(expression)).trim();
}

/** KaTeX escapes its input; trust is off so no links or HTML can be produced. */
export function renderMath(expression: string): string {
  return katex.renderToString(toLatex(expression), { throwOnError: false, trust: false, strict: 'ignore', output: 'htmlAndMathml', maxExpand: 200 });
}

/** Whether a short piece of text needs setting as maths. */
export const looksMathy = (text: string) => /[\^_√∛=→⇌≤≥≠]|\d\s*\/\s*\d|\b[A-Z][a-z]?\d|\)\d/.test(text) && (text.match(/[A-Za-z]{3,}/g)?.length ?? 0) <= 2;

const raise = (text: string, marks: string) => [...text].map((c) => marks[PLAIN.indexOf(c)] ?? c).join('');

/** The same notation as ordinary characters, for labels inside drawings: x^2 is x², H2SO4 is H₂SO₄. */
export function chalkText(text: string): string {
  return text
    .replace(/\^\{?\(?(-?\d+|n)\)?\}?/g, (_match, power: string) => raise(power, SUPER))
    .replace(/_\{?(\d+|n)\}?/g, (_match, index: string) => raise(index, SUB))
    .replace(/\bsqrt\b/g, '√')
    .replace(new RegExp(`\\b(${GREEK_NAMES.join('|')})\\b`, 'g'), (name) => Object.keys(GREEK).find((key) => GREEK[key] === name) ?? name)
    .replace(/<=>/g, '⇌')
    .replace(/->/g, '→')
    // Only a whole formula, so that "A4" and ordinary words are left alone.
    .replace(/(?<![A-Za-z])(\d*)((?:[A-Z][a-z]?\d*|[()])+)(?![A-Za-z])/g, (whole, times: string, formula: string) => (
      /\d/.test(formula) && /[A-Z].*[A-Z]|^(?:H|O|N|Cl|F|Br|I)2$|^O3$/.test(formula) && atomsOf(formula)
        ? times + formula.replace(/\d+/g, (digits) => raise(digits, SUB))
        : whole));
}
