'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { Upload } from '@/components/books/Upload';
import { LearnerPage } from '@/components/ui/SiteHeader';
import { useLearner } from '@/lib/client/learner';
import { authHeaders } from '@/lib/client/supabase';
import { useBooks } from '@/lib/client/useRecords';
import type { Material, MaterialSummary } from '@/lib/server/materials';

/** One book's pages, with buttons to learn or be tested from the page shown. */
function Book({ studentRef, book, startPage, onRemoved }: { studentRef: string; book: MaterialSummary; startPage?: number; onRemoved(): void }) {
  const [open, setOpen] = useState(startPage !== undefined);
  const [page, setPage] = useState(startPage && book.readablePages.includes(startPage) ? startPage : book.readablePages[0]);
  const [full, setFull] = useState<Material | null>(null);
  const [problem, setProblem] = useState('');
  const [confirm, setConfirm] = useState(false);
  const address = `/api/materials?studentRef=${encodeURIComponent(studentRef)}&id=${encodeURIComponent(book.id)}`;

  const load = useCallback(async () => {
    const response = await fetch(address, { cache: 'no-store', headers: await authHeaders() }).catch(() => null);
    const body = (await response?.json().catch(() => null)) as { material?: Material; error?: string } | null;
    if (response?.ok && body?.material) { setFull(body.material); setProblem(''); } else setProblem(body?.error ?? 'The page could not be loaded.');
  }, [address]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the pages when the book is opened.
  useEffect(() => { if (open && !full) void load(); }, [open, full, load]);

  async function remove() {
    const response = await fetch(address, { method: 'DELETE', headers: await authHeaders() }).catch(() => null);
    if (response?.ok) onRemoved(); else setProblem('The book could not be removed. Please try again.');
  }

  const shown = full?.pages.find((p) => p.n === page);
  return (
    <li className="panel space-y-3" data-testid="book">
      <div>
        <h3 className="text-lg font-bold">{book.title}</h3>
        <p className="text-sm text-soft">{book.fileName}. {book.readablePages.length} of {book.totalPages} {book.totalPages === 1 ? 'page' : 'pages'} readable{book.ocrPages ? `, ${book.ocrPages} read from pictures` : ''}.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2">Page
          <select className="field w-auto" value={page} onChange={(e) => setPage(Number(e.target.value))}>{book.readablePages.map((n) => <option key={n} value={n}>{n}</option>)}</select>
        </label>
        <Link href={`/classroom?material=${book.id}&page=${page}`} className="btn btn-sun">Learn this page</Link>
        <Link href={`/test?material=${book.id}`} className="btn btn-primary">Test from this book</Link>
        <button type="button" className="btn btn-quiet" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide the words' : 'See the words'}</button>
        <button type="button" className="btn btn-danger" onClick={() => setConfirm(true)}>Remove</button>
      </div>
      {confirm && (
        <div role="alertdialog" aria-label="Confirm removal" className="rounded-xl bg-red-50 p-3">
          <p>Remove “{book.title}”? This cannot be undone.</p>
          <div className="mt-2 flex gap-2"><button type="button" className="btn btn-danger" onClick={() => void remove()}>Yes, remove</button><button type="button" className="btn btn-quiet" onClick={() => setConfirm(false)}>Keep</button></div>
        </div>
      )}
      {problem && <p role="alert" className="text-danger">{problem} <button type="button" className="link" onClick={() => void load()}>Try again</button></p>}
      {open && (shown ? <div className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-paper p-3" data-testid="page-text"><p className="mb-2 font-bold">Page {shown.n}</p>{shown.text}</div> : !problem && <p role="status">Loading…</p>)}
    </li>
  );
}

function Books() {
  const params = useSearchParams();
  const { profile } = useLearner();
  const { books, problem, reload } = useBooks(profile?.id);
  if (!profile) return null;
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{profile.nickname}’s books and syllabus</h1>
      <section aria-labelledby="add" className="panel space-y-3">
        <h2 id="add" className="text-xl font-bold">Upload your books or syllabus (optional)</h2>
        <Upload studentRef={profile.id} onSaved={() => void reload()} />
      </section>
      {problem && <p role="alert" className="panel border-danger">{problem} <button type="button" className="link" onClick={() => void reload()}>Try again</button></p>}
      {books === null ? !problem && <p role="status">Loading…</p> : books.length === 0 ? <p className="panel text-soft">No books yet. Lessons and tests work without any.</p> : (
        <ul className="space-y-3">
          {books.map((book) => <Book key={book.id} studentRef={profile.id} book={book} startPage={params.get('open') === book.id ? Number(params.get('page') ?? 1) : undefined} onRemoved={() => void reload()} />)}
        </ul>
      )}
    </div>
  );
}

function Keyed() {
  const { profile } = useLearner();
  return <Books key={profile?.id} />;
}

export default function BooksPage() {
  return <LearnerPage><Suspense fallback={null}><Keyed /></Suspense></LearnerPage>;
}
