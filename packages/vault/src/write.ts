// writeNote(): der einzige Weg, auf dem Cortex in den Vault schreibt (PLAN.md, Datenschicht).
// 1. Pfad und Inhalt prüfen (Zod, Frontmatter, Pflichtfelder dürfen nicht schlechter werden).
// 2. Konfliktschutz: Hat sich die Datei seit dem Lesen geändert (z. B. vom iPad), wird abgebrochen (M6).
// 3. Stand vorher in Git sichern, atomar schreiben (temporäre Datei + Umbenennen), Commit „cortex: …“.

import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import type { History } from './history';
import type { IgnoreMatcher } from './ignore';
import { parseNote } from './parse';
import { noteIssues } from './schema';
import { frontmatterSetSchema, setFrontmatter } from './frontmatter';
import { appendResultRow } from './results';
import { appendTaskRow, replaceCell, splitRow } from './table-tasks';

export type WriteErrorCode = 'invalid_path' | 'not_found' | 'conflict' | 'invalid_content' | 'history' | 'io';

export class WriteError extends Error {
  constructor(
    readonly code: WriteErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export const relPathSchema = z
  .string()
  .min(4)
  .max(500)
  .refine((p) => !p.includes('\\') && !p.startsWith('/') && !/^[a-z]:/i.test(p), 'Pfad relativ mit „/“')
  .refine((p) => p.split('/').every((s) => s !== '' && s !== '.' && s !== '..' && !s.startsWith('.')), 'Ungültiger Ordner')
  .refine((p) => p.toLowerCase().endsWith('.md'), 'Nur Markdown-Notizen');

export const writeRequestSchema = z.object({
  path: relPathSchema,
  content: z.string().max(2_000_000),
  /** sha256 des Inhalts, auf dem die Änderung beruht. null = Datei darf noch nicht existieren. */
  expected: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .nullable(),
  action: z.string().trim().min(1).max(200),
});
export type WriteRequest = z.infer<typeof writeRequestSchema>;

export interface WriteResult {
  path: string;
  commit: string;
  hash: string;
}

export const sha256 = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');

async function readIfExists(abs: string): Promise<string | null> {
  try {
    return await readFile(abs, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw new WriteError('io', `Datei nicht lesbar: ${String(err)}`);
  }
}

/** Umbenennen mit kurzen Wiederholungen: Dropbox und Virenscanner sperren Dateien unter Windows manchmal kurz. */
async function renameWithRetry(from: string, to: string): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      await rename(from, to);
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (attempt >= 6 || !['EPERM', 'EBUSY', 'EACCES'].includes(code ?? '')) throw err;
      await new Promise((r) => setTimeout(r, 80 * (attempt + 1)));
    }
  }
}

export interface WriterOptions {
  vaultPath: string;
  history: History;
  ignored: () => IgnoreMatcher;
}

