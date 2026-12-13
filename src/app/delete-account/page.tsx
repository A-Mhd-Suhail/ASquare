import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteHeader } from '@/components/ui/SiteHeader';

export const metadata: Metadata = { title: 'Delete your account' };

const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'the developer email shown on the Google Play page of this app';

/** The web address an app store asks for, so an account can be deleted without installing the app. */
export default function DeleteAccount() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="page max-w-3xl">
        <h1 className="text-3xl font-bold">Delete your Nebula account</h1>
        <h2 className="mt-6 text-xl font-bold">In the app or on this website</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-6">
          <li>Open the <Link href="/parent" className="link">Parent area</Link>.</li>
          <li>Choose My child, then Account and data, and sign in.</li>
          <li>Press Delete my account, then Yes, delete my account.</li>
        </ol>
        <h2 className="mt-6 text-xl font-bold">If you cannot sign in</h2>
        <p className="mt-2">Write to {CONTACT} from the email address of the account and ask for it to be deleted.</p>
        <h2 className="mt-6 text-xl font-bold">What is deleted</h2>
        <p className="mt-2">The account, its learners, lessons, progress, test results, written-work checks and uploaded books. The log of permissions and service use, which holds no questions or recordings, is kept for at least a year as data protection rules ask.</p>
        <h2 className="mt-6 text-xl font-bold">Without an account</h2>
        <p className="mt-2">Learning data is only on your device. Delete the learner in the Parent area, or clear the app’s storage in the device settings.</p>
      </main>
    </>
  );
}
