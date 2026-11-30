import type { Metadata, Viewport } from 'next';
import '@fontsource/andika/400.css';
import '@fontsource/andika/700.css';
import '@fontsource-variable/lexend';
import 'katex/dist/katex.min.css';
import './globals.css';
import { LearnerProvider } from '@/lib/client/learner';

export const metadata: Metadata = {
  title: { default: 'AI Visual Teacher', template: '%s | AI Visual Teacher' },
  description: 'A teacher that draws, speaks and stops when your child asks why. Pre-KG to Class 5.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#14453b' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:p-3">Skip to the main content</a>
        <LearnerProvider>{children}</LearnerProvider>
      </body>
    </html>
  );
}
