'use client';

import Link from 'next/link';
import { LearnerPage } from '@/components/ui/SiteHeader';
import { Icon } from '@/components/ui/Icon';

/** Written work starts here, with two separate ways in. Neither is a part of the other. */
export default function WrittenWorkChoice() {
  return (
    <LearnerPage>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl sm:text-4xl">Check My Written Work</h1>
          <Link href="/test" className="btn btn-quiet">Back to tests</Link>
        </div>
        <p className="max-w-2xl text-lg text-soft">How do you want to answer? Pick one.</p>
        <div className="grid gap-4 md:grid-cols-3" data-testid="written-modes">
          <article className="panel flex flex-col gap-3" data-testid="mode-hand">
            <Icon name="pencil" size={28} />
            <h2 className="font-display text-2xl font-bold">Write by Hand</h2>
            <p className="flex-1 text-soft">No paper needed. Write your answer on a big board: in the air with your hand, or with your finger or the mouse.</p>
            <Link href="/test/written/hand" className="btn btn-sun">Start writing</Link>
          </article>
          <article className="panel flex flex-col gap-3" data-testid="mode-live">
            <Icon name="camera" size={28} />
            <h2 className="font-display text-2xl font-bold">Live Test</h2>
            <p className="flex-1 text-soft">Write on paper and show it to the camera. Your teacher watches while you write and helps the moment a step goes wrong.</p>
            <Link href="/test/written/live" className="btn btn-sun">Start Live Test</Link>
          </article>
          <article className="panel flex flex-col gap-3" data-testid="mode-upload">
            <Icon name="upload" size={28} />
            <h2 className="font-display text-2xl font-bold">Upload Paper</h2>
            <p className="flex-1 text-soft">Already finished? Add photos of your paper. Your teacher looks at every page and explains each mistake, one at a time.</p>
            <Link href="/test/written/upload" className="btn btn-primary">Upload a paper</Link>
          </article>
        </div>
      </div>
    </LearnerPage>
  );
}
