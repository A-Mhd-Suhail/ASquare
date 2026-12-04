'use client';

import { useRef, useState } from 'react';
import { authHeaders } from '@/lib/client/supabase';
import { Icon } from '@/components/ui/Icon';

type State = { kind: 'idle' } | { kind: 'sending'; percent: number } | { kind: 'reading' } | { kind: 'done'; message: string } | { kind: 'failed'; message: string };

const MAX_BYTES = 15 * 1024 * 1024;

/** Sends one file, with progress. Success is only said once the server has read and saved it. */
export function Upload({ studentRef, onSaved }: { studentRef: string; onSaved(id: string): void }) {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [title, setTitle] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const busy = state.kind === 'sending' || state.kind === 'reading';

  async function send(file: File) {
    if (file.size > MAX_BYTES) return setState({ kind: 'failed', message: 'That file is too large. The limit is 15 MB.' });
    setState({ kind: 'sending', percent: 0 });
    const form = new FormData();
    form.append('file', file);
    form.append('studentRef', studentRef);
    form.append('title', title);
    const headers = await authHeaders();
    const request = new XMLHttpRequest();
    request.open('POST', '/api/materials');
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value as string);
    request.upload.onprogress = (e) => { if (e.lengthComputable) setState({ kind: 'sending', percent: Math.round((e.loaded / e.total) * 100) }); };
    request.upload.onload = () => setState({ kind: 'reading' });
    request.onerror = () => setState({ kind: 'failed', message: 'The upload did not reach the server. Nothing was saved.' });
    request.onload = () => {
      let body: { id?: string; title?: string; totalPages?: number; readablePages?: number[]; ocrPages?: number; error?: string } = {};
      try { body = JSON.parse(request.responseText) as typeof body; } catch { /* not an answer from this app */ }
      if (request.status !== 200 || !body.id) return setState({ kind: 'failed', message: body.error ?? 'The file could not be read, so it was not saved.' });
      const readable = body.readablePages?.length ?? 0;
      const missing = (body.totalPages ?? readable) - readable;
      setState({ kind: 'done', message: `“${body.title}” is saved: ${readable} of ${body.totalPages} ${body.totalPages === 1 ? 'page' : 'pages'} read.${missing ? ` ${missing} could not be read.` : ''}${body.ocrPages ? ' Some words were read from pictures, so please check them.' : ''}` });
      setTitle('');
      if (input.current) input.current.value = '';
      onSaved(body.id);
    };
    request.send(form);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="font-bold">Name of the book (optional)
          <input className="field mt-1 block font-normal" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} disabled={busy} />
        </label>
        <label className="btn btn-primary cursor-pointer has-[:disabled]:opacity-60">
          Choose a file
          <input ref={input} type="file" className="sr-only" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; if (file) void send(file); }} />
        </label>
      </div>
      <p className="text-sm text-soft">PDF, JPG or PNG up to 15 MB. The words are read on the computer running this app; the file itself is not kept. Pictures and scanned pages can only be read in English. Tamil and Telugu PDFs often come out wrong: press “See the words” and check them before learning.</p>
      {state.kind === 'sending' && <div role="status"><progress className="h-3 w-full accent-[var(--leaf)]" max={100} value={state.percent} aria-label="Upload progress" /><p>Uploading: {state.percent}%</p></div>}
      {state.kind === 'reading' && <div role="status"><progress className="h-3 w-full accent-[var(--leaf)]" aria-label="Reading the pages" /><p>Reading the pages. The first time can take a minute.</p></div>}
      {state.kind === 'done' && <p role="status" className="notice" data-tone="ok" data-testid="upload-done"><Icon name="check" className="mr-1" />{state.message}</p>}
      {state.kind === 'failed' && <p role="alert" className="notice" data-tone="bad" data-testid="upload-failed">{state.message}</p>}
    </div>
  );
}
