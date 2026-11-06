// Schema der Agenten-Beschreibung (wie cortex.agent.json). Nur auf dem Server, damit Zod nicht in den Browser kommt.

import { z } from 'zod';

export const agentManifestSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  description: z.string(),
  /** owner/name */
  repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  runner: z.enum(['github-actions', 'local']),
  /** Datei unter .github/workflows */
  entry: z.string(),
  /** Eingaben für workflow_dispatch beim Start aus Cortex */
  inputs: z.record(z.string(), z.string()).default({}),
  /** Wie Cortex das Ergebnis liest */
  output: z.enum(['lagebild', 'jobfinder']),
  /** Ordner im Vault für Berichte (Entscheidung 6.11.: outputs/agenten/<agent>/) */
  vault_target: z.string(),
  /** Wann der Agent von selbst läuft (Anzeige) */
  schedule: z.string().optional(),
  /** Seite in Cortex mit den Ergebnissen */
  page: z.string().optional(),
});
export type AgentManifest = z.infer<typeof agentManifestSchema>;
