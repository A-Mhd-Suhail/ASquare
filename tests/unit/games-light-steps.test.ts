import { describe, expect, it } from 'vitest';
import {
  LEAD_IN_MS,
  LIGHT_MS,
  PADS,
  STEP_MS,
  extend,
  flashPlan,
  inputStartsAt,
  judgeTap,
  randomPad,
  scoreFor,
  targetFor,
} from '@/lib/games/light-steps';

const fixed = (value: number) => () => value;

describe('pads and targets', () => {
  it('has four pads with names and numbers 1 to 4', () => {
    expect(PADS).toHaveLength(4);
    expect(PADS.map((p) => p.number)).toEqual([1, 2, 3, 4]);
    expect(new Set(PADS.map((p) => p.name)).size).toBe(4);
  });

  it('wins at 5, 7 and 10 steps', () => {
    expect(targetFor('easy')).toBe(5);
    expect(targetFor('medium')).toBe(7);
    expect(targetFor('hard')).toBe(10);
  });
});

describe('randomPad and extend', () => {
  it('always returns a valid pad index', () => {
    expect(randomPad(fixed(0))).toBe(0);
    expect(randomPad(fixed(0.999))).toBe(3);
    expect(randomPad(fixed(1))).toBe(3);
  });

  it('adds exactly one step per round and keeps earlier steps', () => {
    const first = extend([], fixed(0.1));
    expect(first).toHaveLength(1);
    const second = extend(first, fixed(0.6));
    expect(second).toHaveLength(2);
    expect(second.slice(0, 1)).toEqual(first);
  });
});

describe('flashPlan and inputStartsAt', () => {
  it('lights each pad in order, one step apart', () => {
    const plan = flashPlan([2, 0, 3]);
    expect(plan.map((f) => f.pad)).toEqual([2, 0, 3]);
    expect(plan[0]).toEqual({ pad: 2, on: LEAD_IN_MS, off: LEAD_IN_MS + LIGHT_MS });
    expect(plan[1]?.on).toBe(LEAD_IN_MS + STEP_MS);
    expect(plan[2]?.on).toBe(LEAD_IN_MS + 2 * STEP_MS);
  });

  it('opens input after the last pad has gone dark', () => {
    const sequence = [1, 1, 2, 0];
    const plan = flashPlan(sequence);
    const last = plan[plan.length - 1];
    expect(inputStartsAt(sequence)).toBeGreaterThanOrEqual(last?.off ?? 0);
  });

  it('has no flashes for an empty sequence', () => {
    expect(flashPlan([])).toEqual([]);
  });
});

describe('judgeTap', () => {
  it('continues on a correct tap that is not the last', () => {
    expect(judgeTap([0, 2, 1], [], 0)).toBe('continue');
    expect(judgeTap([0, 2, 1], [0], 2)).toBe('continue');
  });

  it('completes the round on the last correct tap', () => {
    expect(judgeTap([0, 2, 1], [0, 2], 1)).toBe('round-complete');
    expect(judgeTap([3], [], 3)).toBe('round-complete');
  });

  it('flags a wrong pad', () => {
    expect(judgeTap([0, 2, 1], [], 1)).toBe('wrong');
    expect(judgeTap([0, 2, 1], [0], 0)).toBe('wrong');
  });
});

describe('scoreFor', () => {
  it('scores ten points per step', () => {
    expect(scoreFor(0)).toBe(0);
    expect(scoreFor(5)).toBe(50);
  });
});
