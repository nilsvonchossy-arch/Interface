// Nachfragen (IDEEN.md, Abschnitt 11): Das Gehirn fragt im passenden Tab nach, was fehlt.
// Regeln statt KI: kostet nichts, braucht keinen Schlüssel und ist vorhersagbar.
//
// - Ergebnis nach Prüfung (Uni): Termin wie Quiz, Klausur oder Abgabe ist vorbei, in „Ergebnisse“ steht nichts.
// - Endnote (Uni): Alle Prüfungstermine eines Kurses sind vorbei, eine Note fehlt.
// - Überfällige Aufgaben (Todos): Erledigt oder neue Frist?
// - Fehlende Angaben (Uni, Projekte, Ziele): Pflichtfelder, die sich mit einer Eingabe füllen lassen.
// - Projekte ohne Bewegung (Projekte): aktiv, aber seit 14 Tagen nicht aktualisiert.
//
// Jede Antwort schreibt über writeNote() mit Commit. „Später“ und „Nicht mehr fragen“ speichert die App außerhalb
// des Vaults (question-state.ts).

import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { CourseResult } from './results';
import { FINAL_GRADE_LABEL } from './results';
import type { NoteSummary, TaskRow } from './types';
import type { CourseView, ProjectView } from './views';

export type QuestionScreen = '/uni' | '/todos' | '/projekte' | '/ziele';
export type QuestionKind = 'result' | 'grade' | 'overdue' | 'field' | 'stale';

export interface QuestionInput {
  type: 'text' | 'number' | 'date' | 'select';
  label: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
}

export interface QuestionAction {
  id: string;
  label: string;
  /** Braucht eine Eingabe (z. B. Note, neues Datum) */
  input?: QuestionInput;
}

export type QuestionTarget =
  | { kind: 'result'; path: string; label: string; date: string }
  | { kind: 'grade'; path: string }
  | { kind: 'overdue'; path: string; line: number; raw: string }
  | { kind: 'field'; path: string; field: string; valueType: 'number' | 'text' | 'select' }
  | { kind: 'stale'; path: string; english: boolean };

export interface Question {
  id: string;
  kind: QuestionKind;
  screen: QuestionScreen;
  /** Die Frage, z. B. „Wie lief Quiz 1?“ */
  title: string;
  /** Kontext, z. B. „Statistik · am Mi 25.11.“ */
  detail: string;
  /** Notiz, um die es geht */
  path: string;
  /** Höher = weiter oben */
  priority: number;
  actions: QuestionAction[];
  target: QuestionTarget;
}

export interface QuestionInputs {
  today: string;
  courses: CourseView[];
  tasks: TaskRow[];
  projects: ProjectView[];
  notes: NoteSummary[];
}

/** Termine, nach denen es ein Ergebnis gibt. „Quiz 1 start“ oder „Anmeldung“ zählen nicht. */
const EXAM = /(quiz|klausur|prüfung|pruefung|test|abgabe|assignment|präsentation|praesentation|exam|referat|hausarbeit)/i;
const NOT_EXAM = /(start|beginn|anmeldung|freischaltung|öffnet|oeffnet)\b/i;
/** Wie weit zurück nach Ergebnissen gefragt wird. */
const RESULT_WINDOW_DAYS = 120;
const STALE_DAYS = 14;
const OVERDUE_WINDOW_DAYS = 90;

const hash = (s: string) => createHash('sha1').update(s).digest('hex').slice(0, 10);

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}

const WEEKDAY = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
function dayText(iso: string, today: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  const n = daysBetween(iso, today);
  const when = n === 0 ? 'heute' : n === 1 ? 'gestern' : `vor ${n} Tagen`;
  return `${WEEKDAY[d.getUTCDay()]} ${d.getUTCDate()}.${d.getUTCMonth() + 1}. (${when})`;
}

/** „Quiz 1 ende“ → „Quiz 1“, „Assignment abgabe“ → „Assignment“, „Klausur“ bleibt. */
export function examLabel(label: string): string {
  const cut = label.replace(/\s+(ende|end|abgabe|termin|datum|frist|deadline)$/i, '').trim();
  return cut || label;
}

/** „Statistik – LV 1 – WS“ → „Statistik“; „P0003 – AI lernen“ → „AI lernen“ (die ID allein sagt nichts). */
export const shortTitle = (t: string) => {
  const withoutId = t.replace(/^[A-Z]\d{3,}\s*[–-]\s*/, '');
  return withoutId.split(' – ')[0]!.trim() || t;
};
const hasResult = (results: CourseResult[], label: string) =>
  results.some((r) => r.label.trim().toLowerCase() === label.toLowerCase());

