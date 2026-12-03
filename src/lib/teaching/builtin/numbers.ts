import { isEarlyYears } from '../../grades';
import { iconNoun, type IconName } from '../../scene/icons';
import { numberWord } from '../../scene/math';
import type { StepInput } from '../../scene/schema';
import type { BuiltinContext, BuiltinLesson } from './types';

const COUNTERS: IconName[] = ['apple', 'star', 'ball', 'flower', 'fish', 'mango', 'balloon', 'butterfly', 'leaf', 'duck'];
const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export function countingLesson(from: number, to: number, context: BuiltinContext): BuiltinLesson {
  const low = Math.max(0, Math.min(from, to));
  const high = Math.min(Math.max(from, to), low + 29);
  const title = low === high ? `The number ${low}` : `Numbers ${low} to ${high}`;
  const steps: StepInput[] = [{
    say: low === high ? `Let us meet the number ${numberWord(low)}.` : `Let us count from ${numberWord(low)} to ${numberWord(high)}. Count with me!`,
    actions: [{ do: 'show', id: 'title', visual: { kind: 'note', text: title, style: 'heading' } }],
  }];
  const trace = isEarlyYears(context.grade) || context.grade === 'c1';
  for (let value = low; value <= high; value++) {
    const object = COUNTERS[value % COUNTERS.length];
    const step: StepInput = {
      say: value === 0
        ? 'Zero. Zero means there is nothing here to count.'
        : `${cap(numberWord(value))}. ${cap(numberWord(value))} ${iconNoun(object, value)}.`,
      actions: [
        { do: 'show', id: `n${value}`, visual: { kind: 'number', value, word: numberWord(value), trace: trace && value <= 20 } },
        { do: 'show', id: `o${value}`, visual: { kind: 'objects', object, count: value } },
      ],
      focus: { type: 'number', value },
    };
    const position = value - low;
    const isCheck = value > 1 && (position % 5 === 4 || (value === high && high - low >= 2));
    if (isCheck) {
      const choices = [value - 1, value, value + 1].map(String);
      const rotate = value % 3;
      const ordered = [...choices.slice(rotate), ...choices.slice(0, rotate)];
      step.check = {
        question: `How many ${iconNoun(object, 2)} are there?`,
        choices: ordered,
        answerIndex: ordered.indexOf(String(value)),
        hint: 'Touch each picture once and count out loud.',
      };
    }
    steps.push(step);
  }
  if (high > low && high <= 30) {
    steps.push({
      // Said in order, so the teacher can walk the line number by number as each one is spoken.
      say: `Here are all our numbers in a line${high - low >= 2 && high - low <= 9 ? `: ${Array.from({ length: high - low + 1 }, (_, i) => numberWord(low + i)).join(', ')}` : ''}. Each step to the right is one more.`,
      actions: [{ do: 'show', id: 'line', visual: { kind: 'number_line', min: low, max: high, step: 1 } }],
    });
  }
  steps.push({ say: 'Great counting! Ask me about any number you like.', actions: [] });
  return { title, steps };
}

export function numberAgain(value: number): BuiltinLesson {
  const safe = Math.min(value, 20);
  return {
    title: `The number ${value} again`,
    steps: [
      {
        say: `Let us count ${numberWord(safe)} slowly, one picture at a time.`,
        actions: [{ do: 'show', id: 'again-objects', visual: { kind: 'objects', object: 'star', count: safe } }],
        focus: { type: 'number', value },
      },
      {
        say: safe > 0 ? `${cap(numberWord(safe))} comes just after ${numberWord(safe - 1)}.` : 'Zero comes before one.',
        actions: [
          { do: 'show', id: 'again-line', visual: { kind: 'number_line', min: Math.max(0, safe - 5), max: Math.max(0, safe - 5) + 10, step: 1 } },
          { do: 'jump', target: 'again-line', from: Math.max(0, safe - 1), to: Math.max(safe, 1) },
        ],
        focus: { type: 'number', value },
      },
    ],
  };
}
