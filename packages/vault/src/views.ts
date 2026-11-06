// Fertige Sichten für die Screens Projekte, Uni und Ziele. Reine Funktionen über Index-Daten,
// damit sie ohne Dateisystem testbar sind.

import { frontmatterLinks } from './links';
import { finalGrade, type CourseResult } from './results';
import { jobStatus, projectStatus, type JobStatus, type ProjectStatus } from './typemap';
import type { Frontmatter, NoteSummary, TaskRow } from './types';

type TypedNote = NoteSummary & { frontmatter: Frontmatter };

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const ISO = /^\d{4}-\d{2}-\d{2}/;

const OPEN = new Set(['open', 'in-progress']);

function byDue(a: TaskRow, b: TaskRow): number {
  if (a.due && b.due) return a.due.localeCompare(b.due);
  if (a.due) return -1;
  if (b.due) return 1;
  return a.path.localeCompare(b.path) || a.line - b.line;
}

// ---------------------------------------------------------------------------------------------
// Projekte

export interface ProjectView {
  path: string;
  title: string;
  /** Spalte im Board; null = Status unbekannt oder fehlt. */
  status: ProjectStatus | null;
  statusText: string | null;
  /** Projekt-ID wie „P0004“, wenn vorhanden. */
  id: string | null;
  tags: string[];
  repo: string | null;
  /** Nächster Schritt: Frontmatter `next_action`, sonst die nächste offene Aufgabe. */
  next: { text: string; due: string | null; task: TaskRow | null } | null;
  due: string | null;
  openTasks: number;
  doneTasks: number;
  issues: string[];
  mtime: number;
  /** Frontmatter aktualisiert/updated (JJJJ-MM-TT), falls gesetzt */
  updated: string | null;
}

/** Aufgaben gehören zu einem Projekt, wenn sie in seiner Notiz stehen oder seine ID in der Bereich-Spalte tragen. */
export function projectTasks(project: { path: string; id: string | null }, tasks: TaskRow[]): TaskRow[] {
  return tasks.filter((t) => t.path === project.path || (project.id !== null && t.projects?.includes(project.id)));
}

export function buildProjects(notes: TypedNote[], tasks: TaskRow[]): ProjectView[] {
  return notes
    .filter((n) => n.type === 'project')
    .map((n) => {
      const fm = n.frontmatter;
      // ID aus dem Frontmatter, sonst vom Titelanfang („P0007 – Global Business“).
      const id = str(fm.id) ?? /^(P\d{3,})\b/.exec(n.title)?.[1] ?? null;
      const mine = projectTasks({ path: n.path, id }, tasks);
      const open = mine.filter((t) => OPEN.has(t.status)).sort(byDue);
      const first = open[0] ?? null;
      const fmNext = str(fm.next_action);
      const fmDue = str(fm.due);
      const next = fmNext
        ? { text: fmNext, due: fmDue && ISO.test(fmDue) ? fmDue.slice(0, 10) : null, task: null }
        : first
          ? { text: first.text, due: first.due ?? null, task: first }
          : null;
      return {
        path: n.path,
        title: n.title,
        status: projectStatus(fm.status),
        statusText: str(fm.status),
        id,
        tags: n.tags,
        repo: str(fm.repo),
        next,
        due: (fmDue && ISO.test(fmDue) ? fmDue.slice(0, 10) : null) ?? next?.due ?? null,
        openTasks: open.length,
        doneTasks: mine.filter((t) => t.status === 'done').length,
        issues: n.issues,
        mtime: n.mtime,
        updated: (str(fm.aktualisiert) ?? str(fm.updated) ?? str(fm.geaendert))?.slice(0, 10) ?? null,
      };
    });
}

// ---------------------------------------------------------------------------------------------
// Kurse (Uni)

export interface CourseDate {
  label: string;
  date: string;
  /** Frontmatter-Feld, aus dem der Termin stammt. */
  key: string;
}

export interface CourseView {
  path: string;
  title: string;
  semester: string | null;
  ects: number | null;
  grade: string | null;
  /** Lehrveranstaltungsnummer, falls im Frontmatter (lv_nummer, lv, nummer). */
  code: string | null;
  dates: CourseDate[];
  openTasks: TaskRow[];
  /** Ergebnisse aus der Tabelle „Ergebnisse“ in der Kursnotiz */
  results: CourseResult[];
  tags: string[];
  issues: string[];
}

// Datumsfelder, die keine Termine sind.
const META_DATES = new Set(['created', 'updated', 'erstellt', 'aktualisiert', 'date', 'datum', 'standdatum', 'erfasst_am']);

