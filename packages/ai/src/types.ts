// Gemeinsame Typen des KI-Kerns. Alles hier ist JSON-serialisierbar (Ereignisse gehen per SSE an den Browser).

import type { Lagebild } from '@cortex/lagebild';
import type { AgentAccess } from './agent-tools';
import type { Markets } from '@cortex/markets';
import type { Vault } from '@cortex/vault';
import type { Visual } from './visuals';

/** Wo der Nutzer gerade ist; wird bei jeder Frage mitgeschickt. */
export interface UiState {
  /** Pfad der Seite, z. B. „/todos“ oder „/brain“ */
  route: string;
  /** Geöffnete Notiz im Brain, falls vorhanden */
  note?: string | undefined;
  /** Datum im Kalender, falls vorhanden */
  date?: string | undefined;
  /** Lagebild-Meldung, zu der der Nutzer nachfragt (Knopf „Nachfragen“) */
  lagebild?: { date: string; story: string } | undefined;
  /** Frage kam per Stimme, die Antwort wird vorgelesen (Phase 7) */
  voice?: boolean | undefined;
}

export type ProposalAction =
  | { kind: 'complete_task'; path: string; line: number; expected: string; label: string }
  | { kind: 'create_task'; path: string; text: string; area?: string | undefined; dueText?: string | undefined }
  | { kind: 'watchlist_add'; symbol: string; name: string }
  | { kind: 'run_agent'; id: string; name: string };

export interface Proposal {
  id: string;
  conversationId: string;
  createdAt: string;
  status: 'pending' | 'done' | 'rejected' | 'failed';
  /** Kurz, für den Chip, z. B. „Abhaken: A0003 GWI-Assignment …“ */
  title: string;
  /** Eine Zeile Erklärung, z. B. „in planung/aufgaben.md, Status → erledigt“ */
  detail: string;
  action: ProposalAction;
  /** Ergebnis nach Bestätigung (Commit) oder Fehlermeldung */
  result?: string;
}

export type UiAction = { kind: 'navigate'; href: string } | { kind: 'open_note'; path: string };

export type ChatEvent =
  | { type: 'start'; conversationId: string; model: string }
  | { type: 'text'; delta: string }
  | { type: 'tool'; id: string; name: string; label: string; status: 'running' | 'done' | 'error'; summary?: string }
  | { type: 'proposal'; proposal: Proposal }
  | { type: 'ui'; action: UiAction }
  | { type: 'visual'; visual: Visual }
  | { type: 'done'; stopReason: string | null; usage?: { input: number; output: number; cacheRead: number } }
  | { type: 'error'; message: string };

/** Was die Werkzeuge brauchen. */
export interface ToolContext {
  vault: Vault;
  timeZone: string;
  /** JJJJ-MM-TT in timeZone */
  today: string;
  conversationId: string;
  /** Ordner für Inbox-Notizen (ohne Rückfrage), z. B. „00_inbox“ */
  inboxDir: string | null;
  /** GitHub-Status eines Repos (nur lesend), optional */
  repoStatus?: ((repo: string) => Promise<unknown>) | undefined;
  /** Marktdaten (Yahoo oder Testdaten), optional */
  markets?: Markets | undefined;
  /** Lagebild-Folgen (tägliches News-Update), optional */
  lagebild?: Lagebild | undefined;
  /** Agenten und Job-Board (Phase 6), optional */
  agents?: AgentAccess | undefined;
  /** Vorschläge ablegen, die der Nutzer bestätigen muss */
  propose: (title: string, detail: string, action: ProposalAction) => Proposal;
  emit: (event: ChatEvent) => void;
}
