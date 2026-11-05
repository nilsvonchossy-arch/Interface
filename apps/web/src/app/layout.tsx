import type { Metadata, Viewport } from 'next';
import { ThemeProvider } from '@/components/theme-provider';
import { mono, sans } from './fonts';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Cortex', template: '%s · Cortex' },
  description: 'Persönliches Brain-Interface über dem Obsidian-Vault',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ece7ed' },
    { media: '(prefers-color-scheme: dark)', color: '#121015' },
  ],
  viewportFit: 'cover',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="de" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      {/* intro-bg: Hintergrund blendet beim ersten Laden ein (Vorlage 4.3, 0–100 ms) */}
      <body className="intro-bg min-h-dvh font-sans">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
