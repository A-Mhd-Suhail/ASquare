'use client';

import { useState } from 'react';
import { AirPad } from '@/components/hands/AirPad';
import { readOnDevice, readWithAI } from '@/lib/airwrite/read';
import type { Stroke } from '@/lib/airwrite/recognise';
import { useServerStatus } from '@/lib/client/status';

/**
 * Writing a test answer by hand in the page. What is read goes into the answer box, where the
 * student can put it right; pressing Next then checks it like any typed answer.
 */
export function AirAnswer({ studentRef, expected, question, onRead }: { studentRef: string; expected: string; question?: string; onRead(text: string): void }) {
  const { status } = useServerStatus();
  const [open, setOpen] = useState(false);
  const [useAI, setUseAI] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  const words = /\p{L}/u.test(expected);

  async function check(strokes: Stroke[]) {
    setSaid('');
    let text: string;
    if (useAI) {
      setBusy(true);
      const found = await readWithAI(strokes, studentRef);
      setBusy(false);
      if ('problem' in found) return setSaid(found.problem);
      text = found.lines.map((l) => l.text).join(' ').trim();
    } else text = readOnDevice(strokes).map((l) => l.text).join(' ').trim();
    if (!text || (!useAI && /^[?\s]+$/.test(text))) return setSaid('I could not read that. Write bigger and try again, or type it.');
    // "4 5" written apart is one number.
    onRead(/^[\d\s.]+$/.test(text) ? text.replace(/\s+/g, '') : text);
    setSaid(`I read “${text}”. If that is not what you wrote, change it in the box. Then press Next.`);
  }

  if (!open) return <button type="button" className="btn btn-quiet" data-testid="air-answer" onClick={() => setOpen(true)}>Write it by hand</button>;
  return (
    <div className="basis-full space-y-2">
      {words && !useAI && <p className="notice" data-tone="info">This device reads numbers only. For words, {status?.vision ? 'tick the AI reader below or type your answer.' : 'type your answer.'}</p>}
      {status?.vision && <label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[var(--pen)]" checked={useAI} onChange={(e) => setUseAI(e.target.checked)} /> Use the AI reader (a picture of the writing goes to Groq; a parent must allow it)</label>}
      <AirPad busy={busy} question={question} checkLabel="Read my answer" onCheck={(s) => void check(s)} />
      {said && <p role="status" className="font-bold" data-testid="air-read">{said}</p>}
      <button type="button" className="link" onClick={() => setOpen(false)}>Close the writing board</button>
    </div>
  );
}
