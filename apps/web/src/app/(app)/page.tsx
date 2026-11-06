import type { Metadata } from 'next';
import type { AgentStatus } from '@cortex/agents';
import { agentStatuses } from '@/lib/agents';
import { buildHeuteFromVault } from '@/lib/heute';
import { briefingForHeute, lagebildWithin } from '@/lib/lagebild';
import { getVault, TIME_ZONE } from '@/lib/vault';
import { buildHeute } from '@/mocks/heute';
import { HeuteView } from './_heute/heute-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Heute' };

export default async function HeutePage() {
  // Echte Termine, Aufgaben und Fokusprojekt aus dem Vault; ohne Vault bleiben es Beispieldaten.
  // Das Lagebild wartet höchstens 800 ms (meist aus dem Zwischenspeicher), sonst bleiben Beispielmeldungen.
  const [data, lagebild, pinned, agents] = await Promise.all([
    getVault()
      .then((vault) => buildHeuteFromVault(vault, TIME_ZONE))
      .catch(() => buildHeute()),
    lagebildWithin(800),
    // Nur zählen (liest die Dashboard-Notiz); die Karten selbst lädt der Browser.
    getVault()
      .then(async (vault) => (await vault.dashboard()).cards.length)
      .catch(() => 0),
    Promise.race([agentStatuses().catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 800))]),
  ]);
  if (lagebild) {
    data.briefing = briefingForHeute(lagebild, TIME_ZONE);
    data.real.briefing = true;
  }
  if (agents) {
    data.agents = agents.map((a: AgentStatus) => ({
      id: a.id,
      name: a.name,
      ranAt: a.lastRun
        ? new Intl.DateTimeFormat('de-AT', { timeZone: TIME_ZONE, weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(
            new Date(a.lastRun.createdAt),
          )
        : 'kein Lauf',
      status: a.problem ? 'fehler' : a.lastRun && a.lastRun.status !== 'completed' ? 'laeuft' : 'ok',
      summary: a.problem ?? a.summary,
      ...(a.items.length ? { items: a.items } : {}),
    }));
    data.real.agents = true;
    // Bewerbungen: laufende aus dem Vault (beworben, Gespräch, Angebot), neue Treffer aus dem letzten Lauf
    const jobs = await getVault()
      .then((v) => v.jobs())
      .catch(() => null);
    const jf = agents.find((a) => a.id === 'jobfinder');
    if (jobs && jf && !jf.problem) {
      data.kpis.applications = {
        value: jobs.filter((j) => j.status === 'applied' || j.status === 'interview' || j.status === 'offer').length,
        newMatches: Number(/^(\d+)/.exec(jf.summary)?.[1] ?? 0),
      };
      data.real.applications = true;
    }
  }
  return <HeuteView data={data} pinned={pinned} />;
}
