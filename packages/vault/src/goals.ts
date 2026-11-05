// Liest eine Ziele-Datei mit Abschnitten je Zeithorizont (IDEEN.md, M3), z. B.:
// ## Vision (10 Jahre)  ## 3 Jahre  ## Dieses Jahr  ## Dieses Semester  ## Dieses Quartal (Tabelle)
// Leere Platzhalter („-“, leere Tabellenzeilen) zählen nicht als Ziel.

import { splitRow } from './table-tasks';

export interface GoalItem {
  text: string;
  /** Nur aus Tabellen: weitere Spalten wie „Messbar woran“, „Nächster Schritt“, „Deadline“. */
  details?: Record<string, string>;
}

export interface GoalSection {
  heading: string;
  /** Erkannter Horizont für die Sortierung; null = eigener Abschnitt. */
  horizon: 'vision' | 'years' | 'year' | 'semester' | 'quarter' | null;
  items: GoalItem[];
}

export interface GoalsFile {
  path: string;
  sections: GoalSection[];
  /** Anzahl ausgefüllter Ziele über alle Abschnitte. */
  filled: number;
}

const HORIZONS: [GoalSection['horizon'], RegExp][] = [
  ['vision', /vision|leben|10\s*jahre/i],
  ['years', /\b[2-9]\s*jahre/i],
  // Nur eine allein stehende Jahreszahl („## 2027“), kein Datum in der Überschrift.
  ['year', /(dieses|diesem)\s+jahr|jahresziel|^(ziele\s+)?20\d\d$/i],
  ['semester', /semester/i],
  ['quarter', /quartal|\bq[1-4]\b/i],
];

function horizonOf(heading: string): GoalSection['horizon'] {
  for (const [h, re] of HORIZONS) if (re.test(heading)) return h;
  return null;
}

const PLACEHOLDER = /^[-–—_.…\s]*$/;

/** Fließtext für die Anzeige: Wikilinks auf ihren Namen kürzen, Hervorhebung entfernen. */
function prose(text: string): string {
  return text
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, (_, t: string) => t.split('/').pop() ?? t)
    .replace(/[*_`]{1,2}([^*_`]+)[*_`]{1,2}/g, '$1')
    .trim();
}

export function parseGoals(path: string, body: string): GoalsFile {
  const sections: GoalSection[] = [];
  let current: GoalSection | null = null;
  let header: string[] | null = null;
  // Erster Absatz je Abschnitt, falls der Abschnitt keine Liste hat (z. B. „## Bestätigtes Sportziel“).
  const firstParagraph = new Map<GoalSection, string>();

  for (const raw of body.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    const h = /^#{2,3}\s+(.+?)\s*#*$/.exec(line);
    if (h?.[1]) {
      current = { heading: h[1].trim(), horizon: horizonOf(h[1]), items: [] };
      sections.push(current);
      header = null;
      continue;
    }
    if (!current) continue;

    const bullet = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[.\]\s+)?(.*)$/.exec(line);
    if (bullet) {
      const text = (bullet[1] ?? '').trim();
      if (!PLACEHOLDER.test(text)) current.items.push({ text });
      continue;
    }

    if (/^\s*\|/.test(line)) {
      const cells = splitRow(line);
      if (cells.every((c) => /^:?-{2,}:?$/.test(c) || c === '')) {
        if (cells.some((c) => c.includes('-'))) continue; // Trennzeile
      }
      if (!header) {
        header = cells;
        continue;
      }
      if (cells.every((c) => PLACEHOLDER.test(c))) continue;
      const [first = '', ...rest] = cells;
      if (PLACEHOLDER.test(first)) continue;
      const details: Record<string, string> = {};
      rest.forEach((value, i) => {
        const key = header?.[i + 1];
        if (key && !PLACEHOLDER.test(value)) details[key] = value;
      });
      current.items.push({ text: first, ...(Object.keys(details).length ? { details } : {}) });
      continue;
    }
    header = null;
    const text = line.trim();
    if (text && !firstParagraph.has(current) && !/^[>#_*]/.test(text)) firstParagraph.set(current, prose(text));
  }

  // Eigene Abschnitte, die „Ziel“ heißen und nur Fließtext haben, zählen mit ihrem ersten Absatz.
  for (const s of sections) {
    const para = firstParagraph.get(s);
    if (s.items.length === 0 && /ziel/i.test(s.heading) && para) s.items.push({ text: para });
  }

  // Abschnitte ohne Horizont (z. B. „Bereiche“) mit Erklärtext ohne Liste sind keine Ziele.
  const kept = sections.filter((s) => s.horizon !== null || s.items.length > 0);
  return { path, sections: kept, filled: kept.reduce((n, s) => n + s.items.length, 0) };
}
