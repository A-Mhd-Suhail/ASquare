'use client';

import { useState, type ReactNode } from 'react';
import { TestCompanion } from '../tests/TestCompanion';
import type { WorkTeacher } from './useWorkTeacher';

/**
 * The student's own teacher, beside the work, with a speech bubble and the answer box:
 * type it, or say it. "children" is what else belongs with the teacher (a doubt box, buttons).
 */
export function TeacherPanel({ teacher, asking, onAnswer, onSkip, children }: { teacher: WorkTeacher; asking: boolean; onAnswer(text: string): void; onSkip?(): void; children?: ReactNode }) {
  const [typed, setTyped] = useState('');
  const submit = () => { if (typed.trim()) { onAnswer(typed.trim()); setTyped(''); } };
  return (
    <div className="space-y-3" data-testid="teacher-panel" data-phase={teacher.flow.phase}>
      <TestCompanion id={teacher.character} state={teacher.mood} line={teacher.line || '…'} talking={teacher.talking} pointKey={`${teacher.focus?.id ?? 'none'}:${teacher.flow.phase}`}
        pointTarget={() => (teacher.focus ? document.querySelector('[data-testid="mark-target"]') : null)} />
      {asking && (
        <form className="panel space-y-2" onSubmit={(e) => { e.preventDefault(); submit(); }} data-testid="teacher-answer">
          <label className="block font-bold">{teacher.t.typeHere}
            <input className="field mt-1 block w-full !text-xl" value={typed} maxLength={80} autoComplete="off" inputMode="text" onChange={(e) => setTyped(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary" disabled={!typed.trim()}>Answer</button>
            <button type="button" className="btn btn-quiet" aria-pressed={teacher.listening} onClick={() => (teacher.listening ? teacher.stopListening() : teacher.listen((text) => onAnswer(text)))}>
              {teacher.listening ? 'Stop listening' : teacher.t.speak}
            </button>
            {onSkip && <button type="button" className="btn btn-quiet" onClick={onSkip}>Show me how</button>}
          </div>
          {teacher.listening && <p className="status" data-tone="live" role="status">{teacher.heard || 'Listening…'}</p>}
          {teacher.micProblem && <p className="notice" data-tone="info" role="status">{teacher.micProblem}</p>}
        </form>
      )}
      {children}
    </div>
  );
}
