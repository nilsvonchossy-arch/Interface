'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';

// Standard ist hell wie in der Design-Vorlage; dunkel und „wie das System“ sind wählbar.
// next-themes setzt .light bzw. .dark am <html>, bevor die Seite gezeichnet wird.
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange storageKey="cortex-theme">
      {children}
    </NextThemesProvider>
  );
}
