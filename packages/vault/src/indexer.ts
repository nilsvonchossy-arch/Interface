// Index in SQLite: Notizen, Links, Aufgaben und Volltextsuche (FTS5).
// Der Index ist nur eine Kopie und lässt sich jederzeit aus dem Vault neu aufbauen.

import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { linkKey } from './links';
import type {
  Frontmatter,
  GraphData,
  Link,
  NoteDetail,
  NoteSummary,
  ParsedNote,
  ResolvedLink,
  SearchHit,
  Task,
  TaskRow,
  TaskStatus,
  VaultStats,
} from './types';

// Bei Änderungen am Tabellenschema erhöhen: Der Index wird dann neu aufgebaut.
const SCHEMA_VERSION = 2;

const SCHEMA = `
CREATE TABLE notes (
  path TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  type TEXT,
  kind TEXT,
  folder TEXT NOT NULL,
  key TEXT NOT NULL,
  tags TEXT NOT NULL,
  frontmatter TEXT NOT NULL,
  body TEXT NOT NULL,
  mtime INTEGER NOT NULL,
  size INTEGER NOT NULL,
  words INTEGER NOT NULL,
  issues TEXT NOT NULL,
  open_tasks INTEGER NOT NULL,
  total_tasks INTEGER NOT NULL,
  link_count INTEGER NOT NULL
);
CREATE INDEX notes_key ON notes(key);
CREATE INDEX notes_type ON notes(type);

CREATE TABLE links (
  src TEXT NOT NULL,
  ord INTEGER NOT NULL,
  target TEXT NOT NULL,
  target_key TEXT NOT NULL,
  heading TEXT,
  alias TEXT,
  embed INTEGER NOT NULL,
  source TEXT NOT NULL,
  PRIMARY KEY (src, ord)
);
CREATE INDEX links_target_key ON links(target_key);

CREATE TABLE tasks (
  path TEXT NOT NULL,
  line INTEGER NOT NULL,
  status TEXT NOT NULL,
  due TEXT,
  data TEXT NOT NULL,
  PRIMARY KEY (path, line)
);
CREATE INDEX tasks_status_due ON tasks(status, due);

CREATE VIRTUAL TABLE notes_fts USING fts5(
  title, tags, body,
  tokenize = 'unicode61 remove_diacritics 2'
);

CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`;

interface NoteRow {
  path: string;
  title: string;
  type: string | null;
  kind: string | null;
  folder: string;
  key: string;
  tags: string;
  frontmatter: string;
  body: string;
  mtime: number;
  size: number;
  words: number;
  issues: string;
  open_tasks: number;
  total_tasks: number;
  link_count: number;
}

interface LinkRow {
  src: string;
  target: string;
  target_key: string;
  heading: string | null;
  alias: string | null;
  embed: number;
  source: string;
}

export interface FileMeta {
  mtime: number;
  size: number;
}

const OPEN_STATUSES: TaskStatus[] = ['open', 'in-progress'];

function folderOf(path: string): string {
  const i = path.lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}

/** Wählt unter Notizen gleichen Namens das Linkziel wie Obsidian: passender Pfad zuerst, sonst der kürzeste. */
function pickTarget(target: string, candidates: string[]): string | null {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0] ?? null;
  const byLength = [...candidates].sort((a, b) => a.length - b.length || a.localeCompare(b));
  // Nur ein Link mit Ordnerangabe ([[Projekte/Cortex]]) wählt über den Pfad. Sonst wäre das Ergebnis
  // von der Einlese-Reihenfolge abhängig, weil jeder Kandidat auf „/Name“ endet.
  if (target.includes('/')) {
    const wanted = target.toLowerCase().replace(/\.md$/i, '');
    const exact = byLength.find((p) => {
      const bare = p.toLowerCase().replace(/\.md$/i, '');
      return bare === wanted || bare.endsWith(`/${wanted}`);
    });
    if (exact) return exact;
  }
  return byLength[0] ?? null;
}

function toSummary(row: NoteRow): NoteSummary {
  return {
    path: row.path,
    title: row.title,
    type: row.type,
    kind: row.kind ?? null,
    folder: row.folder,
    tags: JSON.parse(row.tags) as string[],
    mtime: row.mtime,
    words: row.words,
    openTasks: row.open_tasks,
    totalTasks: row.total_tasks,
    links: row.link_count,
    issues: JSON.parse(row.issues) as string[],
  };
}

