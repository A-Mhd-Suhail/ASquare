import { isEarlyYears } from '../../grades';
import { LETTER_WORDS } from './letters-data';
import type { BuiltinContext, BuiltinLesson } from './types';
import type { StepInput } from '../../scene/schema';

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const article = (word: string) => (/^[aeiou]|^x-ray/i.test(word) ? 'an' : 'a');

function letterSteps(letter: string, index: number, context: BuiltinContext, withCheck: boolean): StepInput[] {
  const entry = LETTER_WORDS[letter];
  const lower = letter.toLowerCase();
  const early = isEarlyYears(context.grade);
  const steps: StepInput[] = [
    {
      say: `This is the letter ${letter}. Watch how we write big ${letter}, and small ${lower}.`,
      actions: [{ do: 'show', id: `letter-${letter}`, visual: { kind: 'letter', letter, case: 'both', trace: true } }],
      focus: { type: 'letter', letter },
    },
    {
      say: `${letter} says ${entry.sound}. ${letter} is for ${entry.word}. Say it with me: ${entry.word}.`,
      actions: [{ do: 'show', id: `word-${letter}`, visual: { kind: 'word_picture', word: entry.word, icon: entry.icon } }],
      focus: { type: 'letter', letter },
    },
  ];
  if (!early) {
    steps.push({
      say: `Here is one more. ${entry.second.word} goes with the letter ${letter}.`,
      actions: [{ do: 'show', id: `word2-${letter}`, visual: { kind: 'word_picture', word: entry.second.word, icon: entry.second.icon } }],
      focus: { type: 'letter', letter },
    });
  }
  if (withCheck) {
    const others = ALPHABET.filter((l) => l !== letter);
    const choices = [others[(index * 7 + 3) % others.length], letter, others[(index * 11 + 9) % others.length]];
    const unique = [...new Set(choices)];
    steps[steps.length - 1].check = {
      question: `Which letter does ${entry.word} start with?`,
      choices: unique,
      answerIndex: unique.indexOf(letter),
      hint: `Say ${entry.word} slowly. Listen to the very first sound.`,
    };
  }
  return steps;
}

export function alphabetLesson(letters: string[], context: BuiltinContext): BuiltinLesson {
  const list = letters.map((l) => l.toUpperCase()).filter((l) => LETTER_WORDS[l]);
  const name = list.length === 1 ? `Letter ${list[0]}` : list.length > 4 ? `Letters ${list[0]} to ${list[list.length - 1]}` : `Letters ${list.join(', ')}`;
  const steps: StepInput[] = [{
    say: list.length === 1 ? `Hello! Today we will learn the letter ${list[0]}.` : `Hello! Today we will learn ${list.length} letters. Look at the board.`,
    actions: [{ do: 'show', id: 'title', visual: { kind: 'note', text: name, style: 'heading' } }],
  }];
  list.forEach((letter, index) => {
    // One question every third letter, and one at the end, keeps it interactive without tiring.
    const ask = index === list.length - 1 || index % 3 === 2;
    steps.push(...letterSteps(letter, index, context, ask));
  });
  steps.push({
    say: `Well done! Today you learned ${list.length > 8 ? `the letters ${list[0]} to ${list[list.length - 1]}` : list.join(', ')}. You can ask me about any of them again.`,
    actions: [{ do: 'show', id: 'recap', visual: { kind: 'note', text: list.length > 12 ? `${list.length} letters: ${list[0]} to ${list[list.length - 1]}` : list.map((l) => `${l}${l.toLowerCase()}`).join('   '), style: 'note' } }],
  });
  return { title: name, steps };
}

/** A different way into one letter, used when the child asks again. */
export function letterAgain(letter: string): BuiltinLesson {
  const entry = LETTER_WORDS[letter];
  return {
    title: `Letter ${letter} again`,
    steps: [
      {
        say: `Let us try ${letter} once more, slowly. Draw it in the air with your finger.`,
        actions: [{ do: 'show', id: 'again-letter', visual: { kind: 'letter', letter, case: 'upper', trace: true } }],
        focus: { type: 'letter', letter },
      },
      {
        say: `Listen. ${entry.sound}. ${entry.word} and ${entry.second.word} both go with ${letter}.`,
        actions: [{ do: 'show', id: 'again-words', visual: { kind: 'icon_row', items: [{ icon: entry.icon, label: entry.word }, { icon: entry.second.icon, label: entry.second.word }] } }],
        focus: { type: 'letter', letter },
      },
      {
        say: `Can you think of something at ${article(entry.word)} ${entry.word === 'x-ray' ? 'doctor' : 'home'} that starts with ${letter}? Tell a grown-up.`,
        actions: [{ do: 'highlight', target: 'again-letter' }],
      },
    ],
  };
}
