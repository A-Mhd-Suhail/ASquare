import Link from 'next/link';

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center p-6 text-center">
      <div><h1 className="text-3xl font-bold">This page does not exist</h1><Link href="/dashboard" className="btn btn-primary mt-5">Go to my learning</Link></div>
    </main>
  );
}
