import { GeistSans } from 'geist/font/sans';
import localFont from 'next/font/local';

// Geist Sans wird vorgeladen (überall sichtbar). Geist Mono nur bei Bedarf: Sie kommt selten vor
// und würde sonst 70 KB vor dem ersten Bild laden.
export const sans = GeistSans;

export const mono = localFont({
  src: '../../node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2',
  variable: '--font-geist-mono',
  weight: '100 900',
  preload: false,
  adjustFontFallback: false,
  fallback: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
});
