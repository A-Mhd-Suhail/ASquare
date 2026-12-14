'use client';

import { forwardRef, useRef, useState } from 'react';
import { sendReport } from '@/lib/client/report';
import { rightAnswer, type Answer, type Question } from '@/lib/tests/types';
import { shownAs } from './testFlow';
import { Icon } from '@/components/ui/Icon';
import { AirAnswer } from './AirAnswer';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

interface Props {
  question: Question;
  index: number;
  selected: string;
  onSelect(value: string): void;
  /** Enter in the written box. */
  onEnter(): void;
  /** Set once the answer has been checked: the options turn into a read-only review. */
  answer?: Answer;
  teacherText?: string;
  /** Moves to the next question; the button is locked by the runner. */
  onContinue?: () => void;
  last: boolean;
  onRead?: () => void;
  studentRef: string;
}

/** The one question on screen, its choices or answer box, and (after Next) what the teacher says about it. */
export const TestQuestion = forwardRef<HTMLDivElement, Props>(function TestQuestion({ question: q, index, selected, onSelect, onEnter, answer, teacherText, onContinue, last, onRead, studentRef }, ref) {
  const group = useRef<HTMLDivElement>(null);
  const checked = Boolean(answer);
  const shown = answer ? shownAs(answer) : undefined;
  const right = rightAnswer(q);

  // Keyed by question, so the next one starts unreported.
  const [report, setReport] = useState<{ id: string; text: string } | null>(null);
  async function flag() {
    const sent = await sendReport({ title: `Test question: ${q.topic}`, question: q.prompt, answer: [...(q.choices ?? []), q.answer ?? '', q.explanation].filter(Boolean).join(' | ') || q.prompt });
    setReport({ id: q.id, text: sent ? 'Reported to the Nebula team.' : 'The report could not be sent. Please try again.' });
  }

  function onKey(event: React.KeyboardEvent) {
    const choices = q.choices ?? [];
    const step = ['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 0;
    if (!step || checked) return;
    event.preventDefault();
    const at = choices.indexOf(selected);
    const next = (at < 0 ? (step > 0 ? 0 : choices.length - 1) : (at + step + choices.length) % choices.length);
    onSelect(choices[next]);
    group.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  }

  return (
    <div ref={ref} className="panel space-y-5 !p-5 sm:!p-7" data-testid="question" data-anchor="question-panel" data-index={index} data-question-id={q.id}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="tag">{q.topic}{q.page ? `, page ${q.page}` : ''}</span>
        {onRead && !checked && <button type="button" className="btn btn-quiet !min-h-11 !px-3 !py-1 text-sm" onClick={onRead}>Read the question</button>}
      </div>
      <h2 id={`prompt-${q.id}`} tabIndex={-1} className="font-display text-2xl font-bold leading-snug text-ink outline-none sm:text-3xl" data-testid="prompt">{q.prompt}</h2>

      {q.type === 'choice' ? (
        <div ref={group} role="radiogroup" aria-labelledby={`prompt-${q.id}`} onKeyDown={onKey} className="grid gap-3 sm:grid-cols-2">
          {(q.choices ?? []).map((choice, i) => {
            const on = selected === choice;
            const isRight = checked && choice === right;
            const isYours = checked && on;
            const stateClass = isRight ? 'border-leaf bg-green-50' : isYours ? 'border-danger bg-red-50' : on ? 'border-pen bg-marigold-soft' : 'border-line-strong bg-surface hover:border-pen';
            return (
              <button
                key={choice} type="button" role="radio" aria-checked={on} data-testid="option" data-right={isRight || undefined} data-anchor={isRight ? 'correct-answer' : on && !checked ? 'selected-answer' : undefined}
                tabIndex={on || (!selected && i === 0) ? 0 : -1} disabled={checked} onClick={() => onSelect(choice)}
                className={`flex min-h-16 w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-lg font-semibold transition-[border-color,background-color,transform] disabled:cursor-default active:scale-[0.99] motion-reduce:active:scale-100 ${stateClass}`}
              >
                <span aria-hidden="true" className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg font-display text-lg font-bold transition-colors ${on ? 'bg-pen text-white' : 'bg-paper text-ink'}`}>{LETTERS[i]}</span>
                <span className="min-w-0 flex-1 break-words">{choice}</span>
                {isRight && <span className="shrink-0 text-sm font-bold text-leaf"><Icon name="check" size={16} className="mr-1" />Right answer</span>}
                {isYours && !isRight && <span className="shrink-0 text-sm font-bold text-danger"><Icon name="cross" size={16} className="mr-1" />Your answer</span>}
                {isYours && isRight && <span className="sr-only">Your answer</span>}
              </button>
            );
          })}
        </div>
      ) : (
        <div>
          <label htmlFor={`answer-${q.id}`} className="font-bold text-ink">Your answer</label>
          {/* The writing button sits beside the box, so Next does not move: a double click must not reach Continue. */}
          <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            id={`answer-${q.id}`} data-anchor={!checked && selected ? 'selected-answer' : undefined} className="field !w-auto min-w-0 flex-1 !text-xl" value={checked ? answer!.given : selected} maxLength={400} autoComplete="off" disabled={checked}
            onChange={(e) => onSelect(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onEnter(); } }}
          />
          {!checked && <AirAnswer studentRef={studentRef} expected={q.answer ?? ''} question={q.prompt} onRead={onSelect} />}
          </div>
        </div>
      )}

      {answer && shown && (
        <div role="status" data-testid="feedback" data-verdict={shown} data-anchor={shown === 'correct' ? 'correct-answer-feedback' : shown === 'wrong' ? 'incorrect-answer-feedback' : 'other-answer-feedback'} className={`space-y-2 rounded-xl border-2 p-4 ${shown === 'correct' ? 'border-leaf bg-green-50' : shown === 'wrong' ? 'border-danger bg-red-50' : 'border-marigold bg-marigold-soft'}`}>
          <p className="font-display text-xl font-bold">
            {shown === 'correct' && <span className="text-leaf"><Icon name="check" className="mr-1.5" />Correct!</span>}
            {shown === 'wrong' && <span className="text-danger"><Icon name="cross" className="mr-1.5" />Not quite</span>}
            {shown === 'skipped' && <span><Icon name="dash" className="mr-1.5" />Skipped</span>}
            {shown === 'pending' && <span><Icon name="help" className="mr-1.5" />Saved to be checked</span>}
          </p>
          {teacherText && <p aria-hidden="true" className="text-ink">{teacherText}</p>}
          {(shown === 'wrong' || shown === 'skipped') && (
            <>
              <p>The right answer is <strong data-testid="right-answer">{right}</strong></p>
              <p className="text-soft">{q.explanation}</p>
            </>
          )}
          {shown === 'correct' && q.explanation && <p className="text-soft">{q.explanation}</p>}
          <button type="button" className="btn btn-sun mt-1 !px-6" data-testid="continue" onClick={onContinue}>{last ? 'See my results' : 'Next question'}</button>
        </div>
      )}
      <p className="text-right text-sm text-soft">
        {report?.id === q.id ? <span role="status">{report.text} </span> : null}
        {(report?.id !== q.id || report.text.startsWith('The report could not')) && <button type="button" className="link" data-testid="report-question" onClick={() => void flag()}>Report this question</button>}
      </p>
    </div>
  );
});
