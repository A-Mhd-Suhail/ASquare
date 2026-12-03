import Link from 'next/link';
import { CharacterFigure } from '@/components/characters/CharacterFigure';

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="panel max-w-md space-y-3 p-8">
        <div className="flex justify-center" aria-hidden="true"><CharacterFigure id="pip" state="thinking" className="h-40 w-auto" /></div>
        <h1 className="text-3xl font-bold">This page does not exist</h1>
        <p className="text-soft">Pip looked everywhere and could not find it. Your lessons are waiting for you.</p>
        <Link href="/dashboard" className="btn btn-primary mt-2">Go to my learning</Link>
      </div>
    </main>
  );
}