/** Baut aus Nutzereingaben eine sichere FTS5-Abfrage: jedes Wort als Präfix, alle Wörter nötig. */
export function toFtsQuery(input: string): string | null {
  const terms = input
    .split(/\s+/)
    .map((t) => t.replace(/["*^():]/g, '').trim())
    .filter(Boolean);
  if (terms.length === 0) return null;
  return terms.map((t) => `"${t}"*`).join(' ');
}

export class VaultIndex {
  private readonly db: Database.Database;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = NORMAL');
    this.migrate();
  }

  private migrate(): void {
    const version = this.db.pragma('user_version', { simple: true }) as number;
    if (version === SCHEMA_VERSION) return;
    // Index ist nur eine Kopie: bei neuem Schema alles verwerfen und neu aufbauen.
    const tables = this.db
      .prepare(`SELECT name, type FROM sqlite_master WHERE type IN ('table') AND name NOT LIKE 'sqlite_%'`)
      .all() as { name: string }[];
    this.db.transaction(() => {
      for (const { name } of tables) {
        if (!name.startsWith('notes_fts_')) this.db.exec(`DROP TABLE IF EXISTS "${name}"`);
      }
      this.db.exec(SCHEMA);
      this.db.pragma(`user_version = ${SCHEMA_VERSION}`);
    })();
  }

  getMeta(path: string): FileMeta | undefined {
    return this.db.prepare('SELECT mtime, size FROM notes WHERE path = ?').get(path) as FileMeta | undefined;
  }

  allPaths(): string[] {
    return (this.db.prepare('SELECT path FROM notes').all() as { path: string }[]).map((r) => r.path);
  }

  upsert(note: ParsedNote, meta: FileMeta, issues: string[]): void {
    this.upsertMany([{ note, meta, issues }]);
  }

  upsertMany(items: { note: ParsedNote; meta: FileMeta; issues: string[] }[]): void {
    const upsertNote = this.db.prepare(`
      INSERT INTO notes (path, title, type, kind, folder, key, tags, frontmatter, body, mtime, size, words, issues, open_tasks, total_tasks, link_count)
      VALUES (@path, @title, @type, @kind, @folder, @key, @tags, @frontmatter, @body, @mtime, @size, @words, @issues, @open_tasks, @total_tasks, @link_count)
      ON CONFLICT(path) DO UPDATE SET
        title = excluded.title, type = excluded.type, kind = excluded.kind, folder = excluded.folder, key = excluded.key,
        tags = excluded.tags, frontmatter = excluded.frontmatter, body = excluded.body,
        mtime = excluded.mtime, size = excluded.size, words = excluded.words, issues = excluded.issues,
        open_tasks = excluded.open_tasks, total_tasks = excluded.total_tasks, link_count = excluded.link_count
    `);
    const rowid = this.db.prepare('SELECT rowid AS id FROM notes WHERE path = ?');
    const delFts = this.db.prepare('DELETE FROM notes_fts WHERE rowid = ?');
    const insFts = this.db.prepare('INSERT INTO notes_fts (rowid, title, tags, body) VALUES (?, ?, ?, ?)');
    const delLinks = this.db.prepare('DELETE FROM links WHERE src = ?');
    const insLink = this.db.prepare(`
      INSERT INTO links (src, ord, target, target_key, heading, alias, embed, source)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const delTasks = this.db.prepare('DELETE FROM tasks WHERE path = ?');
    const insTask = this.db.prepare('INSERT OR REPLACE INTO tasks (path, line, status, due, data) VALUES (?, ?, ?, ?, ?)');

    this.db.transaction(() => {
      for (const { note, meta, issues } of items) {
        const open = note.tasks.filter((t) => OPEN_STATUSES.includes(t.status)).length;
        upsertNote.run({
          path: note.path,
          title: note.title,
          type: note.type,
          kind: note.kind,
          folder: folderOf(note.path),
          key: linkKey(note.path),
          tags: JSON.stringify(note.tags),
          frontmatter: JSON.stringify(note.frontmatter),
          body: note.body,
          mtime: Math.round(meta.mtime),
          size: meta.size,
          words: note.words,
          issues: JSON.stringify(issues),
          open_tasks: open,
          total_tasks: note.tasks.length,
          link_count: note.links.length,
        });
        const { id } = rowid.get(note.path) as { id: number };
        delFts.run(id);
        insFts.run(id, note.title, note.tags.join(' '), note.body);

        delLinks.run(note.path);
        note.links.forEach((l, ord) => {
          insLink.run(note.path, ord, l.target, linkKey(l.target), l.heading ?? null, l.alias ?? null, l.embed ? 1 : 0, l.source);
        });

        delTasks.run(note.path);
        for (const t of note.tasks) insTask.run(note.path, t.line, t.status, t.due ?? null, JSON.stringify(t));
      }
    })();
  }

  remove(path: string): boolean {
    const row = this.db.prepare('SELECT rowid AS id FROM notes WHERE path = ?').get(path) as { id: number } | undefined;
    if (!row) return false;
    this.db.transaction(() => {
      this.db.prepare('DELETE FROM notes_fts WHERE rowid = ?').run(row.id);
      this.db.prepare('DELETE FROM notes WHERE path = ?').run(path);
      this.db.prepare('DELETE FROM links WHERE src = ?').run(path);
      this.db.prepare('DELETE FROM tasks WHERE path = ?').run(path);
    })();
    return true;
  }

  list(): NoteSummary[] {
    const rows = this.db.prepare('SELECT * FROM notes ORDER BY mtime DESC, path ASC').all() as NoteRow[];
    return rows.map(toSummary);
  }

  summary(path: string): NoteSummary | null {
    const row = this.db.prepare('SELECT * FROM notes WHERE path = ?').get(path) as NoteRow | undefined;
    return row ? toSummary(row) : null;
  }

  /** Löst ein Linkziel wie Obsidian auf: passender Pfad zuerst, sonst kürzester Pfad mit gleichem Namen. */
  resolve(target: string): string | null {
    const candidates = (this.db.prepare('SELECT path FROM notes WHERE key = ?').all(linkKey(target)) as { path: string }[]).map(
      (r) => r.path,
    );
    return pickTarget(target, candidates);
  }

  /** Alle Notizen bestimmter Typen mit Frontmatter (für Projekte, Kurse, Ziele). */
  typed(types: string[]): (NoteSummary & { frontmatter: Frontmatter })[] {
    if (types.length === 0) return [];
    const rows = this.db
      .prepare(`SELECT * FROM notes WHERE type IN (${types.map(() => '?').join(', ')}) ORDER BY title COLLATE NOCASE`)
      .all(...types) as NoteRow[];
    return rows.map((r) => ({ ...toSummary(r), frontmatter: JSON.parse(r.frontmatter) as Frontmatter }));
  }

  /** Notizen und aufgelöste Links für den Graphen. Einbettungen (Bilder, PDFs) zählen nicht. */
  graph(): GraphData {
    const notes = this.db.prepare('SELECT path, title, type, folder, key FROM notes').all() as {
      path: string;
      title: string;
      type: string | null;
      folder: string;
      key: string;
    }[];
    const byKey = new Map<string, string[]>();
    for (const n of notes) byKey.set(n.key, [...(byKey.get(n.key) ?? []), n.path]);

    const links = this.db.prepare('SELECT DISTINCT src, target, target_key FROM links WHERE embed = 0').all() as {
      src: string;
      target: string;
      target_key: string;
    }[];
    const seen = new Set<string>();
    const edges: GraphData['edges'] = [];
    const degree = new Map<string, number>();
    for (const l of links) {
      const to = pickTarget(l.target, byKey.get(l.target_key) ?? []);
      if (!to || to === l.src) continue;
      // Ungerichtet zählen: A→B und B→A sind eine Kante.
      const id = l.src < to ? `${l.src}\n${to}` : `${to}\n${l.src}`;
      if (seen.has(id)) continue;
      seen.add(id);
      edges.push({ source: l.src, target: to });
      degree.set(l.src, (degree.get(l.src) ?? 0) + 1);
      degree.set(to, (degree.get(to) ?? 0) + 1);
    }
    return {
      nodes: notes.map((n) => ({
        path: n.path,
        title: n.title,
        type: n.type,
        folder: n.folder,
        degree: degree.get(n.path) ?? 0,
      })),
      edges,
    };
  }

  detail(path: string): NoteDetail | null {
    const row = this.db.prepare('SELECT * FROM notes WHERE path = ?').get(path) as NoteRow | undefined;
    if (!row) return null;

    const linkRows = this.db.prepare('SELECT * FROM links WHERE src = ? ORDER BY ord').all(path) as LinkRow[];
    const outgoing: ResolvedLink[] = linkRows.map((l) => ({
      target: l.target,
      ...(l.heading ? { heading: l.heading } : {}),
      ...(l.alias ? { alias: l.alias } : {}),
      embed: l.embed === 1,
      source: l.source as Link['source'],
      resolved: this.resolve(l.target),
    }));

    const incoming = this.db
      .prepare(
        `SELECT DISTINCT l.src AS path, n.title AS title, l.target AS target
         FROM links l JOIN notes n ON n.path = l.src
         WHERE l.target_key = ? AND l.src != ?`,
      )
      .all(row.key, path) as { path: string; title: string; target: string }[];
    const seen = new Set<string>();
    const backlinks = incoming
      .filter((b) => this.resolve(b.target) === path && !seen.has(b.path) && seen.add(b.path))
      .map(({ path: p, title }) => ({ path: p, title }))
      .sort((a, b) => a.title.localeCompare(b.title, 'de'));

    const tasks = (this.db.prepare('SELECT data FROM tasks WHERE path = ? ORDER BY line').all(path) as { data: string }[]).map(
      (t) => JSON.parse(t.data) as Task,
    );

    return {
      ...toSummary(row),
      frontmatter: JSON.parse(row.frontmatter) as Record<string, unknown>,
      body: row.body,
      tasks,
      outgoing,
      backlinks,
    };
  }

  search(input: string, limit = 50): SearchHit[] {
    const query = toFtsQuery(input);
    if (!query) return [];
    const rows = this.db
      .prepare(
        `SELECT n.*, snippet(notes_fts, -1, '«', '»', '…', 14) AS snippet, bm25(notes_fts, 8.0, 4.0, 1.0) AS score
         FROM notes_fts JOIN notes n ON n.rowid = notes_fts.rowid
         WHERE notes_fts MATCH ?
         ORDER BY score
         LIMIT ?`,
      )
      .all(query, limit) as (NoteRow & { snippet: string; score: number })[];
    return rows.map((r) => ({ ...toSummary(r), snippet: r.snippet, score: r.score }));
  }

  tasks(options: { status?: 'open' | 'done' | 'all'; limit?: number } = {}): TaskRow[] {
    const status = options.status ?? 'open';
    const where =
      status === 'open' ? `WHERE t.status IN ('open', 'in-progress')` : status === 'done' ? `WHERE t.status = 'done'` : '';
    const rows = this.db
      .prepare(
        `SELECT t.path AS path, t.data AS data, n.title AS title
         FROM tasks t JOIN notes n ON n.path = t.path
         ${where}
         ORDER BY t.due IS NULL, t.due, t.path, t.line
         LIMIT ?`,
      )
      .all(options.limit ?? 500) as { path: string; data: string; title: string }[];
    return rows.map((r) => ({ ...(JSON.parse(r.data) as Task), path: r.path, noteTitle: r.title }));
  }

  setMeta(key: string, value: string): void {
    this.db
      .prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .run(key, value);
  }

  getMetaValue(key: string): string | undefined {
    return (this.db.prepare('SELECT value FROM meta WHERE key = ?').get(key) as { value: string } | undefined)?.value;
  }

  stats(): Omit<VaultStats, 'lastScanMs' | 'lastScanAt'> {
    const notes = (this.db.prepare('SELECT COUNT(*) AS c FROM notes').get() as { c: number }).c;
    const byTypeRows = this.db.prepare(`SELECT COALESCE(type, '') AS type, COUNT(*) AS c FROM notes GROUP BY type`).all() as {
      type: string;
      c: number;
    }[];
    const byType: Record<string, number> = {};
    for (const r of byTypeRows) byType[r.type || 'ohne Typ'] = r.c;
    const openTasks = (
      this.db.prepare(`SELECT COUNT(*) AS c FROM tasks WHERE status IN ('open', 'in-progress')`).get() as { c: number }
    ).c;
    const issues = (this.db.prepare(`SELECT COUNT(*) AS c FROM notes WHERE issues != '[]'`).get() as { c: number }).c;
    return { notes, byType, openTasks, issues };
  }

  close(): void {
    this.db.close();
  }
}
