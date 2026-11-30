import { GRADES, isEarlyYears } from '../../grades';
import { iconNoun, type IconName } from '../../scene/icons';
import { numberWord } from '../../scene/math';
import type { StepInput } from '../../scene/schema';
import type { BuiltinContext, BuiltinLesson } from './types';

export type Op = '+' | '-' | '×' | '÷';
export interface Sum { a: number; b: number; op: Op }

export function solve({ a, b, op }: Sum): { value: number; remainder: number } {
  if (op === '+') return { value: a + b, remainder: 0 };
  if (op === '-') return { value: a - b, remainder: 0 };
  if (op === '×') return { value: a * b, remainder: 0 };
  return { value: Math.floor(a / b), remainder: a % b };
}

const WORD: Record<Op, string> = { '+': 'plus', '-': 'minus', '×': 'times', '÷': 'divided by' };

/** Numbers are spoken as words for the youngest children. */
function spoken(value: number, context: BuiltinContext): string {
  return isEarlyYears(context.grade) ? numberWord(value) : String(value);
}

/** Whether this sum can be taught here without the AI teacher. */
export function canTeachSum({ a, b, op }: Sum): boolean {
  if (![a, b].every((n) => Number.isInteger(n) && n >= 0 && n <= 99999)) return false;
  if (op === '+' || op === '-') return true;
  if (op === '×') return (a <= 12 && b <= 12) || a * b <= 100000;
  return b === 0 || (a <= 60 && b <= 10);
}

function resultCheck(sum: Sum, value: number): StepInput['check'] {
  const options = [...new Set([value + 1, value, value > 0 ? value - 1 : value + 2])];
  const rotate = (sum.a + sum.b) % options.length;
  const ordered = [...options.slice(rotate), ...options.slice(0, rotate)].map(String);
  return {
    question: `What is ${sum.a} ${sum.op} ${sum.b}?`,
    choices: ordered,
    answerIndex: ordered.indexOf(String(value)),
    hint: 'Look at the picture on the board and count again.',
  };
}

function additionSteps(sum: Sum, context: BuiltinContext, prefix: string, object: IconName): StepInput[] {
  const { a, b } = sum;
  const total = a + b;
  const grade = GRADES[context.grade];
  const focus = { type: 'math' as const, a, b, op: '+' as const };
  const steps: StepInput[] = [];
  if (total <= grade.objectLimit) {
    const id = `${prefix}-set`;
    steps.push({
      say: `First we have ${spoken(a, context)} ${iconNoun(object, a)}.`,
      actions: [{ do: 'show', id, visual: { kind: 'objects', object, count: a } }],
      focus,
    });
    if (b > 0) {
      steps.push({
        say: `Now ${spoken(b, context)} more ${iconNoun(object, b)} come to join them.`,
        actions: [{ do: 'add', target: id, count: Math.min(b, 20) }],
        focus,
      });
    }
    steps.push({
      say: `Count them all together. There are ${spoken(total, context)}. Adding means putting groups together.`,
      actions: [{ do: 'highlight', target: id }],
      focus,
    });
    if (!isEarlyYears(context.grade) && total <= 28) {
      const line = `${prefix}-line`;
      steps.push({
        say: `On a number line, start at ${a} and jump ${b} ${b === 1 ? 'step' : 'steps'} forward. You land on ${total}.`,
        actions: [
          { do: 'show', id: line, visual: { kind: 'number_line', min: 0, max: Math.max(10, total + 2), step: 1 } },
          { do: 'jump', target: line, from: a, to: total },
        ],
        focus,
      });
    }
  } else {
    steps.push({
      say: 'These numbers are large, so we add them column by column, starting with the ones.',
      actions: [{ do: 'show', id: `${prefix}-column`, visual: { kind: 'column_math', a, b, op: '+' } }],
      focus,
    });
    steps.push({
      say: 'When a column makes ten or more, we carry one to the next column on the left.',
      actions: [{ do: 'highlight', target: `${prefix}-column` }],
      focus,
    });
  }
  steps.push({
    say: `So ${spoken(a, context)} plus ${spoken(b, context)} equals ${spoken(total, context)}.`,
    actions: [{ do: 'show', id: `${prefix}-equation`, visual: { kind: 'equation', expression: `${a} + ${b} = ${total}` } }],
    focus,
    check: resultCheck(sum, total),
  });
  return steps;
}

