// Anzeige-Helfer für Lagebild-Meldungen, ohne Zod (Browser: @cortex/lagebild/labels).

import type { LagebildSource, LagebildStory } from './schema';

export const FORMAT_LABEL: Record<string, string> = {
  fokus: 'Im Fokus',
  aufmacher: 'Aufmacher',
  meldung: 'Meldung',
  kurz: 'Kurz notiert',
};

/** „[Israel] wählt mit [Rekord]beteiligung“ → Teile mit Akzent-Markierung */
export function headlineParts(headline: string): { text: string; accent: boolean }[] {
  const parts: { text: string; accent: boolean }[] = [];
  const re = /\[([^\]]+)\]/g;
  let last = 0;
  for (const m of headline.matchAll(re)) {
    if (m.index > last) parts.push({ text: headline.slice(last, m.index), accent: false });
    parts.push({ text: m[1]!, accent: true });
    last = m.index + m[0].length;
  }
  if (last < headline.length) parts.push({ text: headline.slice(last), accent: false });
  return parts;
}

export const plainHeadline = (h: string) => h.replace(/\[([^\]]+)\]/g, '$1');

/** Alle Quellen einer Meldung (Schema 3: sources, sonst nur die Hauptquelle) */
export function storySources(s: LagebildStory): LagebildSource[] {
  if (s.sources?.length) return s.sources;
  return [s.source];
}
