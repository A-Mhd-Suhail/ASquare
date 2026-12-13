/** The board for Classes 6 to 12: exact checking, safe maths text and the four new visuals. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { REGISTRY } from '@/components/board/ElementView';
import { chalkText, renderMath, toLatex } from '@/components/board/latex';
import { curve, heightFor, plotName } from '@/components/board/visuals-upper';
import { drawingFor, stepFromReply } from '@/lib/animation/planner';
import { addition } from '@/lib/animation/numbers';
import { checkChemical, checkStatement, findFalseClaims } from '@/lib/scene/math';
import { boardAt, describeBoard, type BoardElement } from '@/lib/scene/reduce';
import { VisualSchema, type Step, type Visual } from '@/lib/scene/schema';
import { validateStep, type SectionIndex } from '@/lib/scene/validate';
import { JsonObjectStream } from '@/lib/teaching/json-stream';
import { buildUserPrompt, UPPER_GUIDE } from '@/lib/teaching/prompt';
import type { TeachRequest } from '@/lib/teaching/protocol';

const show = (visual: unknown, section: SectionIndex = new Map(), id = 'v') => validateStep({ say: 'Look.', actions: [{ do: 'show', id, visual }] }, section);
const triangle = {
  kind: 'geometry', unit: 'cm',
  points: [{ id: 'A', x: 0, y: 0 }, { id: 'B', x: 4, y: 0 }, { id: 'C', x: 0, y: 3 }],
  segments: [{ from: 'A', to: 'B', length: 4 }, { from: 'B', to: 'C', length: 5 }, { from: 'C', to: 'A', label: '3 cm' }],
  angles: [{ at: 'A', from: 'B', to: 'C', right: true }, { at: 'B', from: 'A', to: 'C', degrees: 37 }],
};
/** The examples the teacher is given, exactly as written in the prompt. */
const examples = [...UPPER_GUIDE.matchAll(/^\{"kind":.*$/gm)].map((match) => new JsonObjectStream().push(match[0])[0] as Visual);

describe('checking sums with negatives, powers, roots and letters', () => {
  it.each([
    '-3 + 5 = 2', '-3 - 5 = -8', '5 - (-3) = 8', '(-3)^2 = 9', '-3^2 = -9', '2^-2 = 1/4', '(−2)³ = −8', '0.1 × 0.1 = 0.01', '√16 = 4', '∛(-27) = -3', '√9/4 = 3/4', '8/2^2 = 2',
    '4^(1/2) = 2', '8^(1/3) = 2', '√8 = 2√2', '√2 × √2 = 2', '6 × 10^3 = 6000', '2x + 3x = 5x', '(a+b)^2 = a^2 + 2ab + b^2', 'x² - 4 = (x-2)(x+2)', '2(x + 1) = 2x + 2', '22/7 > π', '5 > -7', '5 ≥ 5', '1/2 = 0.5',
  ])('accepts %s', (s) => expect(checkStatement(s)).toBe('true'));
  it.each(['-3 + 5 = -8', '-3^2 = 9', '2^3 = 6', '√16 = -4', '√16 = 5', '√2 = 1.5', '√2 + √3 = √5', '-2 < -5', '2 × 5 = 11 m', 'area = 5 × 4 = 21 cm²', 'x = 2 + 3 = 6', '0.1 × 0.1 = 0.1'])(
    'rejects %s', (s) => expect(checkStatement(s)).toBe('false'));
  // True, approximate, ambiguous, or an equation still to be solved: never called wrong.
  it.each([
    '2x + 3 = 7', 'x^2 - 5x + 6 = 0', '(a+b)^2 = a^2 + b^2', 'v = u + at = 0 + 2 × 5 = 10 m/s', '2x = 8 ⇒ x = 4', '√2 = 1.414', 'π × 3^2 = 28.26', 'π = 22/7', 'sin^2 θ + cos^2 θ = 1', '√(-4) = 2i', 'i^2 = -1',
    '1 1/2 = 3/2', '8 ÷ 2(2+2) = 16', '0°C = 32°F', '1 km = 1000 m', 'F = ma', 'x = ±4', '9^9^9 = 1', 'ln(a+b) = ln(a) + ln(b)', 'sin(a+b) = sin(a) + sin(b)',
  ])('does not call %s wrong', (s) => expect(checkStatement(s)).toBe('unknown'));
});

describe('sums inside a sentence', () => {
  it.each([
    '-3 + 5 = 2.', 'So minus 3 plus 5 equals 2.', '2^3 + 1 = 9.', 'x^2 + 3 = 7.', '3 squared plus 4 squared equals 25.', '3 squared minus 2 equals 7.', 'Half of 10 + 2 = 7.',
    'The square root of 16 + 9 = 25.', '2 + 3 = 1 + 4.', 'Here 2x + 3 = 11.', '3 cm plus 4 cm equals 7 cm.', 'Step 2 (3 + 4 = 7).', '10:30 + 2 = 10:32.', 'sin 30 + 1 = 1.5.',
  ])('accepts the true %s', (s) => expect(findFalseClaims(s)).toEqual([]));
  it.each(['-3 + 5 = -8.', '2^3 = 6.', '√16 + 1 = 4.', 'So 2 + 2 = 5 (1 mark).', 'ஆகவே 2 + 3 = 6.'])('catches %s', (s) => expect(findFalseClaims(s)).toHaveLength(1));

  it('judges a check question only when it is a bare sum', () => {
    const asks = (question: string, answer: string) => validateStep({ say: 'Try.', check: { question, choices: [answer, 'none'], answerIndex: 0 } }, new Map()).ok;
    expect(asks('What is -3 + 5?', '2')).toBe(true);
    expect(asks('What is √16 + 1?', '5')).toBe(true);
    expect(asks('Which is greater than 2 + 3?', '6')).toBe(true);
    expect(asks('Solve 2x = 8', '4')).toBe(true);
    expect(asks('What is -3 + 5?', '8')).toBe(false);
    expect(asks('2^3 = ?', '6')).toBe(false);
  });
});

describe('chemical equations', () => {
  it.each(['2H2 + O2 → 2H2O', '2H₂ + O₂ → 2H₂O', 'Zn + CuSO4 → ZnSO4 + Cu', 'Ca(OH)2 + CO2 → CaCO3↓ + H2O', 'Cu^2+ + 2e^- → Cu', 'CuSO4·5H2O → CuSO4 + 5H2O', 'N2 + 3H2 ⇌ 2NH3', 'Ag+ + Cl- → AgCl'])(
    'finds %s balanced', (s) => expect(checkChemical(s)).toBe('balanced'));
  it.each(['H2 + O2 → H2O', 'Fe + O2 -> Fe2O3'])('finds %s unbalanced', (s) => expect(checkChemical(s)).toBe('unbalanced'));
  it.each(['C → F', 'x → 0', 'glucose + oxygen → energy', '14C → 14N + e^-'])('does not judge %s', (s) => expect(checkChemical(s)).toBe('unknown'));

  it('refuses an unbalanced equation unless it is shown as the unbalanced one', () => {
    expect(show({ kind: 'equation', expression: 'H2 + O2 → H2O' }).ok).toBe(false);
    expect(show({ kind: 'equation', expression: 'H2 + O2 → H2O', isWrongExample: true }).ok).toBe(true);
    expect(show({ kind: 'working', lines: [{ math: 'H2 + O2 → H2O' }] }).ok).toBe(false);
  });
});

describe('maths written as plain text', () => {
  it.each([
    ['x^2 + 3x = 0', 'x^{2}+3x=0'], ['H2SO4', '\\mathrm{H}_{2}\\mathrm{SO}_{4}'], ['(x+1)/(x-2)', '\\frac{x+1}{x-2}'], ['√(b^2 - 4ac)', '\\sqrt{b^{2}-4ac}'], ['1/2mv^2', '\\frac{1}{2}mv^{2}'],
    ['sin θ/cos theta', '\\frac{\\sin \\theta }{\\cos \\theta }'], ['a_n = x₁ + y²', 'a_{n}=x_{1}+y^{2}'], ['Cu^2+', '\\mathrm{Cu}^{2+}'], ['2 + _ = 5', '2+\\square =5'],
  ])('sets %s', (source, expected) => expect(toLatex(source).replace(/\s+/g, '')).toBe(expected.replace(/\s+/g, '')));

  it('renders everything in the list without a KaTeX error, and passes on no command', () => {
    for (const source of ['N2 + 3H2 ⇌ 2NH3', 'x = (-b ± √(b^2-4ac))/(2a)', 'λ = h/p', '10 m/s^2', '∠ABC = 90°', '√', 'x^', '^^_(', 'இது 2 + 3', '\\frac{1}{0}', '{1, 2}', '50% of ₹80']) {
      expect(() => katex.renderToString(toLatex(source), { throwOnError: true, strict: 'ignore', maxExpand: 200 }), source).not.toThrow();
      expect(renderMath(source)).not.toContain('katex-error');
    }
    expect(toLatex('\\href{x}{y} \\def\\a{b}')).not.toMatch(/\\(href|def)/);
  });

  it('writes the same notation as characters for labels', () => {
    expect(chalkText('x^2 + H2SO4 at theta, A4 paper')).toBe('x² + H₂SO₄ at θ, A4 paper');
  });
});

describe('graphs, figures, working and tables', () => {
  it('accepts every example the teacher is given', () => {
    expect(examples.map((v) => v.kind)).toEqual(['graph', 'geometry', 'working', 'table', 'code']);
    for (const visual of examples) {
      const result = show(visual);
      expect(result.ok, result.ok ? '' : result.reason).toBe(true);
    }
  });

  it.each([
    ['a wrong length', { ...triangle, segments: [{ from: 'B', to: 'C', length: 6 }] }],
    ['a wrong length in a label', { ...triangle, segments: [{ from: 'B', to: 'C', label: '7 cm' }] }],
    ['a wrong angle', { ...triangle, angles: [{ at: 'B', from: 'A', to: 'C', degrees: 60 }] }],
    ['a wrong right angle', { ...triangle, angles: [{ at: 'B', from: 'A', to: 'C', right: true }] }],
    ['a point that does not exist', { ...triangle, segments: [{ from: 'A', to: 'Z' }] }],
    ['a circle off its point', { ...triangle, circles: [{ center: 'A', radius: 9, through: 'B' }] }],
    ['coordinates that contradict a label', { ...triangle, points: [{ id: 'A', x: 0, y: 0, label: 'A (1, 1)' }, ...triangle.points.slice(1)] }],
    ['an empty graph', { kind: 'graph' }],
    ['a graph with an unknown function', { kind: 'graph', plots: [{ type: 'fn', fn: 'eval' }] }],
    ['a backwards range', { kind: 'graph', x: [5, 1], plots: [{ type: 'poly', coefficients: [1] }] }],
    ['a short table row', { kind: 'table', headers: ['a', 'b'], rows: [['1']] }],
    ['a wrong sum in a table', { kind: 'table', headers: ['sum'], rows: [['2 + 2 = 5']] }],
    ['a wrong line of working', { kind: 'working', lines: [{ math: '2x = 8' }, { math: '3 × 4 = 13' }] }],
    ['a wrong reason', { kind: 'working', lines: [{ math: 'x = 4', why: 'because 2 + 2 = 5' }] }],
  ])('refuses %s', (_name, visual) => expect(show(visual).ok).toBe(false));

  it('turns a figure that cannot be trusted into the sentence, never a wrong drawing', () => {
    const result = stepFromReply({ say: 'This side is 6 cm.', actions: [{ do: 'show', id: 'g', visual: { ...triangle, segments: [{ from: 'B', to: 'C', length: 6 }] } }] }, new Map(), 'model');
    expect(result.ok && result.replaced && result.step.actions.every((a) => a.do === 'show' && a.visual.kind !== 'geometry')).toBe(true);
  });

  it('adds lines under a working as the teacher speaks, and checks them', () => {
    const section: SectionIndex = new Map();
    const first = show({ kind: 'working', lines: [{ math: '2x + 3 = 11' }] }, section, 'w');
    const next = validateStep({ say: 'Subtract 3.', actions: [{ do: 'write', target: 'w', lines: [{ math: '2x = 11 - 3 = 8', why: 'subtract 3' }] }] }, section);
    const wrong = validateStep({ say: 'Then.', actions: [{ do: 'write', target: 'w', lines: [{ math: '8 ÷ 2 = 5' }] }] }, section);
    expect(wrong.ok).toBe(false);
    if (!first.ok || !next.ok) throw new Error('expected both steps to pass');
    const steps: Step[] = [first.step, next.step];
    expect(boardAt(steps, 0)[0].writes).toBeUndefined();
    expect(boardAt(steps, 1)[0].writes?.[0]).toMatchObject({ step: 1 });
    expect(describeBoard(steps, 1)).toContain('2) 2x = 11 - 3 = 8');
    // Nothing can be written on a picture that is not a working.
    show({ kind: 'note', text: 'hi' }, section, 'n');
    const other = validateStep({ say: 'x', actions: [{ do: 'write', target: 'n', lines: [{ math: 'x = 1' }] }] }, section);
    expect(other.ok && other.step.actions).toEqual([]);
  });

  const drawn = (visual: unknown, part?: string) => {
    const v = VisualSchema.parse(visual);
    const element: BoardElement = { id: 'e', visual: v, bornAt: 0, additions: [], removals: [], jumps: [], labels: [], highlight: part ? { part, step: 0 } : null };
    return renderToStaticMarkup(createElement(REGISTRY[v.kind] as (props: { v: Visual; element: BoardElement }) => React.ReactNode, { v, element }));
  };

  it('draws each one from its numbers, ready to animate', () => {
    for (const visual of examples) {
      const html = drawn(visual);
      expect(html).toContain('data-anim=');
      expect(html).not.toMatch(/NaN|Infinity|undefined|katex-error/);
    }
    expect(drawn(triangle)).toContain('5 cm');
    expect(drawn(triangle, 'BC')).toMatch(/data-segment="BC" data-hl="0"/);
    expect(drawn(examples[2], '2')).toMatch(/data-at="[\d.]+" data-hl="0"/);
  });

  it('draws awkward cases without breaking', () => {
    for (const visual of [
      { kind: 'graph', plots: [{ type: 'fn', fn: 'tan' }, { type: 'fn', fn: 'reciprocal' }, { type: 'fn', fn: 'log' }, { type: 'vertical', x: 2 }] },
      { kind: 'graph', plots: [{ type: 'poly', coefficients: [0] }], points: [{ x: 900, y: 900 }] },
      { kind: 'geometry', points: [{ id: 'O', x: 0, y: 0 }] },
      { kind: 'geometry', points: [{ id: 'O', x: 0, y: 0 }, { id: 'P', x: 5, y: 0 }, { id: 'Q', x: -5, y: 0 }], segments: [{ from: 'P', to: 'Q', dashed: true }], angles: [{ at: 'O', from: 'P', to: 'Q', degrees: 180 }] },
    ]) expect(drawn(visual)).not.toMatch(/NaN|Infinity/);
  });

  it('plots true values and never joins the two sides of an asymptote', () => {
    expect(plotName({ type: 'poly', coefficients: [1, -3, 2] })).toBe('y = x² − 3x + 2');
    expect(plotName({ type: 'fn', fn: 'sin', a: -2, b: 3, c: 1 })).toBe('y = −2sin(3x) + 1');
    expect(heightFor([{ type: 'poly', coefficients: [1, 0, 0] }], [], [-2, 2])[1]).toBeGreaterThanOrEqual(4);
    const same = (x: number, y: number) => ({ x, y });
    const path = curve({ type: 'fn', fn: 'reciprocal', a: 1, b: 1, c: 0 }, [-2, 2], [-5, 5], same);
    expect(path.match(/M/g)).toHaveLength(2);
    for (const [, x, y] of path.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) {
      expect(Math.abs(Number(y))).toBeLessThanOrEqual(5);
      if (Math.abs(Number(y)) < 4.9) expect(Number(y) * Number(x)).toBeCloseTo(1, 0);
    }
  });
});

describe('the local planner with older sums', () => {
  it('never draws part of a longer sum', () => {
    for (const say of ['-3 + 5 = 2.', 'x^2 + 3 = 7.', '2 + 3 = 1 + 4.']) expect(drawingFor(say)).not.toMatchObject({ expression: expect.stringMatching(/^(3 \+ 5 = 2|2 \+ 3 = 7|2 \+ 3 = 1)$/) });
    expect(addition('what is -3 + 5', 'c6')).toBeNull();
    expect(addition('what is 3 + 5', 'c6')).toEqual({ numbers: [3, 5] });
  });
});

describe('what is sent to the model', () => {
  const prompt = (grade: TeachRequest['grade']) => buildUserPrompt({ message: 'Why?', grade, language: 'en', mode: 'lesson', history: [] } as unknown as TeachRequest);
  it('describes the new visuals to Class 6 and above only, and briefly', () => {
    expect(prompt('c5')).not.toContain('"kind":"graph"');
    expect(prompt('lkg')).not.toContain('"kind":"working"');
    for (const grade of ['c6', 'c12'] as const) expect(prompt(grade)).toContain(UPPER_GUIDE);
    expect(UPPER_GUIDE.length).toBeLessThan(2600);
  });
});