export function createWriter({ vaultPath, history, ignored }: WriterOptions) {
  // Schreibvorgänge nacheinander, damit Git und Konfliktprüfung sich nicht überholen.
  let queue: Promise<unknown> = Promise.resolve();

  async function writeNow(input: WriteRequest): Promise<WriteResult> {
    const parsed = writeRequestSchema.safeParse(input);
    if (!parsed.success) throw new WriteError('invalid_path', parsed.error.issues[0]?.message ?? 'Ungültige Anfrage');
    const req = parsed.data;
    if (ignored()(req.path)) throw new WriteError('invalid_path', 'Dieser Ordner ist für Cortex gesperrt (.cortexignore)');

    const abs = join(vaultPath, ...req.path.split('/'));
    const current = await readIfExists(abs);
    if (req.expected === null && current !== null) throw new WriteError('conflict', 'Die Notiz gibt es schon');
    if (req.expected !== null) {
      if (current === null) throw new WriteError('not_found', 'Die Notiz gibt es nicht mehr');
      if (sha256(current) !== req.expected) {
        throw new WriteError('conflict', 'Die Notiz wurde inzwischen geändert (z. B. in Obsidian). Bitte neu laden.');
      }
    }

    // Inhalt prüfen: gültiges Frontmatter, keine neuen Lücken bei Pflichtfeldern. Ausnahme: Der Typ ändert sich
    // (z. B. thema → kurs). Dann gelten neue Pflichtfelder; was fehlt, steht danach unter „Aufräumen“.
    const next = parseNote(req.path, req.content);
    if (next.frontmatterError) throw new WriteError('invalid_content', `Frontmatter ungültig: ${next.frontmatterError}`);
    const old = current === null ? null : parseNote(req.path, current);
    const before = old ? noteIssues(old) : [];
    const added = noteIssues(next).filter((i) => !before.includes(i));
    const typeChanged = old !== null && old.type !== next.type;
    if (added.length && !typeChanged) throw new WriteError('invalid_content', `Pflichtfelder: ${added.join(', ')}`);

    try {
      await history.snapshot(req.path);
    } catch (err) {
      throw new WriteError('history', `Git-Historie nicht verfügbar: ${String((err as Error).message ?? err)}`);
    }

    // Atomar: erst eine versteckte Datei im selben Ordner (Obsidian, Remotely Save und Cortex ignorieren sie),
    // dann umbenennen. So sieht niemand eine halb geschriebene Notiz.
    const tmp = join(dirname(abs), `.cortex-${randomBytes(6).toString('hex')}.tmp`);
    try {
      if (current === null) await mkdir(dirname(abs), { recursive: true });
      await writeFile(tmp, req.content, 'utf8');
      await renameWithRetry(tmp, abs);
    } catch (err) {
      await unlink(tmp).catch(() => undefined);
      throw new WriteError('io', `Schreiben fehlgeschlagen: ${String(err)}`);
    }

    let commit: string;
    try {
      commit = await history.commit(req.path, req.action);
    } catch (err) {
      throw new WriteError('history', `Geschrieben, aber kein Commit: ${String((err as Error).message ?? err)}`);
    }
    return { path: req.path, commit, hash: sha256(req.content) };
  }

  return {
    writeNote(req: WriteRequest): Promise<WriteResult> {
      const job = queue.then(() => writeNow(req));
      queue = job.catch(() => undefined);
      return job;
    },
    async read(relPath: string): Promise<{ content: string; hash: string } | null> {
      const parsed = relPathSchema.safeParse(relPath);
      if (!parsed.success) throw new WriteError('invalid_path', 'Ungültiger Pfad');
      const content = await readIfExists(join(vaultPath, ...relPath.split('/')));
      return content === null ? null : { content, hash: sha256(content) };
    },
  };
}

export type Writer = ReturnType<typeof createWriter>;

// ---------------------------------------------------------------------------------------------
// Aufgaben abhaken

export const taskUpdateSchema = z.object({
  path: relPathSchema,
  line: z.number().int().positive(),
  /** Zeile, wie der Browser sie kennt (Task.raw). Weicht sie ab, wurde die Datei geändert. */
  expected: z.string().min(1).max(4000),
  done: z.boolean(),
  /** Nur Tabelle: exakter Status-Text, z. B. für „Rückgängig“ den vorherigen Wert. */
  statusText: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .refine((s) => !/[|\n\r]/.test(s), 'Ohne „|“ und Zeilenumbruch')
    .optional(),
});
export type TaskUpdate = z.infer<typeof taskUpdateSchema>;

const TASKS_EMOJI = /[📅⏳⌛🛫➕🔺⏫🔼🔽⏬🔁]/u;

/** Neue Zeile für eine abgehakte bzw. wieder geöffnete Aufgabe. Reine Funktion. */
export function toggledLine(
  line: string,
  task: { source?: 'checkbox' | 'table'; statusCol?: number },
  done: boolean,
  today: string,
  statusText?: string,
): string {
  if (task.source === 'table') {
    if (task.statusCol === undefined) throw new WriteError('invalid_content', 'Status-Spalte unbekannt');
    return replaceCell(line, task.statusCol, statusText ?? (done ? 'erledigt' : 'offen'));
  }
  const m = /^(\s*(?:[-*+]|\d+[.)])\s+\[)(.)(\]\s+)(.*)$/.exec(line);
  if (!m) throw new WriteError('invalid_content', 'Keine Aufgabenzeile');
  let rest = (m[4] ?? '').replace(/\s*✅️?\s*\d{4}-\d{2}-\d{2}/u, '');
  // Wie das Tasks-Plugin: Erledigt-Datum nur, wenn die Zeile schon Tasks-Felder trägt.
  if (done && TASKS_EMOJI.test(rest)) rest = `${rest.trimEnd()} ✅ ${today}`;
  return `${m[1]}${done ? 'x' : ' '}${m[3]}${rest}`;
}