const SAVE_RESULT: QuestionAction = {
  id: 'save',
  label: 'Eintragen',
  input: { type: 'text', label: 'Ergebnis', placeholder: 'z. B. 8/10 Punkte oder 1,7' },
};

/** Fehlende Felder, die sich mit einer Eingabe füllen lassen. Die Note kommt über die Prüfungen. */
const FIELDS: Record<string, Record<string, { label: string; input: QuestionInput; valueType: 'number' | 'text' | 'select' }>> = {
  course: {
    ects: {
      label: 'ECTS',
      valueType: 'number',
      input: { type: 'number', label: 'ECTS', placeholder: 'z. B. 6', min: 0.5, max: 60 },
    },
    semester: {
      label: 'Semester',
      valueType: 'text',
      input: { type: 'text', label: 'Semester', placeholder: 'z. B. WS 2026/27' },
    },
  },
  project: {
    status: {
      label: 'Status',
      valueType: 'select',
      input: {
        type: 'select',
        label: 'Status',
        options: [
          { value: 'aktiv', label: 'Aktiv' },
          { value: 'geplant', label: 'Geplant' },
          { value: 'pausiert', label: 'Pausiert' },
          { value: 'abgeschlossen', label: 'Abgeschlossen' },
        ],
      },
    },
  },
  goal: {
    horizon: {
      label: 'Zeithorizont',
      valueType: 'select',
      input: {
        type: 'select',
        label: 'Zeithorizont',
        options: [
          { value: 'quarter', label: 'Quartal' },
          { value: 'year', label: 'Jahr' },
          { value: 'life', label: 'Leben' },
        ],
      },
    },
    progress: {
      label: 'Fortschritt',
      valueType: 'number',
      input: { type: 'number', label: 'Fortschritt in %', placeholder: '0 bis 100', min: 0, max: 100 },
    },
  },
};
const FIELD_SCREEN: Record<string, QuestionScreen> = { course: '/uni', project: '/projekte', goal: '/ziele' };

