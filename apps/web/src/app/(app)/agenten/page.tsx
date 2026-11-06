import type { AgentStatus, BoardCard } from '@cortex/agents';
import type { Metadata } from 'next';
import { agentStatuses, jobBoard } from '@/lib/agents';
import { AgentsView } from './agents-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Agenten' };

const within = <T,>(p: Promise<T>, ms: number): Promise<T | null> =>
  Promise.race([p.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), ms))]);

export default async function AgentenPage() {
  // Höchstens 1,5 s auf GitHub warten; danach lädt der Browser nach (und schreibt dabei fehlende Berichte).
  const [agents, board] = await Promise.all([within<AgentStatus[]>(agentStatuses(), 1500), within<BoardCard[]>(jobBoard(), 1500)]);
  return <AgentsView initialAgents={agents} initialBoard={board} />;
}