function subtractionSteps(sum: Sum, context: BuiltinContext, prefix: string, object: IconName): StepInput[] {
  const { a, b } = sum;
  const focus = { type: 'math' as const, a, b, op: '-' as const };
  if (b > a) {
    return [
      {
        say: `We have only ${spoken(a, context)}, and we want to take away ${spoken(b, context)}.`,
        actions: [{ do: 'show', id: `${prefix}-set`, visual: a <= 20 ? { kind: 'objects', object, count: a } : { kind: 'number', value: a, trace: false } }],
        focus,
      },
      {
        say: `${spoken(b, context)} is bigger than ${spoken(a, context)}, so there are not enough to take away. In class five and below, we take the smaller number from the bigger one.`,
        actions: [{ do: 'show', id: `${prefix}-compare`, visual: { kind: 'equation', expression: `${a} < ${b}` } }],
        focus,
      },
    ];
  }
  const left = a - b;
  const steps: StepInput[] = [];
  if (a <= GRADES[context.grade].objectLimit) {
    const id = `${prefix}-set`;
    steps.push({
      say: `We start with ${spoken(a, context)} ${iconNoun(object, a)}.`,
      actions: [{ do: 'show', id, visual: { kind: 'objects', object, count: a } }],
      focus,
    });
    if (b > 0) {
      steps.push({
        say: `Now we take away ${spoken(b, context)}. Watch them get crossed out.`,
        actions: [{ do: 'remove', target: id, count: b }],
        focus,
      });
    }
    steps.push({
      say: `Count the ones that are left. There are ${spoken(left, context)}. Subtracting means taking away.`,
      actions: [{ do: 'highlight', target: id }],
      focus,
    });
    if (!isEarlyYears(context.grade) && a <= 28) {
      const line = `${prefix}-line`;
      steps.push({
        say: `On a number line, start at ${a} and jump ${b} ${b === 1 ? 'step' : 'steps'} back. You land on ${left}.`,
        actions: [
          { do: 'show', id: line, visual: { kind: 'number_line', min: 0, max: Math.max(10, a + 2), step: 1 } },
          { do: 'jump', target: line, from: a, to: left },
        ],
        focus,
      });
    }
  } else {
    steps.push({
      say: 'We subtract column by column, starting with the ones.',
      actions: [{ do: 'show', id: `${prefix}-column`, visual: { kind: 'column_math', a, b, op: '-' } }],
      focus,
    });
    steps.push({
      say: 'If the top digit is too small, we borrow ten from the column on its left.',
      actions: [{ do: 'highlight', target: `${prefix}-column` }],
      focus,
    });
  }
  steps.push({
    say: `So ${spoken(a, context)} minus ${spoken(b, context)} equals ${spoken(left, context)}.`,
    actions: [{ do: 'show', id: `${prefix}-equation`, visual: { kind: 'equation', expression: `${a} - ${b} = ${left}` } }],
    focus,
    check: resultCheck(sum, left),
  });
  return steps;
}

function multiplicationSteps(sum: Sum, context: BuiltinContext, prefix: string, object: IconName): StepInput[] {
  const { a, b } = sum;
  const product = a * b;
  const focus = { type: 'math' as const, a, b, op: '×' as const };
  const steps: StepInput[] = [];
  if (a >= 1 && b >= 1 && a <= 12 && b <= 12) {
    steps.push({
      say: `${a} times ${b} means ${a} ${a === 1 ? 'row' : 'rows'}, with ${b} in each row.`,
      actions: [{ do: 'show', id: `${prefix}-array`, visual: { kind: 'array', rows: a, cols: b, object: a * b <= 40 ? object : 'dot' } }],
      focus,
    });
    if (a >= 2 && a <= 6) {
      const repeated = Array(a).fill(b).join(' + ');
      steps.push({
        say: `It is the same as adding ${b} again and again, ${a} times.`,
        actions: [{ do: 'show', id: `${prefix}-repeat`, visual: { kind: 'equation', expression: `${repeated} = ${product}` } }],
        focus,
      });
    }
  } else if (a === 0 || b === 0) {
    steps.push({
      say: 'When one of the numbers is zero, we have no groups, or empty groups. So the answer is zero.',
      actions: [{ do: 'show', id: `${prefix}-zero`, visual: { kind: 'objects', object, count: 0, label: 'nothing to count' } }],
      focus,
    });
  } else {
    steps.push({
      say: 'We multiply place by place, then add the parts together.',
      actions: [{ do: 'show', id: `${prefix}-column`, visual: { kind: 'column_math', a, b, op: '×' } }],
      focus,
    });
  }
  steps.push({
    say: `So ${a} times ${b} equals ${product}.`,
    actions: [{ do: 'show', id: `${prefix}-equation`, visual: { kind: 'equation', expression: `${a} × ${b} = ${product}` } }],
    focus,
    check: resultCheck(sum, product),
  });
  return steps;
}

