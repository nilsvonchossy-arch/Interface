'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';

// Dark-first: Standard ist dunkel, „System“ ist wählbar. next-themes setzt .light bzw. .dark am <html>.
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange storageKey="cortex-theme">
      {children}
    </NextThemesProvider>
  );
}
