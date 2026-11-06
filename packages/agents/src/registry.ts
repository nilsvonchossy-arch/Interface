// Die Agenten des Nutzers (Entscheidung 6.11.: Lagebild und Jobfinder). Gleiches Schema wie cortex.agent.json.

import { agentManifestSchema, type AgentManifest } from './manifest';

export const AGENTS: AgentManifest[] = [
  {
    id: 'lagebild',
    name: 'Lagebild',
    description: 'Tägliches News-Update mit Globus, drei Stimmen und geprüften Fakten',
    repo: 'nilsvonchossy-arch/Lagebild',
    runner: 'github-actions',
    entry: 'update.yml',
    inputs: { mode: 'update', force: 'true' },
    output: 'lagebild',
    vault_target: 'outputs/agenten/lagebild/',
    schedule: 'täglich ab 5:45 Uhr',
    page: '/lagebild',
  },
  {
    id: 'jobfinder',
    name: 'Jobfinder',
    description: 'Sucht Stellen, bewertet sie gegen deinen Lebenslauf und meldet Treffer ab Score 7',
    repo: 'nilsvonchossy-arch/Jobfinder',
    runner: 'github-actions',
    entry: 'daily.yml',
    inputs: { dry_run: 'false' },
    output: 'jobfinder',
    vault_target: 'outputs/agenten/jobfinder/',
    schedule: 'täglich ab 7:00 Uhr',
    page: '/agenten',
  },
].map((a) => agentManifestSchema.parse(a));

export function agentById(id: string): AgentManifest | undefined {
  return AGENTS.find((a) => a.id === id);
}