function divisionSteps(sum: Sum, context: BuiltinContext, prefix: string, object: IconName): StepInput[] {
  const { a, b } = sum;
  const focus = { type: 'math' as const, a, b, op: '÷' as const };
  if (b === 0) {
    return [{
      say: 'We cannot share things into zero groups. There is nobody to give them to. So we never divide by zero.',
      actions: [{ do: 'show', id: `${prefix}-none`, visual: { kind: 'objects', object, count: Math.min(a, 20), label: 'no groups to share into' } }],
      focus,
    }];
  }
  const { value, remainder } = solve(sum);
  const steps: StepInput[] = [
    {
      say: `We have ${a} ${iconNoun(object, a)}, and we want to share them equally into ${b} ${b === 1 ? 'group' : 'groups'}.`,
      actions: [{ do: 'show', id: `${prefix}-share`, visual: { kind: 'sharing', total: Math.max(a, 1), groups: b, object } }],
      focus,
    },
    {
      say: remainder === 0
        ? `We give one to each group, again and again. Each group gets ${value}.`
        : `We give one to each group, again and again. Each group gets ${value}, and ${remainder} ${remainder === 1 ? 'is' : 'are'} left over.`,
      actions: [{ do: 'highlight', target: `${prefix}-share` }],
      focus,
    },
  ];
  steps.push({
    say: remainder === 0 ? `So ${a} divided by ${b} equals ${value}.` : `So ${a} divided by ${b} is ${value} remainder ${remainder}.`,
    actions: [{
      do: 'show',
      id: `${prefix}-equation`,
      visual: { kind: 'equation', expression: remainder === 0 ? `${a} ÷ ${b} = ${value}` : `${a} = ${b} × ${value} + ${remainder}` },
    }],
    focus,
    check: remainder === 0 ? resultCheck(sum, value) : undefined,
  });
  return steps;
}

export function sumSteps(sum: Sum, context: BuiltinContext, prefix = 'sum', object: IconName = 'apple'): StepInput[] {
  const build = { '+': additionSteps, '-': subtractionSteps, '×': multiplicationSteps, '÷': divisionSteps }[sum.op];
  return build(sum, context, prefix, object);
}

/** Answers a question about one calculation, including a wrong answer the child proposes. */
export function sumDoubt(sum: Sum, context: BuiltinContext, claimed?: number): BuiltinLesson {
  const { value, remainder } = solve(sum);
  const expression = `${sum.a} ${sum.op} ${sum.b}`;
  const defined = !(sum.op === '÷' && sum.b === 0) && !(sum.op === '-' && sum.b > sum.a);
  const intro: StepInput[] = [];
  if (claimed !== undefined && defined && remainder === 0) {
    intro.push(claimed === value
      ? { say: `Yes, you are right. ${sum.a} ${WORD[sum.op]} ${sum.b} equals ${value}. Let us see why.`, actions: [{ do: 'show', id: 'claim', visual: { kind: 'equation', expression: `${expression} = ${value}` } }] }
      : {
        say: `Good try. Let us check it together, because ${claimed} is not the answer to this one.`,
        actions: [{ do: 'show', id: 'claim', visual: { kind: 'equation', expression: `${expression} ≠ ${claimed}` } }],
      });
  } else {
    // Something goes on the board at once, before the first sentence is finished.
    intro.push({ say: `Good question. Let us find out about ${sum.a} ${WORD[sum.op]} ${sum.b}.`, actions: [{ do: 'show', id: 'question', visual: { kind: 'equation', expression: `${expression} = ?` } }] });
  }
  return { title: `Why ${expression}${defined && remainder === 0 ? ` is ${value}` : ''}`, steps: [...intro, ...sumSteps(sum, context, 'doubt', 'mango')] };
}

