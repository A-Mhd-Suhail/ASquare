'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="grid min-h-dvh place-items-center p-6 text-center">
      <div role="alert"><h1 className="text-3xl font-bold">Something went wrong on this page</h1><p className="mt-2 text-soft">Your saved lessons are safe.</p>
        <div className="mt-5 flex justify-center gap-3"><button type="button" className="btn btn-primary" onClick={reset}>Try again</button><a href="/dashboard" className="btn btn-quiet">Go to my learning</a></div>
      </div>
    </main>
  );
}
