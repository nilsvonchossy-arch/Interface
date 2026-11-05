// Was der Nutzer zu Nachfragen gesagt hat: „Später“ (bis zu einem Tag) oder „Nicht mehr fragen“.
// Liegt in SQLite unter .cortex/ (nie im Vault). Fehlt die Datei, fragt Cortex einfach wieder.

import Database from 'better-sqlite3';

export interface QuestionState {
  /** IDs, die gerade nicht gezeigt werden (zurückgestellt oder abgelehnt) */
  hidden(today: string): Set<string>;
  snooze(id: string, until: string): void;
  dismiss(id: string): void;
  close(): void;
}

export function openQuestionState(path: string): QuestionState {
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.exec(`CREATE TABLE IF NOT EXISTS question_state (
    id TEXT PRIMARY KEY,
    status TEXT NOT NULL,
    until TEXT,
    updated_at TEXT NOT NULL
  )`);
  const put = db.prepare(
    `INSERT INTO question_state (id, status, until, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET status = excluded.status, until = excluded.until, updated_at = excluded.updated_at`,
  );
  const all = db.prepare<[], { id: string; status: string; until: string | null }>(
    'SELECT id, status, until FROM question_state',
  );
  return {
    hidden(today) {
      return new Set(
        all
          .all()
          .filter((r) => r.status === 'dismissed' || (r.until !== null && r.until > today))
          .map((r) => r.id),
      );
    },
    snooze: (id, until) => void put.run(id, 'snoozed', until, new Date().toISOString()),
    dismiss: (id) => void put.run(id, 'dismissed', null, new Date().toISOString()),
    close: () => db.close(),
  };
}
