// Werkzeuge für die Agenten (Phase 6, Gate: „die KI kann ihre Ergebnisse abfragen“). Lesen ist frei; einen Agenten
// starten (run_agent) ist nur ein Vorschlag, den der Nutzer bestätigt (Autonomiestufe „Agenten starten“).

import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { BetaRunnableTool } from '@anthropic-ai/sdk/lib/tools/BetaRunnableTool';
import { AGENTS, COLUMN_LABEL, type AgentStatus, type BoardCard } from '@cortex/agents';
import { z } from 'zod';
import type { ToolContext } from './types';

export interface AgentAccess {
  board(minScore?: number): Promise<BoardCard[]>;
  statuses(): Promise<AgentStatus[]>;
}

export const AGENT_TOOL_LABELS: Record<string, string> = {
  list_jobs: 'Jobs lesen',
  agent_status: 'Agenten lesen',
  run_agent: 'Start vorschlagen',
};

const json = (v: unknown) => JSON.stringify(v);

export function createAgentTools(ctx: ToolContext & { agents: AgentAccess }): BetaRunnableTool[] {
  const common = { eager_input_streaming: true } as const;

  const listJobs = betaZodTool({
    name: 'list_jobs',
    description:
      'Job-Board des Jobfinders: Treffer (Spalte Neu, mit Score 0–10, Begründung, passenden und fehlenden Skills) und ' +
      'Bewerbungen aus dem Vault (Gemerkt, Beworben, Gespräch, Angebot, Absage).',
    inputSchema: z.object({
      column: z.enum(['new', 'saved', 'applied', 'interview', 'offer', 'rejected']).optional(),
      min_score: z.number().int().min(0).max(10).optional().describe('Standard 7'),
      query: z.string().max(80).optional().describe('Filtert nach Titel oder Firma'),
      limit: z.number().int().min(1).max(50).optional(),
    }),
    run: async ({ column, min_score, query, limit }) => {
      let cards = await ctx.agents.board(min_score ?? 7);
      if (column) cards = cards.filter((c) => c.column === column);
      if (query) {
        const q = query.toLowerCase();
        cards = cards.filter((c) => `${c.title} ${c.company}`.toLowerCase().includes(q));
      }
      return json({
        total: cards.length,
        jobs: cards.slice(0, limit ?? 20).map((c) => ({
          title: c.title,
          company: c.company,
          location: c.location,
          column: COLUMN_LABEL[c.column],
          score: c.score,
          reason: c.reason,
          skillsMatch: c.skillsMatch,
          skillsMissing: c.skillsMissing,
          url: c.url,
          ...(c.note ? { note: c.note } : {}),
        })),
      });
    },
    ...common,
  });

  const agentStatus = betaZodTool({
    name: 'agent_status',
    description: 'Status der Agenten (Lagebild, Jobfinder): letzter Lauf, Ergebnis, Probleme, Bericht im Vault.',
    inputSchema: z.object({}),
    run: async () => json({ agents: await ctx.agents.statuses() }),
    ...common,
  });

  const runAgent = betaZodTool({
    name: 'run_agent',
    description: 'Schlägt vor, einen Agenten jetzt zu starten (läuft bei GitHub). Ändert nichts, bis der Nutzer bestätigt.',
    inputSchema: z.object({ id: z.enum(AGENTS.map((a) => a.id) as [string, ...string[]]) }),
    run: ({ id }) => {
      const a = AGENTS.find((x) => x.id === id)!;
      const p = ctx.propose(`${a.name} starten`, `Lauf bei GitHub (${a.repo})`, { kind: 'run_agent', id: a.id, name: a.name });
      ctx.emit({ type: 'proposal', proposal: p });
      return json({ proposal: p.id, status: 'wartet auf Bestätigung durch den Nutzer' });
    },
    ...common,
  });

  return [listJobs, agentStatus, runAgent];
}
