// Pflichtfelder je Notiz-Typ (siehe docs/PLAN.md, Abschnitt Datenschicht).
// Nichts wird abgelehnt: Fehlt etwas, landet die Notiz in der Liste „Aufräumen“.
// Phase 2 nutzt dieselben Schemas für writeNote().

import { z } from 'zod';
import { jobStatus, projectStatus } from './typemap';
import type { ParsedNote } from './types';
import { finalGrade, parseResults } from './results';
import { courseDates } from './views';

const text = z.string().trim().min(1);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}/, 'Datum im Format JJJJ-MM-TT');
const listOrText = z.union([z.array(z.unknown()).min(1), text]);

interface Field {
  schema: z.ZodType;
  hint?: string;
  /** Darf fehlen; wenn vorhanden, wird er trotzdem geprüft. */
  optional?: boolean;
}

const enumField = (values: readonly [string, ...string[]]): Field => ({
  schema: z.enum(values),
  hint: `erlaubt: ${values.join(', ')}`,
});

export const NOTE_TYPES = {
  // M2 (IDEEN.md): Pflicht nur Titel und Status. Nächster Schritt und Frist kommen aus den Aufgaben.
  project: {
    title: { schema: text },
    status: {
      schema: z.unknown().refine((v) => projectStatus(v) !== null),
      hint: 'erlaubt: idea, active, paused, done (oder geplant, aktiv, pausiert, abgeschlossen)',
    },
    repo: { schema: z.string().regex(/^[\w.-]+\/[\w.-]+$/), hint: 'Format owner/name', optional: true },
    next_action: { schema: text, optional: true },
    due: { schema: isoDate, hint: 'JJJJ-MM-TT', optional: true },
  },
  goal: {
    title: { schema: text },
    horizon: enumField(['quarter', 'year', 'life']),
    progress: { schema: z.number().min(0).max(100), hint: 'Zahl von 0 bis 100' },
    projects: { schema: listOrText, hint: 'Links auf Projekte, z. B. ["[[Cortex]]"]' },
  },
  course: {
    title: { schema: text },
    semester: { schema: z.union([text, z.number()]) },
    ects: { schema: z.number().positive(), hint: 'Zahl größer 0' },
    grade: { schema: z.union([z.number(), text]) },
    deadlines: { schema: z.union([z.array(z.unknown()), isoDate]) },
  },
  daily: {
    date: { schema: isoDate, hint: 'JJJJ-MM-TT' },
    top3: { schema: listOrText },
  },
  'agent-report': {
    agent: { schema: text },
    run_at: { schema: isoDate, hint: 'Datum oder ISO-Zeit' },
    summary: { schema: text },
  },
  job: {
    company: { schema: text },
    role: { schema: text },
    status: {
      schema: z.unknown().refine((v) => jobStatus(v) !== null),
      hint: 'erlaubt: gemerkt, beworben, gespräch, angebot, absage (oder new, applied, interview, offer, rejected)',
    },
    url: { schema: z.url(), hint: 'vollständige Adresse mit https://' },
  },
  // „note“: Tags und Links werden im ganzen Text gesucht, nicht nur im Frontmatter.
  note: {},
} satisfies Record<string, Record<string, Field>>;

export type NoteType = keyof typeof NOTE_TYPES;

export function isKnownType(type: string | null): type is NoteType {
  return type !== null && Object.hasOwn(NOTE_TYPES, type);
}

function isMissing(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.trim() === '') ||
    (Array.isArray(value) && value.length === 0)
  );
}

/**
 * Prüft eine Notiz gegen die Pflichtfelder ihres Typs.
 * Der Titel gilt auch ohne Frontmatter-Feld als vorhanden (Dateiname oder erste Überschrift).
 */
export function noteIssues(note: ParsedNote): string[] {
  const issues: string[] = [];
  if (note.frontmatterError) issues.push(`Frontmatter ist kein gültiges YAML: ${note.frontmatterError}`);
  if (!isKnownType(note.type)) return issues;

  const fields: Record<string, Field> = NOTE_TYPES[note.type];
  const fm = note.frontmatter;
  // Deutsche Feldnamen gelten wie die englischen. Titel und Datum dürfen aus dem Dateinamen kommen (D1).
  const fileDate = /(\d{4}-\d{2}-\d{2})[^/]*\.md$/i.exec(note.path)?.[1];
  const values: Record<string, unknown> = {
    ...fm,
    title: fm.title ?? fm.titel ?? note.title,
    date: fm.date ?? fm.datum ?? fileDate,
  };
  // Note: Feld grade oder note, sonst die Zeile „Gesamtnote“ in der Tabelle „Ergebnisse“ (N3).
  if (note.type === 'course' && isMissing(values.grade)) {
    values.grade = fm.note ?? finalGrade(parseResults(note.body)) ?? undefined;
  }
  // Kurstermine wie klausurdatum oder assignment_abgabe zählen als deadlines.
  if (note.type === 'course' && isMissing(values.deadlines)) {
    const dates = courseDates(fm);
    if (dates.length) values.deadlines = dates.map((d) => d.date);
  }

  for (const [key, field] of Object.entries(fields)) {
    const value = values[key];
    if (isMissing(value)) {
      if (!field.optional) issues.push(`${key} fehlt`);
    } else if (!field.schema.safeParse(value).success) {
      const shown = typeof value === 'string' ? `„${value}“` : JSON.stringify(value);
      issues.push(`${key} ungültig: ${shown}${field.hint ? ` (${field.hint})` : ''}`);
    }
  }

  // Nur ausdrücklich `type: note`. Eigene Typen des Vaults (quelle, thema, …) werden nicht auf Tags und Links geprüft:
  // Die Vault-Regeln verlangen keine Mindestzahl an Links.
  if (note.type === 'note' && note.kind === null) {
    if (note.tags.length === 0) issues.push('keine Tags');
    if (note.links.length === 0) issues.push('keine Links (verwaiste Notiz)');
  }
  return issues;
}
