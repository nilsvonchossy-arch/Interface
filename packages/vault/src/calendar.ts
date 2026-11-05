// Kalender (Phase 3): Termine aus .ics-Dateien des Vaults und Fristen aus Aufgaben und Kursen.
// Der Vault erzeugt seinen Kalender selbst (z. B. outputs/kalender/<lauf>/…​.ics); Cortex liest die neueste Fassung.
// Keine Zugangsdaten nötig, nichts verlässt den PC.

import ICAL from 'ical.js';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { IgnoreMatcher } from './ignore';
import type { TaskRow } from './types';
import type { CourseView } from './views';

export interface CalendarEvent {
  id: string;
  title: string;
  /** ISO-Zeit (UTC) bei Terminen mit Uhrzeit, JJJJ-MM-TT bei ganztägigen. */
  start: string;
  /** Ende, bei ganztägigen exklusiv (wie in ICS). */
  end: string;
  allDay: boolean;
  location?: string;
  category?: string;
  description?: string;
  source: 'kalender' | 'frist';
  /** Notiz, zu der der Eintrag gehört (Fristen) bzw. die .ics-Datei. */
  path?: string;
}

export interface CalendarSourceInfo {
  id: 'kalender' | 'frist';
  label: string;
  count: number;
  /** Nur Kalenderdatei: Pfad im Vault und Änderungszeit. */
  path?: string;
  updated?: string;
}

export interface CalendarRange {
  /** JJJJ-MM-TT, einschließlich */
  from: string;
  /** JJJJ-MM-TT, ausschließlich */
  to: string;
}

const dayStart = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** Liegt ein Termin (ganz oder teilweise) im Zeitraum? */
function overlaps(ev: { start: string; end: string; allDay: boolean }, range: CalendarRange): boolean {
  if (ev.allDay) return ev.start < range.to && ev.end > range.from;
  // Für Termine mit Uhrzeit großzügig um einen Tag erweitern, die genaue Tageszuordnung macht die Anzeige.
  const from = dayStart(range.from).getTime() - 86_400_000;
  const to = dayStart(range.to).getTime() + 86_400_000;
  return Date.parse(ev.start) < to && Date.parse(ev.end) > from;
}

function text(value: unknown): string | undefined {
  if (typeof value === 'string') return value.trim() || undefined;
  if (Array.isArray(value)) return value.filter((v) => typeof v === 'string').join(', ') || undefined;
  return undefined;
}

function toIso(t: ICAL.Time): string {
  return t.isDate ? t.toString().slice(0, 10) : t.toJSDate().toISOString();
}

