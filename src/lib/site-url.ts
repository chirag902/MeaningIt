/** Public address of the deployed site. Vercel supplies the fallback automatically. */
export function getSiteUrl(): URL {
    const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    const raw =
      process.env.NEXT_PUBLIC_SITE_URL?.trim() || (vercel ? `https://${vercel}` : '');
    try {
      return new URL(raw || 'http://localhost:3000');
    } catch {
      // A malformed value must not break the build.
      return new URL('http://localhost:3000');
    }
  }