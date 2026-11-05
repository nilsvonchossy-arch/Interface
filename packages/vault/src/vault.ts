// Vault-Service: kompletter Scan beim Start, danach inkrementell per chokidar.
// Geschrieben wird nur über writeNote() (write.ts), mit Git-Historie außerhalb des Vaults.

import { watch, type FSWatcher } from 'chokidar';
import { readFile, readdir, stat } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import {
  createIcsCache,
  deadlineEvents,
  findNewestIcs,
  parseIcs,
  type CalendarEvent,
  type CalendarRange,
  type CalendarSourceInfo,
} from './calendar';
import { parseGoals, type GoalsFile } from './goals';
import { createHistory, type History } from './history';
import { CORTEXIGNORE, createIgnoreMatcher, type IgnoreMatcher } from './ignore';
import { VaultIndex, type FileMeta } from './indexer';
import { PARSER_VERSION, parseNote } from './parse';
import { noteIssues } from './schema';
import type { GraphData, NoteDetail, NoteSummary, ParsedNote, SearchHit, TaskRow, VaultEvent, VaultStats } from './types';
import { buildCourses, buildGoalNotes, buildProjects, type CourseView, type GoalNoteView, type ProjectView } from './views';
import {
  createTableTask,
  createWriter,
  updateFrontmatter,
  updateTask,
  type FrontmatterUpdate,
  type TaskCreate,
  type TaskUpdate,
  type WriteRequest,
  type WriteResult,
} from './write';

export interface VaultOptions {
  /** Pfad zum Obsidian-Vault. */
  vaultPath: string;
  /** Pfad zur SQLite-Datei des Index (nie im Vault) oder ":memory:". */
  dbPath: string;
  /** Datei-Watcher starten (Standard: true). */
  watch?: boolean;
  /** Polling statt nativer Datei-Ereignisse, z. B. für Netzlaufwerke. */
  polling?: boolean;
  /** Wartezeit, bis eine geänderte Datei gelesen wird (Obsidian speichert oft mehrfach). */
  debounceMs?: number;
  /** Git-Verzeichnis für die Historie der Schreibvorgänge. Muss außerhalb des Vaults liegen. */
  historyDir?: string;
  /** Ziele-Datei relativ zum Vault (Standard: me/ziele.md). */
  goalsPath?: string;
  /** Zeitzone für „heute“ beim Abhaken (Standard: Europe/Vienna). */
  timeZone?: string;
  /** Ordner im Vault, in dem der Vault seinen Kalender als .ics ablegt (Standard: outputs/kalender). */
  calendarDir?: string;
}

export interface Vault {
  readonly vaultPath: string;
  /** Erfüllt, sobald der erste Scan fertig ist und der Watcher läuft. */
  readonly ready: Promise<VaultStats>;
  list(): NoteSummary[];
  get(path: string): NoteDetail | null;
  search(query: string, limit?: number): SearchHit[];
  tasks(options?: { status?: 'open' | 'done' | 'all'; limit?: number }): TaskRow[];
  stats(): VaultStats;
  graph(): GraphData;
  projects(): ProjectView[];
  courses(): CourseView[];
  goals(): { file: GoalsFile | null; notes: GoalNoteView[] };
  /** Termine im Zeitraum: neueste Kalenderdatei des Vaults plus Fristen aus Aufgaben und Kursen. */
  calendar(range: CalendarRange): Promise<{ events: CalendarEvent[]; sources: CalendarSourceInfo[] }>;
  /** Schreibt eine Notiz (Zod-Prüfung, Konfliktschutz, atomar, Git-Commit). */
  writeNote(req: WriteRequest): Promise<WriteResult>;
  /** Hakt eine Aufgabe ab oder öffnet sie wieder. */
  updateTask(update: TaskUpdate): ReturnType<typeof updateTask>;
  /** Setzt einzelne Frontmatter-Felder, ohne den Rest der Notiz umzuformatieren. */
  updateFrontmatter(update: FrontmatterUpdate): Promise<WriteResult>;
  /** Neue Zeile in der Aufgabentabelle (nächste freie ID, Status offen). */
  createTask(task: TaskCreate): Promise<WriteResult & { id: string }>;
  /** Pfad der Aufgabentabelle des Vaults (typ: aufgabenregister), falls vorhanden. */
  taskRegisterPath(): string | null;
  /** Letzte Commits der Cortex-Historie. */
  history(limit?: number): ReturnType<History['log']>;
  subscribe(listener: (event: VaultEvent) => void): () => void;
  rescan(): Promise<VaultStats>;
  close(): Promise<void>;
}

