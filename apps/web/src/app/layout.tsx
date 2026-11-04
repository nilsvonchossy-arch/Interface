import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { ThemeProvider } from '@/components/theme-provider';
import { COOKIE, parseAccent } from '@/lib/prefs';
import { mono, sans } from './fonts';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Cortex', template: '%s · Cortex' },
  description: 'Persönliches Brain-Interface über dem Obsidian-Vault',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0f0f12' },
    { media: '(prefers-color-scheme: light)', color: '#fcfcfd' },
  ],
  viewportFit: 'cover',
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const accent = parseAccent((await cookies()).get(COOKIE.accent)?.value);
  return (
    <html lang="de" data-accent={accent} className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh font-sans">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
