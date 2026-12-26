import Link from 'next/link';

import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="font-display text-6xl leading-none">
        Meaning<span className="text-primary">It</span>
      </p>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="max-w-sm text-muted-foreground">
        This link may be old or mistyped. Your writing tools are on the home page.
      </p>
      <Button asChild className="min-h-12 px-8">
        <Link href="/">Back to MeaningIt</Link>
      </Button>
    </main>
  );
}