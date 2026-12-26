import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MeaningIt',
    short_name: 'MeaningIt',
    description: 'Know what they’ll hear before you send it.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f5f4ef',
    theme_color: '#a84b35',
    icons: [192, 512].map((s) => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })),
  };
}
