import type { Metadata, Viewport } from 'next';
import '@fontsource/andika/400.css';
import '@fontsource/andika/700.css';
import '@fontsource-variable/lexend';
import '@fontsource-variable/fraunces/opsz.css';
import 'katex/dist/katex.min.css';
import './globals.css';
import { LearnerProvider } from '@/lib/client/learner';
import { Spotlight } from '@/components/ui/Spotlight';
import { THEME_KEY } from '@/lib/characters/registry';

export const metadata: Metadata = {
  title: { default: 'AI Visual Teacher', template: '%s | AI Visual Teacher' },
  description: 'A teacher that draws, speaks and stops when your child asks why. Classes 1 to 5.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#14453b' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" data-theme="pip" suppressHydrationWarning>
      <head>
        {/* Paints the last chosen teacher's colours before the page shows, so there is no flash of another theme. */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem('${THEME_KEY}');if(/^(pip|momo|astra|fern|cosmo)$/.test(t))document.documentElement.dataset.theme=t}catch(e){}` }} />
      </head>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:p-3">Skip to the main content</a>
        <LearnerProvider>{children}</LearnerProvider>
        <Spotlight />
      </body>
    </html>
  );
}