export function buildQuestions(input: QuestionInputs): Question[] {
  const { today } = input;
  const out: Question[] = [];

  // Ergebnisse und Endnote
  for (const c of input.courses) {
    const exams = c.dates.filter((d) => EXAM.test(d.label) && !NOT_EXAM.test(d.label));
    for (const d of exams) {
      const age = daysBetween(d.date, today);
      const label = examLabel(d.label);
      if (age < 0 || age > RESULT_WINDOW_DAYS || hasResult(c.results, label)) continue;
      out.push({
        id: `result:${c.path}:${label.toLowerCase()}`,
        kind: 'result',
        screen: '/uni',
        title: `Wie lief ${label}?`,
        detail: `${shortTitle(c.title)} · ${dayText(d.date, today)}`,
        path: c.path,
        priority: 100 - Math.min(age, 60) / 100,
        actions: [SAVE_RESULT],
        target: { kind: 'result', path: c.path, label, date: d.date },
      });
    }
    const last = exams.at(-1);
    const hasFinal = c.grade !== null || c.results.some((r) => FINAL_GRADE_LABEL.test(r.label));
    if (last && last.date < today && !hasFinal && daysBetween(last.date, today) <= RESULT_WINDOW_DAYS) {
      out.push({
        id: `grade:${c.path}`,
        kind: 'grade',
        screen: '/uni',
        title: `Welche Endnote hast du in ${shortTitle(c.title)}?`,
        detail: 'Alle Prüfungstermine sind vorbei. Trag die Note ein, sobald sie da ist.',
        path: c.path,
        priority: 90,
        actions: [{ id: 'save', label: 'Eintragen', input: { type: 'text', label: 'Note', placeholder: 'z. B. 1,7' } }],
        target: { kind: 'grade', path: c.path },
      });
    }
  }

  // Überfällige Aufgaben
  for (const t of input.tasks) {
    if (!t.due || t.due >= today || (t.status !== 'open' && t.status !== 'in-progress')) continue;
    const late = daysBetween(t.due, today);
    if (late > OVERDUE_WINDOW_DAYS) continue;
    out.push({
      id: `overdue:${t.path}:${t.id ?? hash(t.text)}:${t.due}`,
      kind: 'overdue',
      screen: '/todos',
      title: `Ist „${t.text}“ erledigt?`,
      detail: `${t.id ? `${t.id} · ` : ''}war fällig ${dayText(t.due, today)}${t.area ? ` · ${t.area}` : ''}`,
      path: t.path,
      priority: 80 - Math.min(late, 60) / 100,
      actions: [
        { id: 'done', label: 'Erledigt' },
        { id: 'reschedule', label: 'Neue Frist', input: { type: 'date', label: 'Neue Frist' } },
      ],
      target: { kind: 'overdue', path: t.path, line: t.line, raw: t.raw },
    });
  }

  // Projekte ohne Bewegung
  for (const p of input.projects) {
    if (p.status !== 'active') continue;
    // Spätere von Frontmatter-Datum und Dateiänderung: Wer in Obsidian schreibt, wird nicht gefragt.
    const fileDay = new Date(p.mtime).toISOString().slice(0, 10);
    const fmDay = p.updated && /^\d{4}-\d{2}-\d{2}$/.test(p.updated) ? p.updated : null;
    const last = fmDay && fmDay > fileDay ? fmDay : fileDay;
    const idle = daysBetween(last, today);
    if (idle < STALE_DAYS) continue;
    out.push({
      id: `stale:${p.path}:${last}`,
      kind: 'stale',
      screen: '/projekte',
      title: `Wie steht ${shortTitle(p.title)}?`,
      detail: `Aktiv, aber seit ${idle} Tagen nicht aktualisiert${p.next ? ` · nächster Schritt: ${p.next.text}` : ''}`,
      path: p.path,
      priority: 60 + Math.min(idle, 90) / 100,
      actions: [
        { id: 'active', label: 'Läuft weiter' },
        { id: 'paused', label: 'Pausieren' },
        { id: 'done', label: 'Abschließen' },
      ],
      target: { kind: 'stale', path: p.path, english: /^(active|idea|paused|done)$/i.test(p.statusText ?? '') },
    });
  }

  // Fehlende Angaben
  for (const n of input.notes) {
    const fields = n.type ? FIELDS[n.type] : undefined;
    if (!fields) continue;
    for (const issue of n.issues) {
      const m = /^(\w+) (fehlt|ungültig)/.exec(issue);
      const spec = m ? fields[m[1]!] : undefined;
      if (!m || !spec) continue;
      out.push({
        id: `field:${n.path}:${m[1]}`,
        kind: 'field',
        screen: FIELD_SCREEN[n.type!]!,
        title: `${spec.label} für ${shortTitle(n.title)}?`,
        detail: m[2] === 'fehlt' ? 'Fehlt noch' : issue,
        path: n.path,
        priority: 40,
        actions: [{ id: 'save', label: 'Speichern', input: spec.input }],
        target: { kind: 'field', path: n.path, field: m[1]!, valueType: spec.valueType },
      });
    }
  }

  return out.sort((a, b) => b.priority - a.priority || a.title.localeCompare(b.title, 'de'));
}

// ---------------------------------------------------------------------------------------------
// Antworten prüfen

/** Prüft den eingegebenen Wert passend zur Eingabe. Gibt den Wert für das Frontmatter zurück. */
export function parseAnswer(input: QuestionInput, value: unknown): string | number {
  const text = z.string().trim().min(1, 'Bitte etwas eintragen').max(80, 'Höchstens 80 Zeichen');
  switch (input.type) {
    case 'text':
      return text.refine((s) => !/[\r\n|]/.test(s), 'Ohne „|“ und Zeilenumbruch').parse(value);
    case 'number': {
      const n = Number(text.parse(value).replace(',', '.'));
      return z
        .number({ error: 'Bitte eine Zahl' })
        .finite('Bitte eine Zahl')
        .min(input.min ?? -Infinity, `Mindestens ${input.min}`)
        .max(input.max ?? Infinity, `Höchstens ${input.max}`)
        .parse(Number.isNaN(n) ? undefined : n);
    }
    case 'date':
      return z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Bitte ein Datum')
        .parse(value);
    case 'select': {
      const allowed = (input.options ?? []).map((o) => o.value);
      return z.enum(allowed as [string, ...string[]], { error: 'Bitte eine Auswahl treffen' }).parse(value);
    }
  }
}

/** Status-Wert für „Pausieren“ und „Abschließen“ in der Sprache, die die Notiz schon nutzt. */
export function staleStatus(action: 'paused' | 'done', english: boolean): string {
  if (english) return action;
  return action === 'paused' ? 'pausiert' : 'abgeschlossen';
}

/** Antwort aus dem Browser: welche Frage, welcher Knopf, welcher Wert. */
export const questionAnswerSchema = z.object({
  id: z.string().min(1).max(600),
  action: z.string().min(1).max(40),
  value: z.union([z.string().max(200), z.number()]).optional(),
});
export type QuestionAnswer = z.infer<typeof questionAnswerSchema>;
