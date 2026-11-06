// Agenten in Cortex (PLAN.md, Agenten-Integration). Beschreibung im Format von cortex.agent.json, liegt aber in
// Cortex (Vorschlag A1: Repos bleiben unberührt; ein Manifest im Repo hätte Vorrang). Browser-tauglich: ohne Zod (Schema in manifest.ts), sonst landet Zod im Bundle.

export type { AgentManifest } from './manifest';

/** Ein bewerteter Treffer aus jobs.db (Jobfinder, Tabelle seen_jobs) */
export interface JobHit {
  key: string;
  title: string;
  company: string;
  location: string;
  url: string;
  site: string;
  score: number | null;
  reason: string;
  skillsMatch: string[];
  skillsMissing: string[];
  firstSeen: string;
  datePosted: string;
  workModel: string;
  notified: boolean;
}

export interface JobRun {
  date: string;
  finishedAt: string;
  scraped: number | null;
  new: number | null;
  scored: number | null;
  hits: number | null;
}

/** Spalten des Job-Boards. Neu kommt aus jobs.db, der Rest aus Bewerbungsnotizen im Vault. */
export const BOARD_COLUMNS = ['new', 'saved', 'applied', 'interview', 'offer', 'rejected'] as const;
export type BoardColumn = (typeof BOARD_COLUMNS)[number];

export const COLUMN_LABEL: Record<BoardColumn, string> = {
  new: 'Neu',
  saved: 'Gemerkt',
  applied: 'Beworben',
  interview: 'Gespräch',
  offer: 'Angebot',
  rejected: 'Absage',
};

export interface BoardCard {
  /** Schlüssel des Treffers (url_key) oder Pfad der Notiz */
  id: string;
  column: BoardColumn;
  title: string;
  company: string;
  location: string | null;
  url: string | null;
  score: number | null;
  reason: string | null;
  skillsMatch: string[];
  skillsMissing: string[];
  workModel: string | null;
  firstSeen: string | null;
  /** Bewerbungsnotiz im Vault, falls gemerkt */
  note: string | null;
}

export interface AgentStatus {
  id: string;
  name: string;
  description: string;
  repo: string;
  schedule: string | null;
  page: string | null;
  /** Letzter Lauf laut GitHub Actions */
  lastRun: { status: string; conclusion: string | null; createdAt: string; url: string } | null;
  /** Kurz, was zuletzt herauskam */
  summary: string;
  /** Neuester Bericht im Vault */
  report: string | null;
  items: { title: string; meta: string; score?: number }[];
  problem: string | null;
}
