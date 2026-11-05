// Ergebnisse von Prüfungen in einer Kursnotiz (Entscheidung N3: Tabelle in der Notiz, nicht im Frontmatter):
//
// ## Ergebnisse
//
// | Prüfung | Datum | Ergebnis |
// |---|---|---|
// | Quiz 1 | 25.10.2026 | 8/10 |
// | Gesamtnote | — | 1,7 |

import { firstDate, splitRow } from './table-tasks';

export interface CourseResult {
  label: string;
  /** JJJJ-MM-TT, falls in der Datumsspalte ein Datum steht */
  date: string | null;
  result: string;
}

const HEADING = /^#{1,6}\s+(ergebnisse|noten|prüfungsergebnisse|pruefungsergebnisse|leistungen)\s*$/i;
const SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const isRow = (line: string) => /^\s*\|.*\|\s*$/.test(line);

/** Zeilen, die als Endnote des Kurses gelten. */
export const FINAL_GRADE_LABEL = /^(gesamt(note)?|endnote|kursnote|note)$/i;

const unescape = (s: string) => s.replace(/\\\|/g, '|').trim();

interface Table {
  /** Zeilenindex der Überschrift, der Kopfzeile und der letzten Tabellenzeile */
  heading: number;
  header: number | null;
  last: number | null;
  cols: { label: number; date: number | null; result: number } | null;
  width: number;
}

function findTable(lines: string[]): Table | null {
  const heading = lines.findIndex((l) => HEADING.test(l.trim()));
  if (heading < 0) return null;
  for (let i = heading + 1; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (/^#{1,6}\s/.test(line)) break; // nächster Abschnitt
    if (isRow(line) && SEPARATOR.test(lines[i + 1] ?? '')) {
      const cells = splitRow(line).map((c) => c.toLowerCase().replace(/[*_`]/g, '').trim());
      const find = (re: RegExp) => {
        const j = cells.findIndex((c) => re.test(c));
        return j < 0 ? null : j;
      };
      const label = find(/^(prüfung|pruefung|leistung|teil|was|termin)/) ?? 0;
      const result = find(/^(ergebnis|note|punkte|bewertung)/) ?? Math.min(cells.length - 1, 2);
      const date = find(/^datum/);
      let last = i + 1;
      for (let j = i + 2; j < lines.length && isRow(lines[j] ?? ''); j++) last = j;
      return { heading, header: i, last, cols: { label, date, result }, width: cells.length };
    }
  }
  return { heading, header: null, last: null, cols: null, width: 3 };
}

/** Liest die Ergebnis-Tabelle aus dem Text einer Notiz (ohne Frontmatter oder mit, egal). */
export function parseResults(body: string): CourseResult[] {
  const lines = body.split(/\r?\n/);
  const table = findTable(lines);
  if (!table?.cols || table.header === null || table.last === null) return [];
  const out: CourseResult[] = [];
  for (let i = table.header + 2; i <= table.last; i++) {
    const cells = splitRow(lines[i] ?? '');
    const label = unescape(cells[table.cols.label] ?? '');
    const result = unescape(cells[table.cols.result] ?? '');
    if (!label || !result || result === '—' || result === '-') continue;
    const dateCell = table.cols.date !== null ? (cells[table.cols.date] ?? '') : '';
    out.push({ label, date: firstDate(dateCell) ?? null, result });
  }
  return out;
}

/** Endnote aus der Tabelle (Zeile „Gesamtnote“, „Endnote“ …), falls vorhanden. */
export function finalGrade(results: CourseResult[]): string | null {
  return results.find((r) => FINAL_GRADE_LABEL.test(r.label))?.result ?? null;
}

const germanDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
};

/**
 * Hängt ein Ergebnis an die Tabelle an. Fehlt der Abschnitt, entsteht er am Ende der Notiz.
 * Steht die Prüfung schon in der Tabelle, wird nichts doppelt angelegt (Fehler).
 */
export function appendResultRow(content: string, row: { label: string; date?: string | null; result: string }): string {
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const lines = content.split(/\r?\n/);
  const clean = (s: string) =>
    s
      .replace(/[\r\n]+/g, ' ')
      .replace(/\|/g, '\\|')
      .trim();
  const dateText = row.date ? germanDate(row.date) : '—';

  if (parseResults(content).some((r) => r.label.toLowerCase() === row.label.trim().toLowerCase())) {
    throw new Error(`„${row.label}“ steht schon in den Ergebnissen`);
  }

  const table = findTable(lines);
  if (table?.cols && table.last !== null) {
    const cells = Array.from({ length: table.width }, () => '—');
    cells[table.cols.label] = clean(row.label);
    cells[table.cols.result] = clean(row.result);
    if (table.cols.date !== null) cells[table.cols.date] = dateText;
    lines.splice(table.last + 1, 0, `| ${cells.join(' | ')} |`);
    return lines.join(eol);
  }

  const block = [
    '| Prüfung | Datum | Ergebnis |',
    '|---|---|---|',
    `| ${clean(row.label)} | ${dateText} | ${clean(row.result)} |`,
  ];
  if (table) {
    // Überschrift da, aber keine Tabelle: direkt darunter einfügen.
    lines.splice(table.heading + 1, 0, '', ...block);
    return lines.join(eol);
  }
  while (lines.length && lines.at(-1)?.trim() === '') lines.pop();
  return [...lines, '', '## Ergebnisse', '', ...block, ''].join(eol);
}
