import { describe, expect, it } from 'vitest';
import { move, pickModel, project, START } from '@/lib/hologram/view';
import type { Visual } from '@/lib/scene/schema';

const pick = (title: string, visuals: Visual[] = []) => pickModel({ title, request: '', visuals }).id;

describe('choosing the 3D picture for a lesson', () => {
  it.each([
    ['The Solar System', 'solar-system'], ['Planets going round the Sun', 'solar-system'], ['சூரிய குடும்பம்', 'solar-system'],
    ['Our Earth', 'earth'], ['భూమి', 'earth'], ['Phases of the Moon', 'moon'], ['How do plants make food?', 'plant'],
    ['The water cycle', 'water-cycle'], ['Your heart', 'heart'], ['Atoms and electrons', 'atom'], ['Volume of a cube', 'cube'], ['Cylinders and cones', 'cylinder'],
  ])('%s is shown as %s', (title, id) => expect(pick(title)).toBe(id));
  it('uses what is drawn on the board when the title names nothing it knows', () => {
    expect(pick('Let us count', [{ kind: 'objects', object: 'apple', count: 7 } as Visual])).toBe('count-7');
    expect(pick('Times tables', [{ kind: 'array', rows: 3, cols: 4, object: 'dot' } as Visual])).toBe('array-3x4');
    expect(pick('Shapes', [{ kind: 'shape', shape: 'triangle' } as Visual])).toBe('shape-triangle');
    expect(pick('Halves', [{ kind: 'fraction', numerator: 1, denominator: 2, model: 'circle' } as Visual])).toBe('fraction-1-2');
    expect(pick('Letter A', [{ kind: 'letter', letter: 'A', case: 'upper', trace: true } as Visual])).toBe('words');
  });
  it('does not read a word inside another word as a topic', () => {
    expect(pick('Explain addition')).toBe('words');
    expect(pick('Learning about trains')).toBe('words');
  });
  it('gives every picture something to draw, also while it moves', () => {
    for (const title of ['Solar system', 'Earth', 'Moon', 'Plants', 'Water cycle', 'Heart', 'Atom', 'Cube', 'Sphere', 'Cone', 'Pyramid', 'Cylinder', 'Cuboid', 'Water molecule', 'Anything else']) {
      const model = pickModel({ title, request: '', visuals: [] });
      expect(model.name).toBeTruthy();
      for (const t of [0, 3.7]) expect(model.shapes(t).length).toBeGreaterThan(0);
    }
  });
});

describe('looking at it', () => {
  const size = { width: 800, height: 600 };
  it('puts the middle of the picture in the middle of the screen, nearer things larger', () => {
    expect(project([0, 0, 0], START, size)).toMatchObject({ x: 400, y: 300 });
    expect(project([0, 0, -0.5], START, size).scale).toBeGreaterThan(project([0, 0, 0.5], START, size).scale);
  });
  it('turns, zooms and moves within limits', () => {
    const turned = move(START, { yaw: 1, pitch: 9, zoom: 100, panX: 9, panY: -9 });
    expect(turned.yaw).toBeCloseTo(START.yaw + 1);
    expect(turned.pitch).toBeLessThanOrEqual(1.4);
    expect(turned.zoom).toBeLessThanOrEqual(3);
    expect(turned.panX).toBeLessThanOrEqual(0.5);
    expect(turned.panY).toBeGreaterThanOrEqual(-0.5);
    expect(move(START, { yaw: 0, pitch: 0, zoom: 0.001, panX: 0, panY: 0 }).zoom).toBeGreaterThanOrEqual(0.4);
  });
});
