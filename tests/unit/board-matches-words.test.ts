import { describe, expect, it } from 'vitest';
import { stepFromReply } from '@/lib/animation/planner';
import { storyboard } from '@/lib/animation/storyboard';
import type { Step } from '@/lib/scene/schema';

const flow = (icon: string) => ({ say: 'The fox eats the rabbit.', actions: [{ do: 'show', id: 'f1', visual: { kind: 'flow', nodes: [{ id: 'a', label: 'Rabbit', icon: 'rabbit' }, { id: 'b', label: 'Beast', icon }] } }] });

describe('the board shows what the teacher says', () => {
  it('keeps a drawing when one picture name is unknown', () => {
    const result = stepFromReply(flow('dragon'), new Map(), 'model');
    expect(result).toMatchObject({ ok: true, step: { actions: [{ visual: { kind: 'flow', nodes: [{ icon: 'rabbit' }, { label: 'Beast' }] } }] } });
    expect('replaced' in result && result.replaced).toBeFalsy();
  });

  it('draws the animals the sentence names when the drawing cannot be used', () => {
    const result = stepFromReply({ say: 'A rabbit eats the plant.', actions: [{ do: 'show', id: 'x', visual: { kind: 'objects', object: 'unicorn', count: 1 } }] }, new Map(), 'model');
    expect(result).toMatchObject({ ok: true, replaced: true, step: { actions: [{ visual: { kind: 'icon_row', items: [{ icon: 'rabbit' }, { icon: 'plant' }] } }, { visual: { kind: 'note' } }] } });
  });

  it('never lays a ready-made frog and snake chain under a lesson about other animals', () => {
    const steps = (say: string): Step[] => [{ say, actions: [] }];
    const draw = (say: string) => storyboard({ request: 'Teach me food chains', grade: 'c4', source: 'ai', steps: steps(say), cursor: 0 });
    expect(draw('In this food chain a rabbit eats grass, and a fox eats the rabbit.')).toEqual([]);
    expect(draw('In a food chain the frog eats the grasshopper, and the snake eats the frog.')).toHaveLength(1);
  });
});

describe('small slips in a drawing', () => {
  it('draws a stage that was changed before it was shown, with everything kept on the board', () => {
    const result = stepFromReply({ say: 'Here are the apples.', actions: [{ do: 'stage', target: 's1', objects: [{ id: 'a', type: 'icon', icon: 'apple', x: 120, y: 30 }] }] }, new Map(), 'model');
    expect(result).toMatchObject({ ok: true, step: { actions: [{ do: 'show', id: 's1', visual: { kind: 'stage', objects: [{ x: 100 }] } }] } });
  });
});
