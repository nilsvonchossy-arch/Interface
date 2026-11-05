// Aufgaben aus Markdown-Tabellen, z. B. ein Aufgabenregister:
// | ID | Handlung | Bereich | Status | Frist und Herkunft | Wartet auf |
// Erkannt wird jede Tabelle mit einer Spalte für den Text und einer für den Status.

import { taskStatusFromText } from './typemap';
import type { Task } from './types';

type Column = 'id' | 'text' | 'area' | 'status' | 'due' | 'waiting';

const HEADERS: [Column, RegExp][] = [
  ['id', /^(id|nr\.?|nummer)$/],
  ['text', /^(handlung|aufgabe|aufgaben|titel|was|beschreibung|todo)\b/],
  ['area', /^(bereich|projekt|kontext|fach)\b/],
  ['status', /^status\b/],
  ['due', /^(frist|fällig|faellig|deadline|termin|bis)\b/],
  ['waiting', /^wartet\b/],
];

const SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

/** Zerlegt eine Tabellenzeile in Zellen. `\|` bleibt Text. */
export function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const cells: string[] = [];
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\' && s[i + 1] === '|') {
      cur += '\\|';
      i++;
    } else if (ch === '|') {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function isRow(line: string): boolean {
  return /^\s*\|.*\|\s*$/.test(line);
}

function mapHeader(cells: string[]): Partial<Record<Column, number>> | null {
  const map: Partial<Record<Column, number>> = {};
  cells.forEach((cell, i) => {
    const name = cell.toLowerCase().replace(/[*_`]/g, '').trim();
    for (const [col, re] of HEADERS) {
      if (map[col] === undefined && re.test(name)) {
        map[col] = i;
        break;
      }
    }
  });
  return map.text !== undefined && map.status !== undefined ? map : null;
}

/** Erstes Datum in einem Freitext: ISO (2026-11-25) oder deutsch (25.11.2026). */
export function firstDate(text: string): string | undefined {
  const re = /(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\.(\d{1,2})\.(\d{4})/g;
  for (const m of text.matchAll(re)) {
    // „Nutzerauftrag vom 18.10.2026“ ist Herkunft, keine Frist.
    if (/\b(vom|seit)\s*$/i.test(text.slice(Math.max(0, m.index - 8), m.index))) continue;
    const [y, mo, d] = m[1] ? [m[1], m[2], m[3]] : [m[6], m[5], m[4]];
    const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const date = new Date(`${iso}T12:00:00Z`);
    if (!Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso)) return iso;
  }
  return undefined;
}

/**
 * Frist aus einer Zelle wie „Frist und Herkunft“. Sagt der erste Teil (vor „;“), dass es keine Frist gibt,
 * zählt ein späteres Datum nicht („Keine feste Frist; Nutzerauftrag 20.10.2026“).
 */
export function dueFromCell(text: string): string | undefined {
  const head = text.split(';')[0] ?? '';
  if (/\b(keine|ohne)\b[^;]*\b(frist|datum|termin)/i.test(head)) return undefined;
  return firstDate(text);
}

/** Wikilinks und Markdown-Hervorhebung für die Anzeige entfernen. */
function plain(text: string): string {
  return text
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, (_, t: string) => t.split('/').pop() ?? t)
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\\\|/g, '|')
    .trim();
}

/**
 * Findet Aufgaben in Tabellen. lines sind die Zeilen des Notiztexts, offset der Zeilenversatz zur Datei.
 * fence markiert Zeilen in Code-Blöcken, die übersprungen werden.
 */
export function parseTableTasks(lines: string[], offset: number, inFence: (i: number) => boolean): Task[] {
  const tasks: Task[] = [];
  let header: { map: Partial<Record<Column, number>>; width: number } | null = null;
  let inTable = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (inFence(i)) {
      inTable = false;
      continue;
    }
    if (!isRow(line)) {
      inTable = false;
      continue;
    }
    const next = lines[i + 1] ?? '';
    if (!inTable && SEPARATOR.test(next) && !SEPARATOR.test(line)) {
      // Kopfzeile einer neuen Tabelle
      const map = mapHeader(splitRow(line));
      header = map ? { map, width: splitRow(line).length } : null;
      inTable = true;
      i++; // Trennzeile überspringen
      continue;
    }
    if (SEPARATOR.test(line)) continue;

    const cells = splitRow(line);
    // Zeilen nach einer Leerzeile gehören zur letzten Tabelle, wenn Spaltenzahl und ID-Muster passen.
    if (!inTable) {
      const idCol = header?.map.id;
      const looksLikeContinuation =
        header !== null && cells.length === header.width && idCol !== undefined && /^[A-Z]\d{2,}$/.test(cells[idCol] ?? '');
      if (!looksLikeContinuation) {
        header = null;
        continue;
      }
      inTable = true;
    }
    if (!header) continue;

    const { map } = header;
    const text = plain(cells[map.text!] ?? '');
    if (!text) continue;
    const statusText = cells[map.status!] ?? '';
    const dueText = map.due !== undefined ? (cells[map.due] ?? '') : '';
    const area = map.area !== undefined ? plain(cells[map.area] ?? '') : '';
    const waiting = map.waiting !== undefined ? plain(cells[map.waiting] ?? '') : '';
    const id = map.id !== undefined ? (cells[map.id] ?? '').trim() : '';
    const due = dueFromCell(dueText);
    const projects = [...new Set([...area.matchAll(/\bP\d{3,}\b/g)].map((m) => m[0]))];

    tasks.push({
      line: offset + i + 1,
      marker: '',
      status: taskStatusFromText(statusText),
      text,
      raw: line.trim(),
      tags: [],
      source: 'table',
      statusText,
      statusCol: map.status!,
      ...(map.due !== undefined ? { dueCol: map.due } : {}),
      ...(id ? { id } : {}),
      ...(area ? { area } : {}),
      ...(projects.length ? { projects } : {}),
      ...(due ? { due } : {}),
      ...(dueText && dueText !== '—' ? { dueText: plain(dueText) } : {}),
      ...(waiting && waiting !== '—' ? { waitingFor: waiting } : {}),
    });
  }
  return tasks;
}

/** Ersetzt den Inhalt einer Zelle und lässt den Rest der Zeile unverändert. */
export function replaceCell(line: string, col: number, value: string): string {
  // Positionen der Trenner finden (ohne `\|`).
  const pipes: number[] = [];
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '|' && line[i - 1] !== '\\') pipes.push(i);
  }
  const leading = line.trimStart().startsWith('|');
  const start = leading ? pipes[col] : col === 0 ? -1 : pipes[col - 1];
  const end = leading ? pipes[col + 1] : pipes[col];
  if (start === undefined || end === undefined) throw new Error(`Spalte ${col} nicht gefunden`);
  return `${line.slice(0, start + 1)} ${value} ${line.slice(end)}`;
}

/**
 * Hängt eine neue Aufgabe an die letzte Aufgabentabelle an (mit ID-Spalte): nächste freie ID, Status „offen“,
 * die übrigen Spalten passend zur Kopfzeile. Gibt null zurück, wenn es keine solche Tabelle gibt.
 */
export function appendTaskRow(
  content: string,
  task: { text: string; area?: string; dueText?: string; waitingFor?: string },
): { content: string; id: string } | null {
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const lines = content.split(/\r?\n/);
  let header: { map: Partial<Record<Column, number>>; width: number } | null = null;
  let lastRow = -1;
  let prefix = 'A';
  let max = 0;
  let digits = 4;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (!isRow(line)) continue;
    const next = lines[i + 1] ?? '';
    if (SEPARATOR.test(next) && !SEPARATOR.test(line)) {
      const map = mapHeader(splitRow(line));
      if (map && map.id !== undefined) {
        header = { map, width: splitRow(line).length };
        lastRow = i + 1;
      }
      i++;
      continue;
    }
    if (!header || SEPARATOR.test(line)) continue;
    const cells = splitRow(line);
    const id = cells[header.map.id!] ?? '';
    const m = /^([A-Z])(\d{2,})$/.exec(id);
    if (m && cells.length === header.width) {
      lastRow = i;
      prefix = m[1]!;
      digits = m[2]!.length;
      max = Math.max(max, Number(m[2]));
    }
  }
  if (!header || lastRow < 0) return null;

  // „|“ im Text als „\|“ schreiben, sonst zerfällt die Zeile in zusätzliche Zellen.
  const clean = (s: string | undefined) =>
    (s ?? '')
      .replace(/[\r\n]+/g, ' ')
      .replace(/\|/g, '\\|')
      .trim() || '—';
  const id = `${prefix}${String(max + 1).padStart(digits, '0')}`;
  const cells = Array.from({ length: header.width }, () => '—');
  const { map } = header;
  cells[map.id!] = id;
  cells[map.text!] = clean(task.text);
  cells[map.status!] = 'offen';
  if (map.area !== undefined) cells[map.area] = clean(task.area);
  if (map.due !== undefined) cells[map.due] = clean(task.dueText);
  if (map.waiting !== undefined) cells[map.waiting] = clean(task.waitingFor);
  lines.splice(lastRow + 1, 0, `| ${cells.join(' | ')} |`);
  return { content: lines.join(eol), id };
}
