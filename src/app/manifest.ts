import type { MetadataRoute } from 'next';

/** Lets the site be installed, and is what the Android app is built from. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Nebula Super Intelligence',
    short_name: 'Nebula',
    description: 'An AI teacher on a living chalkboard, for Pre-KG to Class 12.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#14453b',
    theme_color: '#14453b',
    lang: 'en-IN',
    categories: ['education', 'kids'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