/** Liest eine .ics-Datei und liefert die Termine im Zeitraum (Wiederholungen werden aufgelöst, höchstens 2000). */
export function parseIcs(content: string, range: CalendarRange, path?: string): CalendarEvent[] {
  const root = new ICAL.Component(ICAL.parse(content));
  // Zeitzonen der Datei zuerst bekannt machen, sonst werden Zeiten mit TZID als „floating“ gelesen.
  for (const tz of root.getAllSubcomponents('vtimezone')) {
    const zone = new ICAL.Timezone(tz);
    if (!ICAL.TimezoneService.has(zone.tzid)) ICAL.TimezoneService.register(zone);
  }
  const out: CalendarEvent[] = [];
  const until = dayStart(range.to).getTime() + 86_400_000;

  for (const comp of root.getAllSubcomponents('vevent')) {
    const ev = new ICAL.Event(comp);
    if (!ev.startDate) continue;
    const base = {
      title: ev.summary?.trim() || 'Ohne Titel',
      location: text(ev.location),
      description: text(ev.description),
      category: text(comp.getFirstPropertyValue('categories')),
      source: 'kalender' as const,
      ...(path ? { path } : {}),
    };
    const push = (start: ICAL.Time, end: ICAL.Time | null, suffix = '') => {
      const s = toIso(start);
      let e = s;
      if (end) e = toIso(end);
      else if (start.isDate) {
        // Ganztägig ohne Ende: ein Tag (Ende exklusiv wie in ICS).
        const next = start.clone();
        next.adjust(1, 0, 0, 0);
        e = toIso(next);
      }
      const item: CalendarEvent = { id: `${ev.uid || s}${suffix}`, start: s, end: e, allDay: start.isDate, ...base };
      if (overlaps(item, range)) out.push(item);
    };

    if (ev.isRecurring()) {
      const it = ev.iterator();
      let next: ICAL.Time | null;
      let n = 0;
      while ((next = it.next()) && n++ < 2000) {
        if (next.toJSDate().getTime() > until) break;
        const occ = ev.getOccurrenceDetails(next);
        push(occ.startDate, occ.endDate, `@${next.toString()}`);
      }
    } else {
      push(ev.startDate, ev.endDate);
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

/** Fristen aus offenen Aufgaben und Kursterminen als ganztägige Einträge. */
export function deadlineEvents(tasks: TaskRow[], courses: CourseView[], range: CalendarRange): CalendarEvent[] {
  const next = (iso: string) => new Date(dayStart(iso).getTime() + 86_400_000).toISOString().slice(0, 10);
  const out: CalendarEvent[] = [];
  for (const t of tasks) {
    if (!t.due || (t.status !== 'open' && t.status !== 'in-progress')) continue;
    out.push({
      id: `frist:${t.path}:${t.line}`,
      title: t.id ? `${t.id} ${t.text}` : t.text,
      start: t.due,
      end: next(t.due),
      allDay: true,
      category: 'Frist',
      source: 'frist',
      path: t.path,
    });
  }
  for (const c of courses) {
    for (const d of c.dates) {
      out.push({
        id: `kurs:${c.path}:${d.key}:${d.date}`,
        title: `${d.label} · ${c.title.split(' – ')[0]}`,
        start: d.date,
        end: next(d.date),
        allDay: true,
        category: 'Kurs',
        source: 'frist',
        path: c.path,
      });
    }
  }
  return out.filter((e) => overlaps(e, range));
}

/**
 * Sucht die neueste .ics-Datei unter dir (Vault-relativ). „Neueste“ = Pfad absteigend (Ordner wie
 * „2026-10-19-14“ sortieren nach Datum und Lauf), bei Gleichstand die jüngere Änderungszeit.
 */
export async function findNewestIcs(
  vaultPath: string,
  dir: string,
  ignored: IgnoreMatcher,
): Promise<{ path: string; mtime: number } | null> {
  const found: { path: string; mtime: number }[] = [];
  const walk = async (rel: string, depth: number) => {
    if (depth > 4) return;
    let entries;
    try {
      entries = await readdir(join(vaultPath, rel), { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const child = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) {
        if (!ignored(child, true)) await walk(child, depth + 1);
      } else if (e.isFile() && e.name.toLowerCase().endsWith('.ics') && !ignored(child)) {
        const info = await stat(join(vaultPath, child)).catch(() => null);
        if (info) found.push({ path: child, mtime: info.mtimeMs });
      }
    }
  };
  await walk(dir.replace(/^\/+|\/+$/g, ''), 0);
  found.sort((a, b) => b.path.localeCompare(a.path) || b.mtime - a.mtime);
  return found[0] ?? null;
}

/** Zwischenspeicher für geparste Kalenderdateien: neu lesen nur, wenn sich die Datei geändert hat. */
export function createIcsCache(vaultPath: string) {
  let cached: { path: string; mtime: number; content: string } | null = null;
  return async (file: { path: string; mtime: number }): Promise<string> => {
    if (cached && cached.path === file.path && cached.mtime === file.mtime) return cached.content;
    const content = await readFile(join(vaultPath, ...file.path.split('/')), 'utf8');
    cached = { ...file, content };
    return content;
  };
}