/** Datum „heute“ in der Zeitzone des Nutzers (JJJJ-MM-TT). */
export function todayIn(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export async function updateTask(writer: Writer, input: TaskUpdate, timeZone: string) {
  const req = taskUpdateSchema.parse(input);
  const file = await writer.read(req.path);
  if (!file) throw new WriteError('not_found', 'Die Notiz gibt es nicht mehr');

  const eol = file.content.includes('\r\n') ? '\r\n' : '\n';
  const lines = file.content.split(/\r?\n/);
  const current = lines[req.line - 1];
  if (current === undefined || current.trim() !== req.expected.trim()) {
    throw new WriteError('conflict', 'Die Aufgabe wurde inzwischen geändert (z. B. in Obsidian). Bitte neu laden.');
  }
  const task = parseNote(req.path, file.content).tasks.find((t) => t.line === req.line);
  if (!task) throw new WriteError('invalid_content', 'In dieser Zeile steht keine Aufgabe');

  lines[req.line - 1] = toggledLine(current, task, req.done, todayIn(timeZone), req.statusText);
  const content = lines.join(eol);
  const verb = req.done ? 'erledigt' : 'wieder offen';
  const label = task.id ? `${task.id} ${task.text}` : task.text;
  const result = await writer.writeNote({
    path: req.path,
    content,
    expected: file.hash,
    action: `Aufgabe ${verb}: ${label.slice(0, 120)}`,
  });
  const updated = parseNote(req.path, content).tasks.find((t) => t.line === req.line) ?? null;
  return { ...result, task: updated, previousStatusText: task.statusText ?? null };
}

// ---------------------------------------------------------------------------------------------
// Neue Frist für eine Aufgabe (Nachfrage „überfällig“)

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Datum im Format JJJJ-MM-TT');

export const taskRescheduleSchema = z.object({
  path: relPathSchema,
  line: z.number().int().positive(),
  expected: z.string().min(1).max(4000),
  due: isoDay,
});
export type TaskReschedule = z.infer<typeof taskRescheduleSchema>;

const germanDay = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

/**
 * Frist in einer Zelle ersetzen und den Rest stehen lassen („14.11.2026; Plan vom 02.11.2026“ → nur das erste
 * Datum ändert sich). Ohne Datum kommt die neue Frist vor den bisherigen Text.
 */
export function rescheduledCell(cell: string, due: string): string {
  const text = cell.trim();
  if (!text || text === '—' || text === '-') return germanDay(due);
  const re = /(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\.(\d{1,2})\.(\d{4})/g;
  for (const m of text.matchAll(re)) {
    if (/\b(vom|seit)\s*$/i.test(text.slice(Math.max(0, m.index - 8), m.index))) continue;
    const replacement = m[1] ? due : germanDay(due);
    return text.slice(0, m.index) + replacement + text.slice(m.index + m[0].length);
  }
  return `${germanDay(due)}; ${text}`;
}

/** Neue Zeile mit geänderter Frist. Checkbox: 📅 bzw. [due:: …] ersetzen oder 📅 anhängen. */
export function rescheduledLine(line: string, task: { source?: 'checkbox' | 'table'; dueCol?: number }, due: string): string {
  if (task.source === 'table') {
    if (task.dueCol === undefined) throw new WriteError('invalid_content', 'Die Tabelle hat keine Frist-Spalte');
    return replaceCell(line, task.dueCol, rescheduledCell(splitRow(line)[task.dueCol] ?? '', due));
  }
  if (/📅\s*\d{4}-\d{2}-\d{2}/u.test(line)) return line.replace(/📅\s*\d{4}-\d{2}-\d{2}/u, `📅 ${due}`);
  if (/\[due::\s*[^\]]*\]/.test(line)) return line.replace(/\[due::\s*[^\]]*\]/, `[due:: ${due}]`);
  return `${line.trimEnd()} 📅 ${due}`;
}

export async function rescheduleTask(writer: Writer, input: TaskReschedule) {
  const req = taskRescheduleSchema.parse(input);
  const file = await writer.read(req.path);
  if (!file) throw new WriteError('not_found', 'Die Notiz gibt es nicht mehr');
  const eol = file.content.includes('\r\n') ? '\r\n' : '\n';
  const lines = file.content.split(/\r?\n/);
  const current = lines[req.line - 1];
  if (current === undefined || current.trim() !== req.expected.trim()) {
    throw new WriteError('conflict', 'Die Aufgabe wurde inzwischen geändert (z. B. in Obsidian). Bitte neu laden.');
  }
  const task = parseNote(req.path, file.content).tasks.find((t) => t.line === req.line);
  if (!task) throw new WriteError('invalid_content', 'In dieser Zeile steht keine Aufgabe');
  lines[req.line - 1] = rescheduledLine(current, task, req.due);
  const content = lines.join(eol);
  const label = task.id ? `${task.id} ${task.text}` : task.text;
  const result = await writer.writeNote({
    path: req.path,
    content,
    expected: file.hash,
    action: `Neue Frist ${germanDay(req.due)}: ${label.slice(0, 120)}`,
  });
  return { ...result, task: parseNote(req.path, content).tasks.find((t) => t.line === req.line) ?? null };
}

