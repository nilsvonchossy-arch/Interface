// Gemeinsame Typen des Vault-Pakets. Alles hier ist JSON-serialisierbar,
// damit es unverändert per API und SSE an den Browser gehen kann.

export type Frontmatter = Record<string, unknown>;

export type TaskStatus = 'open' | 'done' | 'cancelled' | 'in-progress' | 'other';

export type TaskPriority = 'highest' | 'high' | 'medium' | 'low' | 'lowest';

export interface Task {
  /** Zeilennummer in der Datei (1-basiert), stabil genug für spätere Schreibaktionen. */
  line: number;
  /** Zeichen zwischen den eckigen Klammern, z. B. " ", "x", "-", "/". */
  marker: string;
  status: TaskStatus;
  /** Beschreibung ohne Metadaten (Datum, Priorität, Wiederholung). */
  text: string;
  /** Originalzeile ohne Einrückung, für spätere Schreibaktionen. */
  raw: string;
  due?: string;
  scheduled?: string;
  start?: string;
  created?: string;
  doneDate?: string;
  cancelledDate?: string;
  recurrence?: string;
  priority?: TaskPriority;
  tags: string[];
  /** Woher die Aufgabe stammt: Checkbox-Zeile (Standard) oder Zeile einer Aufgabentabelle. */
  source?: 'checkbox' | 'table';
  /** Nur Tabelle: Kennung aus der ID-Spalte, z. B. „A0003“. */
  id?: string;
  /** Nur Tabelle: Inhalt der Spalte Bereich/Projekt. */
  area?: string;
  /** Projekt-IDs (P0004 …), die in der Bereich-Spalte stehen. */
  projects?: string[];
  /** Frist als Freitext, wie sie in der Tabelle steht. */
  dueText?: string;
  waitingFor?: string;
  /** Nur Tabelle: Status-Zelle im Original und ihre Spalte (für das Zurückschreiben). */
  statusText?: string;
  statusCol?: number;
  /** Nur Tabelle: Spalte der Frist (für „Neue Frist“). */
  dueCol?: number;
}

export interface Link {
  /** Linkziel ohne Überschrift und Alias, z. B. "Projekte/Cortex" oder "Cortex". */
  target: string;
  heading?: string;
  alias?: string;
  /** `![[...]]` bettet ein statt zu verlinken. */
  embed: boolean;
  /** Woher der Link stammt: Text oder Frontmatter-Feld. */
  source: 'body' | 'frontmatter';
}

export interface ParsedNote {
  /** Pfad relativ zum Vault, immer mit "/" getrennt. */
  path: string;
  title: string;
  /** Cortex-Typ (project, goal, …) nach Übersetzung eigener Werte. */
  type: string | null;
  /** Ursprünglicher Typ-Wert aus `type:`/`typ:`, wenn er vom Cortex-Typ abweicht (z. B. „quelle“). */
  kind: string | null;
  frontmatter: Frontmatter;
  /** Fehlermeldung, wenn das Frontmatter kein gültiges YAML war. */
  frontmatterError?: string;
  tags: string[];
  links: Link[];
  tasks: Task[];
  /** Text ohne Frontmatter. */
  body: string;
  words: number;
}

export interface NoteSummary {
  path: string;
  title: string;
  type: string | null;
  kind: string | null;
  folder: string;
  tags: string[];
  mtime: number;
  words: number;
  openTasks: number;
  totalTasks: number;
  links: number;
  /** Was für „Aufräumen“ fehlt oder ungültig ist. Leer = alles in Ordnung. */
  issues: string[];
}

export interface ResolvedLink extends Link {
  /** Pfad der Zielnotiz oder null, wenn es (noch) keine passende Notiz gibt. */
  resolved: string | null;
}

export interface NoteDetail extends NoteSummary {
  frontmatter: Frontmatter;
  body: string;
  tasks: Task[];
  outgoing: ResolvedLink[];
  backlinks: { path: string; title: string }[];
}

export interface SearchHit extends NoteSummary {
  /** Ausschnitt mit Treffern zwischen « und ». */
  snippet: string;
  score: number;
}

export interface TaskRow extends Task {
  path: string;
  noteTitle: string;
}

export interface VaultStats {
  notes: number;
  byType: Record<string, number>;
  openTasks: number;
  issues: number;
  lastScanMs: number;
  lastScanAt: string | null;
}

/** Knoten und Kanten für den Brain-Graphen (nur aufgelöste Links zwischen Notizen). */
export interface GraphData {
  nodes: { path: string; title: string; type: string | null; folder: string; degree: number }[];
  edges: { source: string; target: string }[];
}

export type VaultEvent =
  | { kind: 'upsert'; note: NoteSummary }
  | { kind: 'remove'; path: string }
  | { kind: 'rescan'; stats: VaultStats }
  | { kind: 'error'; message: string };
