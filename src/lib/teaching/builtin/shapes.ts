import { isEarlyYears } from '../../grades';
import { SHAPES, type StepInput } from '../../scene/schema';
import type { IconName } from '../../scene/icons';
import type { BuiltinContext, BuiltinLesson } from './types';

export type ShapeName = (typeof SHAPES)[number];

export const SHAPE_FACTS: Record<ShapeName, { sides: number | null; corners: number; early: string; older: string; example: { icon: IconName; label: string } }> = {
  circle: { sides: null, corners: 0, early: 'A circle is round. It has no corners.', older: 'A circle is a closed curve. Every point on it is the same distance from the centre, and it has no corners.', example: { icon: 'coin', label: 'coin' } },
  square: { sides: 4, corners: 4, early: 'A square has four sides that are all the same, and four corners.', older: 'A square has four equal straight sides and four right angle corners.', example: { icon: 'gift', label: 'gift box' } },
  triangle: { sides: 3, corners: 3, early: 'A triangle has three sides and three corners.', older: 'A triangle is a closed shape with three straight sides and three corners.', example: { icon: 'mountain', label: 'mountain' } },
  rectangle: { sides: 4, corners: 4, early: 'A rectangle has two long sides, two short sides and four corners.', older: 'A rectangle has four right angle corners, and its opposite sides are equal.', example: { icon: 'book', label: 'book' } },
  pentagon: { sides: 5, corners: 5, early: 'A pentagon has five sides and five corners.', older: 'A pentagon is a closed shape with five straight sides and five corners.', example: { icon: 'house', label: 'house outline' } },
  hexagon: { sides: 6, corners: 6, early: 'A hexagon has six sides and six corners.', older: 'A hexagon is a closed shape with six straight sides and six corners.', example: { icon: 'bee', label: 'honeycomb cell' } },
  oval: { sides: null, corners: 0, early: 'An oval is like a stretched circle. It has no corners.', older: 'An oval is a closed curve, longer in one direction than the other, with no corners.', example: { icon: 'egg', label: 'egg' } },
  star: { sides: 10, corners: 10, early: 'This star has five pointy tips.', older: 'This five pointed star has ten straight sides, and ten corners if we count the inner ones.', example: { icon: 'star', label: 'star' } },
  rhombus: { sides: 4, corners: 4, early: 'A rhombus looks like a diamond. It has four equal sides.', older: 'A rhombus has four equal straight sides. Its corners do not need to be right angles.', example: { icon: 'kite', label: 'kite' } },
  semicircle: { sides: null, corners: 2, early: 'A semicircle is half of a circle.', older: 'A semicircle is half a circle, with one straight edge, one curved edge and two corners.', example: { icon: 'rainbow', label: 'rainbow' } },
};

function shapeSteps(shape: ShapeName, context: BuiltinContext, prefix: string): StepInput[] {
  const facts = SHAPE_FACTS[shape];
  const early = isEarlyYears(context.grade);
  return [
    {
      say: early ? facts.early : facts.older,
      actions: [{ do: 'show', id: `${prefix}-${shape}`, visual: { kind: 'shape', shape, color: 'yellow', showSides: !early && facts.sides !== null && facts.sides <= 6, showCorners: facts.corners > 0 && facts.corners <= 6, label: shape } }],
      focus: { type: 'shape', shape },
    },
    {
      say: `Look around you. A ${facts.example.label} can look like ${shape === 'oval' ? 'an' : 'a'} ${shape}.`,
      actions: [{ do: 'show', id: `${prefix}-${shape}-example`, visual: { kind: 'icon_row', items: [{ icon: facts.example.icon, label: facts.example.label }] } }],
      focus: { type: 'shape', shape },
    },
  ];
}

export function shapesLesson(shapes: ShapeName[], context: BuiltinContext): BuiltinLesson {
  const list: ShapeName[] = shapes.length ? shapes : isEarlyYears(context.grade) ? ['circle', 'square', 'triangle'] : ['triangle', 'square', 'rectangle', 'pentagon', 'circle'];
  const title = list.length === 1 ? `The ${list[0]}` : 'Shapes';
  const steps: StepInput[] = [{ say: 'Let us look at shapes. Watch each one being drawn.', actions: [{ do: 'show', id: 'title', visual: { kind: 'note', text: title, style: 'heading' } }] }];
  for (const shape of list) steps.push(...shapeSteps(shape, context, 's'));
  const asked = list.find((s) => SHAPE_FACTS[s].sides !== null && s !== 'star');
  if (asked) {
    const sides = SHAPE_FACTS[asked].sides!;
    const options = [sides - 1, sides, sides + 1];
    const ordered = [...options.slice(sides % 3), ...options.slice(0, sides % 3)].map(String);
    steps[steps.length - 1].check = { question: `How many sides does a ${asked} have?`, choices: ordered, answerIndex: ordered.indexOf(String(sides)), hint: 'Trace each straight side with your finger and count.' };
  }
  return { title, steps };
}

export function compareShapes(first: ShapeName, second: ShapeName, context: BuiltinContext): BuiltinLesson {
  const describe = (shape: ShapeName) => {
    const f = SHAPE_FACTS[shape];
    return f.sides === null ? (shape === 'semicircle' ? 'one straight edge and one curved edge' : 'a curved edge and no corners') : `${f.sides} straight sides and ${f.corners} corners`;
  };
  const early = isEarlyYears(context.grade);
  return {
    title: `${first} and ${second}`.replace(/^./, (c) => c.toUpperCase()),
    steps: [
      { say: `Let us put a ${first} and a ${second} side by side.`, actions: [
        { do: 'show', id: 'left', visual: { kind: 'shape', shape: first, color: 'yellow', showCorners: SHAPE_FACTS[first].corners <= 6, label: first } },
        { do: 'show', id: 'right', visual: { kind: 'shape', shape: second, color: 'blue', showCorners: SHAPE_FACTS[second].corners <= 6, label: second } },
      ] },
      { say: `The ${first} has ${describe(first)}.`, actions: [{ do: 'highlight', target: 'left' }], focus: { type: 'shape', shape: first } },
      { say: `The ${second} has ${describe(second)}.`, actions: [{ do: 'highlight', target: 'right' }], focus: { type: 'shape', shape: second } },
      { say: early ? 'So they look different. Can you find both shapes at home?' : `So the difference is in their edges and corners. Compare them on the board.`, actions: [] },
    ],
  };
}
