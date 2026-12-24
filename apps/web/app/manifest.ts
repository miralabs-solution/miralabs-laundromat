import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MiraLabs Laundry — Operations',
    short_name: 'MiraLabs Laundry',
    description: 'Multi-branch laundromat operations, maintenance, and shift checklists.',
    start_url: '/maid',
    display: 'standalone',
    background_color: '#F8FBFF',
    theme_color: '#2563EB',
    orientation: 'portrait',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
