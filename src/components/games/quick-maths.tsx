'use client';

import { useState } from 'react';
import type { GameProps } from './types';
import { QUESTION_COUNT, isWon, makeQuiz, scoreFor, type MathQuestion } from '@/lib/games/quick-maths';

interface QuizState {
  questions: MathQuestion[];
  index: number;
  right: number;
  picked: number | null;
  done: boolean;
}

function startQuiz(level: GameProps['level']): QuizState {
  return { questions: makeQuiz(level, Math.random), index: 0, right: 0, picked: null, done: false };
}

export default function QuickMaths({ level, onFinish }: GameProps) {
  const [quiz, setQuiz] = useState<QuizState>(() => startQuiz(level));
  const { questions, index, right, picked, done } = quiz;
  const question = questions[index];
  const answered = picked !== null;
  const isLast = index === QUESTION_COUNT - 1;

  function choose(choice: number) {
    if (answered || done) return;
    const correct = choice === question.answer;
    setQuiz({ ...quiz, picked: choice, right: correct ? right + 1 : right });
  }

  function next() {
    if (!answered || done) return;
    if (!isLast) {
      setQuiz({ ...quiz, index: index + 1, picked: null });
      return;
    }
    setQuiz({ ...quiz, done: true });
    onFinish({ won: isWon(right), score: scoreFor(right) });
  }

  let message = `Question ${index + 1} of ${QUESTION_COUNT}. Right so far: ${right}.`;
  if (answered) {
    message = picked === question.answer ? 'Correct!' : `Not quite. The answer is ${question.answer}.`;
  }

  return (
    <div className="game">
      <p>Ten questions, four choices each. Pick the right answer, then press Next.</p>
      <div className="game-bar">
        <span>
          Question {index + 1} of {QUESTION_COUNT}
        </span>
        <span>Right: {right}</span>
      </div>
      <p className="game-bar" style={{ fontSize: 'clamp(1.6rem, 9vw, 2.4rem)' }} aria-label={`What is ${question.prompt}?`}>
        {question.prompt} = ?
      </p>
      <div className="game-board" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        {question.choices.map((choice) => {
          const isPicked = picked === choice;
          return (
            <button
              key={choice}
              type="button"
              className="game-tile"
              style={{ aspectRatio: 'auto', minHeight: '3.75rem' }}
              aria-label={`Answer ${choice}`}
              data-good={answered && choice === question.answer}
              data-bad={isPicked && choice !== question.answer}
              data-on={isPicked && choice === question.answer}
              onClick={() => choose(choice)}
            >
              {choice}
            </button>
          );
        })}
      </div>
      <div className="game-keys">
        <button type="button" className="btn btn-primary" onClick={next} disabled={!answered || done}>
          {isLast ? 'See result' : 'Next question'}
        </button>
      </div>
      <p role="status">{message}</p>
    </div>
  );
}
