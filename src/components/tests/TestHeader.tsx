'use client';

import type { Answer, Paper } from '@/lib/tests/types';
import { SHOWN_MARK, shownAs, type Phase } from './testFlow';
import { Icon } from '@/components/ui/Icon';

/** Title, "Question 3 of 6", a progress bar, one marker per question, the sound switch and Leave. */
export function TestHeader({ paper, index, answers, phase, sound, onSound, onLeave, disabled }: {
  paper: Paper; index: number; answers: Answer[]; phase: Phase; sound: boolean; onSound(on: boolean): void; onLeave(): void; disabled: boolean;
}) {
  const total = paper.questions.length;
  const answered = answers.length;
  return (
    <header className="panel space-y-3 !p-4 sm:!p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="min-w-0 flex-[1_1_12rem] font-display text-xl font-bold sm:text-2xl">{paper.title}</h1>
        <button type="button" className="btn btn-quiet" aria-pressed={sound} onClick={() => onSound(!sound)} data-testid="sound-toggle">
          Sound <span className="tag !bg-marigold-soft !text-ink">{sound ? 'on' : 'off'}</span>
        </button>
        <button type="button" className="btn btn-quiet" onClick={onLeave} disabled={disabled}>Leave test</button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <p className="font-bold" data-testid="question-count">{phase === 'intro' ? `${total} ${total === 1 ? 'question' : 'questions'}` : `Question ${Math.min(index + 1, total)} of ${total}`}</p>
        <div role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answered} className="meter min-w-24 flex-1">
          <div className="h-full rounded-full bg-pen transition-[width] motion-reduce:transition-none" style={{ width: `${(answered / total) * 100}%` }} />
        </div>
      </div>
      <ol className="flex flex-wrap gap-1.5" aria-label="Your questions">
        {paper.questions.map((q, i) => {
          const done = answers[i] ? SHOWN_MARK[shownAs(answers[i])] : undefined;
          const current = phase !== 'intro' && i === index;
          return (
            <li key={q.id} aria-current={current ? 'step' : undefined} data-testid="step" data-step={done ? shownAs(answers[i]) : 'todo'} className={`grid h-9 min-w-9 place-items-center rounded-lg border-2 px-1 text-sm font-bold ${current ? 'border-pen bg-marigold-soft' : 'border-line bg-surface'}`}>
              <span aria-hidden="true">{done ? <Icon name={done.icon} size={16} /> : current ? i + 1 : ''}</span>
              <span className="sr-only">Question {i + 1}: {done ? done.text : current ? 'now' : 'not yet'}</span>
            </li>
          );
        })}
      </ol>
    </header>
  );
}
