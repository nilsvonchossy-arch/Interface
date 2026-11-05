// Chatverlauf und Vorschläge in SQLite (Entscheidung Phase 4: nur in Cortex, nicht im Vault). Liegt neben dem
// Index in .cortex/ und ist jederzeit löschbar. Ein Gespräch ist eine Zeile mit zwei JSON-Feldern:
// messages (Verlauf für die API, nur anhängen) und turns (was der Chat anzeigt).

import type { BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import type { Proposal } from './types';
import type { Visual } from './visuals';

export interface ToolChip {
  id: string;
  name: string;
  label: string;
  status: 'running' | 'done' | 'error';
  summary?: string | undefined;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  at: string;
  tools?: ToolChip[];
  /** IDs der Vorschläge aus dieser Antwort */
  proposals?: string[];
  /** Was die KI auf der Bühne gezeigt hat */
  visuals?: Visual[];
  error?: string;
}

export interface Conversation {
  id: string;
  title: string | null;
  createdAt: string;
  updatedAt: string;
  messages: BetaMessageParam[];
  turns: ChatTurn[];
}

export interface ChatStore {
  create(): Conversation;
  get(id: string): Conversation | null;
  latest(): Conversation | null;
  list(limit?: number): { id: string; title: string | null; updatedAt: string; turns: number }[];
  save(conversation: Conversation): void;
  setTitle(id: string, title: string): void;
  saveProposal(p: Proposal): void;
  getProposal(id: string): Proposal | null;
  proposals(conversationId: string): Proposal[];
  close(): void;
}

export function openChatStore(path: string, now = () => new Date()): ChatStore {
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      title TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      messages TEXT NOT NULL,
      turns TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS conversations_updated ON conversations(updated_at);
    CREATE TABLE IF NOT EXISTS proposals (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      data TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS proposals_conversation ON proposals(conversation_id);
  `);

  type Row = { id: string; title: string | null; created_at: string; updated_at: string; messages: string; turns: string };
  const fromRow = (r: Row): Conversation => ({
    id: r.id,
    title: r.title,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    messages: JSON.parse(r.messages) as BetaMessageParam[],
    turns: JSON.parse(r.turns) as ChatTurn[],
  });

  const upsert = db.prepare(
    `INSERT INTO conversations (id, title, created_at, updated_at, messages, turns)
     VALUES (@id, @title, @createdAt, @updatedAt, @messages, @turns)
     ON CONFLICT(id) DO UPDATE SET title = excluded.title, updated_at = excluded.updated_at,
       messages = excluded.messages, turns = excluded.turns`,
  );
  const titleUpdate = db.prepare('UPDATE conversations SET title = ? WHERE id = ?');
  const byId = db.prepare<[string], Row>('SELECT * FROM conversations WHERE id = ?');
  const newest = db.prepare<[], Row>('SELECT * FROM conversations ORDER BY updated_at DESC LIMIT 1');
  const recent = db.prepare<[number], { id: string; title: string | null; updated_at: string; turns: string }>(
    'SELECT id, title, updated_at, turns FROM conversations ORDER BY updated_at DESC LIMIT ?',
  );
  const putProposal = db.prepare(
    `INSERT INTO proposals (id, conversation_id, created_at, data) VALUES (@id, @conversationId, @createdAt, @data)
     ON CONFLICT(id) DO UPDATE SET data = excluded.data`,
  );
  const proposalById = db.prepare<[string], { data: string }>('SELECT data FROM proposals WHERE id = ?');
  const proposalsOf = db.prepare<[string], { data: string }>(
    'SELECT data FROM proposals WHERE conversation_id = ? ORDER BY created_at',
  );

  return {
    create() {
      const at = now().toISOString();
      return { id: `c-${randomUUID()}`, title: null, createdAt: at, updatedAt: at, messages: [], turns: [] };
    },
    get: (id) => {
      const r = byId.get(id);
      return r ? fromRow(r) : null;
    },
    latest: () => {
      const r = newest.get();
      return r ? fromRow(r) : null;
    },
    list: (limit = 20) =>
      recent.all(limit).map((r) => ({
        id: r.id,
        title: r.title,
        updatedAt: r.updated_at,
        turns: (JSON.parse(r.turns) as unknown[]).length,
      })),
    save(c) {
      c.updatedAt = now().toISOString();
      upsert.run({ ...c, messages: JSON.stringify(c.messages), turns: JSON.stringify(c.turns) });
    },
    setTitle: (id, title) => {
      if (db.open) titleUpdate.run(title, id);
    },
    saveProposal: (p) =>
      putProposal.run({ id: p.id, conversationId: p.conversationId, createdAt: p.createdAt, data: JSON.stringify(p) }),
    getProposal: (id) => {
      const r = proposalById.get(id);
      return r ? (JSON.parse(r.data) as Proposal) : null;
    },
    proposals: (conversationId) => proposalsOf.all(conversationId).map((r) => JSON.parse(r.data) as Proposal),
    close: () => db.close(),
  };
}
