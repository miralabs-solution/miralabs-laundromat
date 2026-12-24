import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MiraLabs Laundromat Ops',
    short_name: 'LaundroOps',
    description: 'Mobile-first laundromat operations & maid shift PWA',
    lang: 'th',
    start_url: '/maid',
    scope: '/',
    display: 'standalone',
    background_color: '#f7f7f5',
    theme_color: '#3b6e6c',
    orientation: 'portrait',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
