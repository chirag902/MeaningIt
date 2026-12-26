import type { Metadata, Viewport } from 'next';
import { Anek_Devanagari, Anek_Latin, Instrument_Serif } from 'next/font/google';

import './globals.css';

import { ThemeProvider } from '@/components/theme-provider';
import { Toaster } from '@/components/ui/toaster';
import { cn } from '@/lib/utils';
import { getSiteUrl } from '@/lib/site-url';
import { OfflineBanner } from '@/components/offline-banner';

const fontSans = Anek_Latin({ subsets: ['latin', 'latin-ext'], variable: '--font-sans', display: 'swap' });
// Not preloaded: downloaded only when Devanagari text is on screen.
const fontIndic = Anek_Devanagari({ subsets: ['devanagari'], variable: '--font-indic', display: 'swap', preload: false });
const fontDisplay = Instrument_Serif({ subsets: ['latin'], weight: '400', variable: '--font-display', display: 'swap' });

const APP_NAME = 'MeaningIt';
const APP_TITLE = 'MeaningIt — Know what they’ll hear before you send it';
const APP_DESCRIPTION =
  'Write important messages in another language with a read-back before sharing, and get plain summaries of documents you receive.';



export const metadata: Metadata = {
  metadataBase: getSiteUrl(),

  title: {
    default: APP_TITLE,
    template: `%s | ${APP_NAME}`,
  },

  description: APP_DESCRIPTION,
  applicationName: APP_NAME,
  authors: [{ name: APP_NAME }],
  creator: APP_NAME,
  publisher: APP_NAME,
  category: 'technology',

  alternates: {
    canonical: '/',
  },

  robots: {
    index: true,
    follow: true,
  },

  // Keep only assets confirmed to exist in /public.
  icons: {
    icon: '/favicon.ico',
  },

  // The preview image comes from src/app/opengraph-image.tsx automatically.
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: APP_NAME,
    title: APP_TITLE,
    description: APP_DESCRIPTION,
    url: '/',
  },

  twitter: {
    card: 'summary',
    title: APP_TITLE,
    description: APP_DESCRIPTION,
  },

  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F6F5F0' },
    { media: '(prefers-color-scheme: dark)', color: '#141A17' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn(fontSans.variable, fontIndic.variable, fontDisplay.variable)} suppressHydrationWarning>
      <body
        className={cn(
          'min-h-dvh bg-background font-sans antialiased',
          'selection:bg-primary/20 selection:text-foreground',
        )}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
             <OfflineBanner />
            <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}