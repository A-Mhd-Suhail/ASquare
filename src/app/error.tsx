'use client';

import { CharacterFigure } from '@/components/characters/CharacterFigure';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="grid min-h-dvh place-items-center p-6 text-center">
      <div role="alert" className="panel max-w-md space-y-3 p-8">
        <div className="flex justify-center" aria-hidden="true"><CharacterFigure id="pip" state="thinking" className="h-40 w-auto" /></div>
        <h1 className="text-3xl font-bold">Something went wrong on this page</h1>
        <p className="text-soft">Your saved lessons are safe.</p>
        <div className="mt-2 flex flex-wrap justify-center gap-3"><button type="button" className="btn btn-primary" onClick={reset}>Try again</button><a href="/dashboard" className="btn btn-quiet">Go to my learning</a></div>
      </div>
    </main>
  );
}
