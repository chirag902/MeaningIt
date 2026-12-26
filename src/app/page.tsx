
import { ThemeToggle } from '@/components/theme-toggle';
import { Translator } from '@/components/translator';

export default function Home() {
  return (
    <main className="relative flex min-h-dvh w-full flex-col items-center bg-background px-4 py-6 sm:px-6 lg:px-8">
      {/* Lets keyboard and screen reader users jump past the header. */}
      <a
        href="#translator"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to translator
      </a>

      <header className="flex w-full max-w-7xl items-center justify-end">
        <ThemeToggle />
      </header>

      <section
        aria-labelledby="meaningit-title"
        className="flex w-full max-w-7xl flex-1 flex-col items-center justify-center py-3 sm:py-6"
      >
        <div className="mb-4 w-full text-center sm:mb-6">
        <h1
  id="meaningit-title"
  className="font-display text-[clamp(4rem,17vw,8rem)] leading-none tracking-tight text-foreground"
>
  Meaning<span className="text-primary">It</span>
</h1>

          <p className="mx-auto mt-3 max-w-2xl text-base leading-7 text-muted-foreground sm:mt-4 sm:text-lg">
            Understand what you received. Know what they’ll hear.
          </p>
        </div>

        <div id="translator" tabIndex={-1} className="w-full outline-none">
          <Translator />
        </div>
      </section>

            {/* Bottom padding keeps it above the phone tab bar. */}
            <footer className="pb-20 pt-4 text-center text-xs text-muted-foreground md:pb-0">
        © 2026 Chirag Nadheria. All rights reserved.
      </footer>

      
    </main>
  );
}