// Kalender-Helfer für Server und Browser: Zeitzone, Wochen, Kategorien.

import type { CalendarEvent } from '@cortex/vault';

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Montag der Woche von iso. */
export function weekStart(iso: string): string {
  const dow = (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(iso, -dow);
}

export function isoWeek(iso: string): number {
  const d = new Date(`${iso}T12:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const jan4 = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d.getTime() - jan4.getTime()) / 86400000 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
}

/** Erster Tag des Monatsrasters (Montag vor oder am 1.) und 42 Tage. */
export function monthGrid(iso: string): { from: string; to: string; month: string } {
  const first = `${iso.slice(0, 7)}-01`;
  const from = weekStart(first);
  return { from, to: addDays(from, 42), month: iso.slice(0, 7) };
}

export function localDate(isoTime: string, timeZone: string): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(isoTime),
  );
}

export function localTime(isoTime: string, timeZone: string): string {
  return new Intl.DateTimeFormat('de-AT', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(
    new Date(isoTime),
  );
}

/** Tag(e), an denen ein Termin in der Anzeige erscheint (ganztägig mehrtägig: jeder Tag). */
export function eventDays(e: CalendarEvent, timeZone: string): string[] {
  if (!e.allDay) return [localDate(e.start, timeZone)];
  const days: string[] = [];
  for (let d = e.start; d < e.end && days.length < 60; d = addDays(d, 1)) days.push(d);
  return days.length ? days : [e.start];
}

export function dayLabel(iso: string, opts: Intl.DateTimeFormatOptions): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('de-AT', { ...opts, timeZone: 'UTC' });
}

// Kategorien des Vault-Kalenders (z. B. UNI, UNI-RESERVE, CYBER, SPORT-GYM, WEG, FRIST) in Gruppen mit Farbe.
export interface CategoryGroup {
  id: string;
  label: string;
  color: string;
}

const GROUPS: (CategoryGroup & { match: RegExp })[] = [
  { id: 'frist', label: 'Fristen', color: 'var(--danger-fg)', match: /^frist/i },
  { id: 'uni', label: 'Uni', color: 'var(--type-course)', match: /^(uni|kurs|vorlesung|prüfung)/i },
  { id: 'sport', label: 'Sport', color: 'var(--type-daily)', match: /^sport/i },
  { id: 'cyber', label: 'Cyber', color: 'var(--type-agent)', match: /^cyber/i },
  { id: 'weg', label: 'Wege', color: 'var(--type-note)', match: /^(weg|reise|bahn)/i },
];
const OTHER: CategoryGroup = { id: 'sonst', label: 'Sonstiges', color: 'var(--type-project)' };

export function categoryGroup(category: string | undefined): CategoryGroup {
  if (!category) return OTHER;
  return GROUPS.find((g) => g.match.test(category)) ?? OTHER;
}

/** Lesbarer Name einer Einzelkategorie: „UNI-RESERVE“ → „Uni-Reserve“, „SPORT-GYM“ → „Sport · Gym“. */
export function categoryLabel(category: string | undefined): string | null {
  if (!category) return null;
  const words = category
    .toLowerCase()
    .split(/[-_ ]+/)
    .filter(Boolean);
  const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
  if (words[0] === 'sport' && words[1]) return `Sport · ${cap(words.slice(1).join(' '))}`;
  return words.map(cap).join('-');
}