/** „quiz_1_ende“ → „Quiz 1 Ende“, „klausurdatum“ → „Klausur“. */
export function dateLabel(key: string): string {
  const words = key
    .replace(/datum$/i, '')
    .replace(/_datum$/i, '')
    .split(/[_\s-]+/)
    .filter(Boolean);
  if (words.length === 0) return 'Termin';
  return words.map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(' ');
}

export function courseDates(fm: Frontmatter): CourseDate[] {
  const out: CourseDate[] = [];
  for (const [key, value] of Object.entries(fm)) {
    const k = key.toLowerCase();
    if (META_DATES.has(k)) continue;
    if (k === 'deadlines' || k === 'fristen' || k === 'termine') {
      const list = Array.isArray(value) ? value : [value];
      for (const v of list) {
        if (typeof v === 'string' && ISO.test(v)) out.push({ label: 'Abgabe', date: v.slice(0, 10), key });
        else if (v && typeof v === 'object') {
          const o = v as Record<string, unknown>;
          const d = str(o.date) ?? str(o.datum) ?? str(o.due);
          if (d && ISO.test(d)) out.push({ label: str(o.title) ?? str(o.label) ?? 'Abgabe', date: d.slice(0, 10), key });
        }
      }
      continue;
    }
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) out.push({ label: dateLabel(key), date: value, key });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label, 'de'));
}

export function buildCourses(
  notes: TypedNote[],
  tasks: TaskRow[],
  resultsOf: (path: string) => CourseResult[] = () => [],
): CourseView[] {
  return notes
    .filter((n) => n.type === 'course')
    .map((n) => {
      const fm = n.frontmatter;
      const results = resultsOf(n.path);
      const grade = fm.grade ?? fm.note ?? finalGrade(results);
      return {
        path: n.path,
        title: n.title,
        semester: str(fm.semester) ?? (num(fm.semester) !== null ? String(fm.semester) : null),
        ects: num(fm.ects),
        grade: grade === null || grade === undefined || grade === '' ? null : String(grade),
        code: str(fm.lv_nummer) ?? str(fm.lv) ?? (num(fm.lv_nummer) !== null ? String(fm.lv_nummer) : null),
        dates: courseDates(fm),
        openTasks: tasks.filter((t) => t.path === n.path && OPEN.has(t.status)).sort(byDue),
        results,
        tags: n.tags,
        issues: n.issues,
      };
    });
}

// ---------------------------------------------------------------------------------------------
// Ziele (Notizen mit type: goal; die Ziele-Datei liest goals.ts)

export interface GoalNoteView {
  path: string;
  title: string;
  horizon: string | null;
  progress: number | null;
  /** Verlinkte Projekte als Linkziele, z. B. „Cortex“. */
  projects: string[];
  issues: string[];
}

export function buildGoalNotes(notes: TypedNote[]): GoalNoteView[] {
  const order = ['quarter', 'year', 'life'];
  return notes
    .filter((n) => n.type === 'goal')
    .map((n) => {
      const fm = n.frontmatter;
      const progress = num(fm.progress);
      return {
        path: n.path,
        title: n.title,
        horizon: str(fm.horizon),
        progress: progress === null ? null : Math.max(0, Math.min(100, progress)),
        projects: frontmatterLinks(fm.projects).map((l) => l.target),
        issues: n.issues,
      };
    })
    .sort(
      (a, b) =>
        (order.indexOf(a.horizon ?? '') + 1 || 9) - (order.indexOf(b.horizon ?? '') + 1 || 9) ||
        a.title.localeCompare(b.title, 'de'),
    );
}

// ---------------------------------------------------------------------------------------------
// Bewerbungen (type: job bzw. typ: bewerbung)

export interface JobView {
  path: string;
  title: string;
  company: string | null;
  role: string | null;
  /** Einheitlicher Status; null = unbekannt */
  status: JobStatus | null;
  statusText: string | null;
  url: string | null;
  score: number | null;
  issues: string[];
  mtime: number;
}

export function buildJobs(notes: TypedNote[]): JobView[] {
  return notes
    .filter((n) => n.type === 'job')
    .map((n) => {
      const fm = n.frontmatter;
      return {
        path: n.path,
        title: n.title,
        company: str(fm.company) ?? str(fm.firma) ?? str(fm.unternehmen),
        role: str(fm.role) ?? str(fm.rolle) ?? str(fm.stelle),
        status: jobStatus(fm.status),
        statusText: str(fm.status),
        url: str(fm.url) ?? str(fm.link),
        score: num(fm.score),
        issues: n.issues,
        mtime: n.mtime,
      };
    })
    .sort((a, b) => b.mtime - a.mtime);
}