// ---------------------------------------------------------------------------------------------
// Prüfungsergebnis in die Kursnotiz (Tabelle „Ergebnisse“)

export const courseResultSchema = z.object({
  path: relPathSchema,
  label: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .refine((s) => !/[\r\n]/.test(s), 'Ohne Zeilenumbruch'),
  date: isoDay.nullable().optional(),
  result: z
    .string()
    .trim()
    .min(1, 'Bitte ein Ergebnis eintragen')
    .max(80)
    .refine((s) => !/[\r\n]/.test(s), 'Ohne Zeilenumbruch'),
});
export type CourseResultInput = z.infer<typeof courseResultSchema>;

export async function addCourseResult(writer: Writer, input: CourseResultInput) {
  const req = courseResultSchema.parse(input);
  const file = await writer.read(req.path);
  if (!file) throw new WriteError('not_found', 'Die Kursnotiz gibt es nicht mehr');
  let content: string;
  try {
    content = appendResultRow(file.content, req);
  } catch (err) {
    throw new WriteError('conflict', err instanceof Error ? err.message : String(err));
  }
  const course = parseNote(req.path, file.content).title;
  return writer.writeNote({
    path: req.path,
    content,
    expected: file.hash,
    action: `Ergebnis eingetragen: ${req.label} (${course}) ${req.result}`.slice(0, 200),
  });
}

// ---------------------------------------------------------------------------------------------
// Frontmatter-Felder setzen (z. B. typ: kurs)

export const frontmatterUpdateSchema = z.object({
  path: relPathSchema,
  set: frontmatterSetSchema,
  /** sha256 des bekannten Inhalts; ohne Angabe gilt der aktuelle Stand auf der Platte. */
  expected: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .optional(),
});
export type FrontmatterUpdate = z.infer<typeof frontmatterUpdateSchema>;

export async function updateFrontmatter(writer: Writer, input: FrontmatterUpdate) {
  const req = frontmatterUpdateSchema.parse(input);
  const file = await writer.read(req.path);
  if (!file) throw new WriteError('not_found', 'Die Notiz gibt es nicht mehr');
  if (req.expected && req.expected !== file.hash) {
    throw new WriteError('conflict', 'Die Notiz wurde inzwischen geändert (z. B. in Obsidian). Bitte neu laden.');
  }
  let content: string;
  try {
    content = setFrontmatter(file.content, req.set);
  } catch (err) {
    throw new WriteError('invalid_content', err instanceof Error ? err.message : String(err));
  }
  const summary = Object.entries(req.set)
    .map(([k, v]) => `${k}=${String(v)}`)
    .join(', ');
  return writer.writeNote({ path: req.path, content, expected: file.hash, action: `Frontmatter: ${summary}`.slice(0, 200) });
}

// ---------------------------------------------------------------------------------------------
// Neue Aufgabe in der Aufgabentabelle

export const taskCreateSchema = z.object({
  /** Notiz mit der Aufgabentabelle, z. B. planung/aufgaben.md */
  path: relPathSchema,
  text: z.string().trim().min(2).max(300),
  area: z.string().trim().max(120).optional(),
  /** Frist als Text, wie in der Tabelle üblich (z. B. „14.11.2026“) */
  dueText: z.string().trim().max(200).optional(),
});
export type TaskCreate = z.infer<typeof taskCreateSchema>;

export async function createTableTask(writer: Writer, input: TaskCreate) {
  const req = taskCreateSchema.parse(input);
  const file = await writer.read(req.path);
  if (!file) throw new WriteError('not_found', 'Die Aufgabenliste gibt es nicht');
  const next = appendTaskRow(file.content, req);
  if (!next) throw new WriteError('invalid_content', 'In dieser Notiz gibt es keine Aufgabentabelle mit ID-Spalte');
  const result = await writer.writeNote({
    path: req.path,
    content: next.content,
    expected: file.hash,
    action: `Aufgabe angelegt: ${next.id} ${req.text}`.slice(0, 200),
  });
  return { ...result, id: next.id };
}