/** A second explanation of the current sum using a different picture. */
export function sumAgain(sum: Sum, context: BuiltinContext): BuiltinLesson {
  const { value } = solve(sum);
  const small = (sum.op === '+' && value <= 28) || (sum.op === '-' && sum.b <= sum.a && sum.a <= 28);
  if (small) {
    return {
      title: 'Another way to see it',
      steps: [
        {
          say: `Let us look at it another way, with a number line. We start at ${sum.a}.`,
          actions: [{ do: 'show', id: 'again-line', visual: { kind: 'number_line', min: 0, max: Math.max(10, Math.max(sum.a, value) + 2), step: 1 } }],
          focus: { type: 'math', ...sum },
        },
        {
          say: `${sum.op === '+' ? 'Plus means hop forward' : 'Minus means hop back'}. We hop ${sum.b} ${sum.b === 1 ? 'time' : 'times'}.`,
          actions: [{ do: 'jump', target: 'again-line', from: sum.a, to: value }],
          focus: { type: 'math', ...sum },
        },
        {
          say: `We land on ${value}. So ${sum.a} ${WORD[sum.op]} ${sum.b} equals ${value}.`,
          actions: [{ do: 'show', id: 'again-equation', visual: { kind: 'equation', expression: `${sum.a} ${sum.op} ${sum.b} = ${value}` } }],
          focus: { type: 'math', ...sum },
        },
      ],
    };
  }
  return { title: 'Let us see it again', steps: sumSteps(sum, context, 'again', 'star') };
}

const EXAMPLES: Record<Op, Record<'early' | 'junior' | 'senior', [number, number][]>> = {
  '+': { early: [[2, 1], [3, 2]], junior: [[4, 3], [8, 5]], senior: [[247, 185], [1368, 957]] },
  '-': { early: [[3, 1], [5, 2]], junior: [[9, 4], [15, 6]], senior: [[452, 178], [3004, 1267]] },
  '×': { early: [[2, 2], [2, 3]], junior: [[3, 4], [5, 6]], senior: [[7, 8], [24, 13]] },
  '÷': { early: [[4, 2], [6, 2]], junior: [[12, 3], [17, 5]], senior: [[42, 6], [58, 7]] },
};

const OPERATION: Record<Op, { title: string; early: string; older: string }> = {
  '+': { title: 'Addition', early: 'Adding means putting things together.', older: 'Addition joins two or more amounts to find the total.' },
  '-': { title: 'Subtraction', early: 'Taking away means some things go.', older: 'Subtraction finds what is left, or how much bigger one amount is than another.' },
  '×': { title: 'Multiplication', early: 'Multiplying means making equal groups.', older: 'Multiplication is a quick way to add equal groups.' },
  '÷': { title: 'Division', early: 'Dividing means sharing fairly.', older: 'Division splits an amount into equal groups, and may leave a remainder.' },
};

export function operationLesson(op: Op, context: BuiltinContext): BuiltinLesson {
  const band = isEarlyYears(context.grade) ? 'early' : ['c1', 'c2'].includes(context.grade) ? 'junior' : 'senior';
  const meaning = OPERATION[op];
  const steps: StepInput[] = [{
    say: `Today we will learn ${meaning.title.toLowerCase()}. ${band === 'early' ? meaning.early : meaning.older}`,
    actions: [{ do: 'show', id: 'title', visual: { kind: 'note', text: meaning.title, style: 'heading' } }],
  }];
  const objects: IconName[] = ['apple', 'balloon'];
  EXAMPLES[op][band].forEach(([a, b], index) => {
    steps.push({ say: index === 0 ? 'Here is our first example.' : 'Now let us try another one.', actions: [] });
    steps.push(...sumSteps({ a, b, op }, context, `ex${index + 1}`, objects[index]));
  });
  steps.push({ say: `Well done! You practised ${meaning.title.toLowerCase()}. Ask me any sum you like.`, actions: [] });
  return { title: meaning.title, steps };
}

export function timesTable(n: number, context: BuiltinContext): BuiltinLesson {
  const steps: StepInput[] = [{
    say: `Let us learn the table of ${n}. Each line adds one more group of ${n}.`,
    actions: [{ do: 'show', id: 'title', visual: { kind: 'note', text: `Table of ${n}`, style: 'heading' } }],
  }];
  for (let i = 1; i <= 10; i++) {
    const step: StepInput = {
      say: `${n} times ${i} equals ${n * i}.`,
      actions: [{ do: 'show', id: `t${i}`, visual: { kind: 'equation', expression: `${n} × ${i} = ${n * i}` } }],
      focus: { type: 'math', a: n, b: i, op: '×' },
    };
    if (i === 3 && n <= 12) step.actions!.push({ do: 'show', id: 'array', visual: { kind: 'array', rows: 3, cols: n, object: 'dot' } });
    if (i === 5 || i === 10) step.check = resultCheck({ a: n, b: i, op: '×' }, n * i);
    steps.push(step);
  }
  void context;
  steps.push({ say: `That is the whole table of ${n}. Say it once more by yourself.`, actions: [] });
  return { title: `Table of ${n}`, steps };
}
