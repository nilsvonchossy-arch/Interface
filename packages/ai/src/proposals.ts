// Bestätigungsfluss (PLAN.md, Autonomiestufen): Schreibende Werkzeuge ändern nichts, sie legen einen Vorschlag ab.
// Erst der Klick des Nutzers führt ihn über writeNote() aus (mit Git-Commit). Die KI selbst kann nie bestätigen:
// confirm() wird nur von der API-Route aufgerufen, die kein Werkzeug erreicht.

import { DEFAULT_WATCHLIST } from '@cortex/markets';
import type { Vault } from '@cortex/vault';
import { randomUUID } from 'node:crypto';
import type { ChatStore } from './store';
import type { Proposal, ProposalAction } from './types';

/** Ein Vorschlag gilt eine Stunde. Danach sieht die Zeile im Vault vielleicht anders aus. */
export const PROPOSAL_TTL = 60 * 60 * 1000;

export class ProposalError extends Error {
  constructor(
    message: string,
    readonly status: 404 | 409 | 410,
  ) {
    super(message);
  }
}

export interface Proposals {
  add(conversationId: string, title: string, detail: string, action: ProposalAction): Proposal;
  get(id: string): Proposal | null;
  /** Führt einen offenen Vorschlag aus. Fehler beim Schreiben landen im Ergebnis (status „failed“). */
  confirm(id: string, vault: Vault): Promise<Proposal>;
  reject(id: string): Proposal;
}

export function createProposals(
  store: Pick<ChatStore, 'saveProposal' | 'getProposal'>,
  now = () => Date.now(),
  hooks: { runAgent?: ((id: string) => Promise<string>) | undefined } = {},
): Proposals {
  const open = (id: string): Proposal => {
    const p = store.getProposal(id);
    if (!p) throw new ProposalError('Vorschlag nicht gefunden', 404);
    if (p.status !== 'pending') {
      const what = p.status === 'done' ? 'ausgeführt' : p.status === 'rejected' ? 'abgelehnt' : 'fehlgeschlagen';
      throw new ProposalError(`Vorschlag ist schon ${what}`, 409);
    }
    if (now() - Date.parse(p.createdAt) > PROPOSAL_TTL) {
      p.status = 'failed';
      p.result = 'abgelaufen, bitte neu fragen';
      store.saveProposal(p);
      throw new ProposalError('Vorschlag ist abgelaufen, bitte neu fragen', 410);
    }
    return p;
  };

  return {
    add(conversationId, title, detail, action) {
      const p: Proposal = {
        id: `v-${randomUUID()}`,
        conversationId,
        createdAt: new Date(now()).toISOString(),
        status: 'pending',
        title,
        detail,
        action,
      };
      store.saveProposal(p);
      return p;
    },
    get: (id) => store.getProposal(id),
    async confirm(id, vault) {
      const p = open(id);
      // Sofort sperren, damit ein Doppelklick nicht zweimal schreibt.
      p.status = 'failed';
      p.result = 'läuft';
      store.saveProposal(p);
      try {
        const a = p.action;
        if (a.kind === 'complete_task') {
          const res = await vault.updateTask({ path: a.path, line: a.line, expected: a.expected, done: true });
          p.result = `erledigt${res.commit ? ` (Commit ${res.commit.slice(0, 7)})` : ''}`;
        } else if (a.kind === 'run_agent') {
          if (!hooks.runAgent) throw new Error('Agenten lassen sich hier nicht starten');
          p.result = await hooks.runAgent(a.id);
        } else if (a.kind === 'watchlist_add') {
          const current = (await vault.dashboard()).watchlist ?? DEFAULT_WATCHLIST;
          if (current.includes(a.symbol)) {
            p.result = 'war schon in der Watchlist';
          } else {
            const res = await vault.setWatchlist([...current, a.symbol], `Watchlist: ${a.name} (${a.symbol}) hinzugefügt`);
            p.result = `hinzugefügt${res.commit ? ` (Commit ${res.commit.slice(0, 7)})` : ''}`;
          }
        } else {
          const res = await vault.createTask({
            path: a.path,
            text: a.text,
            ...(a.area ? { area: a.area } : {}),
            ...(a.dueText ? { dueText: a.dueText } : {}),
          });
          p.result = `${res.id} angelegt${res.commit ? ` (Commit ${res.commit.slice(0, 7)})` : ''}`;
        }
        p.status = 'done';
      } catch (err) {
        p.status = 'failed';
        p.result = err instanceof Error ? err.message : String(err);
      }
      store.saveProposal(p);
      return p;
    },
    reject(id) {
      const p = open(id);
      p.status = 'rejected';
      p.result = 'abgelehnt';
      store.saveProposal(p);
      return p;
    },
  };
}