const toPosix = (p: string) => p.split(sep).join('/');

export function createVault(options: VaultOptions): Vault {
  const vaultPath = resolve(options.vaultPath);
  const debounceMs = options.debounceMs ?? 60;

  const insideVault = (p: string) => {
    const rel = relative(vaultPath, resolve(p));
    return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
  };
  if (options.dbPath !== ':memory:' && insideVault(options.dbPath)) {
    throw new Error(`Der Index darf nicht im Vault liegen: ${resolve(options.dbPath)}`);
  }
  if (options.historyDir && insideVault(options.historyDir)) {
    throw new Error(`Die Git-Historie darf nicht im Vault liegen: ${resolve(options.historyDir)}`);
  }
  const goalsPath = options.goalsPath ?? 'me/ziele.md';
  const timeZone = options.timeZone ?? 'Europe/Vienna';

  const index = new VaultIndex(options.dbPath);
  const listeners = new Set<(event: VaultEvent) => void>();
  const timers = new Map<string, NodeJS.Timeout>();
  let ignored: IgnoreMatcher = createIgnoreMatcher();
  let watcher: FSWatcher | undefined;
  let closed = false;
  // Gibt das Warten auf „ready“ frei, falls der Vault vorher geschlossen wird.
  let releaseReady: (() => void) | undefined;
  let lastScanMs = 0;
  let lastScanAt: string | null = null;

  // Alle Index-Änderungen laufen nacheinander, damit sich Scan und Watcher nicht überholen.
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
    const next = queue.then(job);
    queue = next.catch(() => undefined);
    return next;
  };

  const emit = (event: VaultEvent) => {
    for (const listener of listeners) {
      try {
        listener(event);
      } catch {
        // Ein fehlerhafter Abonnent darf den Vault nicht stören.
      }
    }
  };

  const stats = (): VaultStats => ({ ...index.stats(), lastScanMs, lastScanAt });

  async function loadIgnore(): Promise<void> {
    try {
      ignored = createIgnoreMatcher(await readFile(join(vaultPath, CORTEXIGNORE), 'utf8'));
    } catch {
      ignored = createIgnoreMatcher();
    }
  }

  async function readNote(rel: string): Promise<{ note: ParsedNote; meta: FileMeta; issues: string[] } | null> {
    const abs = join(vaultPath, rel);
    try {
      const [content, info] = await Promise.all([readFile(abs, 'utf8'), stat(abs)]);
      if (!info.isFile()) return null;
      const note = parseNote(rel, content);
      return { note, meta: { mtime: info.mtimeMs, size: info.size }, issues: noteIssues(note) };
    } catch {
      return null; // Datei wurde inzwischen gelöscht oder ist nicht lesbar
    }
  }

  async function walk(dirRel: string, out: { rel: string; mtime: number; size: number }[]): Promise<void> {
    let entries;
    try {
      entries = await readdir(join(vaultPath, dirRel), { withFileTypes: true });
    } catch {
      return;
    }
    await Promise.all(
      entries.map(async (entry) => {
        const rel = dirRel ? `${dirRel}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
          if (!ignored(rel, true)) await walk(rel, out);
        } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md') && !ignored(rel)) {
          try {
            const info = await stat(join(vaultPath, rel));
            out.push({ rel, mtime: info.mtimeMs, size: info.size });
          } catch {
            // zwischen readdir und stat gelöscht
          }
        }
      }),
    );
  }

  async function scan(): Promise<VaultStats> {
    const started = performance.now();
    await loadIgnore();
    const files: { rel: string; mtime: number; size: number }[] = [];
    await walk('', files);

    const present = new Set(files.map((f) => f.rel));
    // Neue Parser-Version: alles neu einlesen, auch unveränderte Dateien.
    const parserChanged = index.getMetaValue('parser_version') !== String(PARSER_VERSION);
    const changed = files.filter((f) => {
      if (parserChanged) return true;
      const known = index.getMeta(f.rel);
      return !known || known.mtime !== Math.round(f.mtime) || known.size !== f.size;
    });

    const parsed: NonNullable<Awaited<ReturnType<typeof readNote>>>[] = [];
    for (let i = 0; i < changed.length; i += 64) {
      const batch = await Promise.all(changed.slice(i, i + 64).map((f) => readNote(f.rel)));
      for (const item of batch) if (item) parsed.push(item);
    }
    index.upsertMany(parsed);
    for (const path of index.allPaths()) if (!present.has(path)) index.remove(path);
    if (parserChanged) index.setMeta('parser_version', String(PARSER_VERSION));

    lastScanMs = Math.round(performance.now() - started);
    lastScanAt = new Date().toISOString();
    return stats();
  }

  async function refreshFile(rel: string): Promise<void> {
    if (ignored(rel) || !rel.toLowerCase().endsWith('.md')) {
      if (index.remove(rel)) emit({ kind: 'remove', path: rel });
      return;
    }
    const item = await readNote(rel);
    if (!item) {
      if (index.remove(rel)) emit({ kind: 'remove', path: rel });
      return;
    }
    const known = index.getMeta(rel);
    if (known && known.mtime === Math.round(item.meta.mtime) && known.size === item.meta.size) return;
    index.upsert(item.note, item.meta, item.issues);
    const summary = index.summary(rel);
    if (summary) emit({ kind: 'upsert', note: summary });
  }

  function removeFolder(relDir: string): void {
    const prefix = `${relDir}/`;
    for (const path of index.allPaths()) {
      if (path.startsWith(prefix) && index.remove(path)) emit({ kind: 'remove', path });
    }
  }

  function schedule(rel: string, job: () => Promise<void> | void): void {
    clearTimeout(timers.get(rel));
    timers.set(
      rel,
      setTimeout(() => {
        timers.delete(rel);
        if (closed) return;
        enqueue(async () => job()).catch((err: unknown) => emit({ kind: 'error', message: String(err) }));
      }, debounceMs),
    );
  }

  async function startWatcher(): Promise<void> {
    if (options.watch === false || closed) return;
    const w = watch(vaultPath, {
      ignoreInitial: true,
      backend: options.polling ? 'polling' : 'auto',
      awaitWriteFinish: { stabilityThreshold: 80, pollInterval: 25 },
      ignored: (absPath: string, info?: { isFile(): boolean; isDirectory(): boolean }) => {
        const rel = toPosix(relative(vaultPath, absPath));
        if (!rel || rel.startsWith('..')) return false;
        if (rel === CORTEXIGNORE) return false;
        if (info?.isFile() && !rel.toLowerCase().endsWith('.md')) return true;
        return ignored(rel, info?.isDirectory() ?? false);
      },
    });
    watcher = w;

    const onFile = (absPath: string) => {
      const rel = toPosix(relative(vaultPath, absPath));
      if (rel === CORTEXIGNORE) {
        // Neue Ausschlussregeln: Watcher neu starten und alles neu einlesen.
        schedule(rel, async () => {
          await w.close();
          if (watcher === w) watcher = undefined;
          const s = await scan();
          await startWatcher();
          emit({ kind: 'rescan', stats: s });
        });
        return;
      }
      schedule(rel, () => refreshFile(rel));
    };

    w.on('add', onFile);
    w.on('change', onFile);
    w.on('unlink', onFile);
    w.on('unlinkDir', (absPath: string) => {
      const rel = toPosix(relative(vaultPath, absPath));
      schedule(`${rel}/`, () => removeFolder(rel));
    });
    w.on('error', (err: unknown) => emit({ kind: 'error', message: err instanceof Error ? err.message : String(err) }));

    await new Promise<void>((done) => {
      releaseReady = done;
      w.once('ready', () => done());
    });
    releaseReady = undefined;
  }

  const ready = enqueue(async () => {
    const s = await scan();
    await startWatcher();
    return s;
  });

  const history = options.historyDir ? createHistory({ gitDir: resolve(options.historyDir), workTree: vaultPath }) : null;
  const writer = history ? createWriter({ vaultPath, history, ignored: () => ignored }) : null;
  const needWriter = () => {
    if (!writer || !history) throw new Error('Schreiben ist nicht eingerichtet (historyDir fehlt)');
    return { writer, history };
  };
  // Nach dem Schreiben sofort neu einlesen, statt auf den Watcher zu warten. Der Watcher findet dann nichts Neues.
  const afterWrite = async <T extends { path: string }>(result: T): Promise<T> => {
    await enqueue(() => refreshFile(result.path));
    return result;
  };
  const allTasks = () => index.tasks({ status: 'all', limit: 100_000 });
  const readIcs = createIcsCache(vaultPath);
  const calendarDir = options.calendarDir ?? 'outputs/kalender';

  return {
    vaultPath,
    ready,
    list: () => index.list(),
    get: (path) => index.detail(path),
    search: (query, limit) => index.search(query, limit),
    tasks: (opts) => index.tasks(opts),
    stats,
    graph: () => index.graph(),
    projects: () => buildProjects(index.typed(['project']), allTasks()),
    courses: () => buildCourses(index.typed(['course']), allTasks()),
    goals() {
      const detail = index.detail(goalsPath);
      return {
        file: detail ? parseGoals(goalsPath, detail.body) : null,
        notes: buildGoalNotes(index.typed(['goal'])),
      };
    },
    async calendar(range) {
      const sources: CalendarSourceInfo[] = [];
      const events: CalendarEvent[] = [];
      const file = await findNewestIcs(vaultPath, calendarDir, ignored);
      if (file) {
        try {
          const own = parseIcs(await readIcs(file), range, file.path);
          events.push(...own);
          sources.push({
            id: 'kalender',
            label: 'Kalender aus dem Vault',
            count: own.length,
            path: file.path,
            updated: new Date(file.mtime).toISOString(),
          });
        } catch (err) {
          emit({ kind: 'error', message: `Kalender nicht lesbar (${file.path}): ${String(err)}` });
        }
      }
      const deadlines = deadlineEvents(allTasks(), buildCourses(index.typed(['course']), allTasks()), range);
      events.push(...deadlines);
      sources.push({ id: 'frist', label: 'Fristen aus Aufgaben und Kursen', count: deadlines.length });
      events.sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title, 'de'));
      return { events, sources };
    },
    writeNote: async (req) => afterWrite(await needWriter().writer.writeNote(req)),
    updateTask: async (update) => afterWrite(await updateTask(needWriter().writer, update, timeZone)),
    updateFrontmatter: async (update) => afterWrite(await updateFrontmatter(needWriter().writer, update)),
    createTask: async (task) => afterWrite(await createTableTask(needWriter().writer, task)),
    taskRegisterPath: () => index.list().find((n) => n.kind === 'aufgabenregister')?.path ?? null,
    history: (limit) => needWriter().history.log(limit),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    rescan: () =>
      enqueue(async () => {
        const s = await scan();
        emit({ kind: 'rescan', stats: s });
        return s;
      }),
    async close() {
      closed = true;
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
      listeners.clear();
      releaseReady?.();
      await watcher?.close();
      await queue;
      index.close();
    },
  };
}
