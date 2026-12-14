'use client';

import type { Evaluation } from '@/lib/handwriting/schema';
import { sign } from '@/lib/handwriting/teaching';

/**
 * The chalkboard of Live Test: the question the student is solving, and their working as it is
 * read from the paper. A confirmed wrong step is ringed in red where they can see it on the
 * computer, even when its place on the paper is not known.
 */
export function QuestionBoard({ question, evaluation, confirmed, mistakeHere, shouldBe, onNew, title = 'Solve this on your paper' }: { question: string; evaluation: Evaluation | null; confirmed: string[]; mistakeHere: string; shouldBe: string; onNew?(): void; title?: string }) {
  const wrong = new Set(evaluation?.mistakes.filter((m) => confirmed.includes(m.id)).map((m) => m.stepId));
  return (
    <section className="chalkboard" aria-label="The board" data-testid="question-board">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-chalk-yellow">{title}</h2>
        {onNew && <button type="button" className="chalk-button" onClick={onNew}>New question</button>}
      </div>
      <p className="chalk-question" data-testid="board-question">{question ? `${question.replace(/[+\-×÷]/g, (op) => sign(op))} = ?` : 'Press New question.'}</p>
      {evaluation && evaluation.steps.length > 0 && (
        <ol className="space-y-3" aria-live="polite" aria-label="Your working">
          {evaluation.steps.map((s) => {
            const bad = wrong.has(s.id);
            const fix = bad ? evaluation.mistakes.find((m) => m.stepId === s.id)?.correction : '';
            const good = s.status === 'correct' || s.status === 'alternate';
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1" data-testid="board-line" data-verdict={bad ? 'wrong' : good ? 'correct' : 'plain'}>
                <span className={`chalk-step${bad ? ' chalk-ring' : ''}`}>{s.text}</span>
                {good && <span className="font-bold text-chalk-green" aria-label="Right">✓</span>}
                {bad && <span className="chalk-wrong" role="alert" data-testid="board-mistake">{mistakeHere}</span>}
                {fix && <span className="basis-full text-xl font-bold text-chalk-green" data-testid="board-fix">{shouldBe}: {fix}</span>}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
