import type { NoteSummary } from '@cortex/vault';
import type { Metadata } from 'next';
import { VaultProblem } from '@/components/vault-problem';
import { getVault, vaultConfig } from '@/lib/vault';
import { BrainView } from './brain-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Brain' };

export default async function BrainPage({ searchParams }: PageProps<'/brain'>) {
  const cfg = vaultConfig();
  const params = await searchParams;
  const selected = typeof params.note === 'string' ? params.note : null;
  const view = params.ansicht === 'graph' ? 'graph' : 'list';

  let notes: NoteSummary[] | null = null;
  let error: unknown = null;
  try {
    notes = (await getVault()).list();
  } catch (err) {
    error = err;
  }

  if (!notes) return <VaultProblem title="Brain" error={error} vaultPath={cfg.vaultPath} />;
  // key: Ein Sprung aus der Befehlspalette zu einer anderen Notiz setzt die Ansicht neu auf.
  return (
    <BrainView
      key={`${selected ?? ''}|${view}`}
      initialNotes={notes}
      initialSelected={selected}
      initialView={view}
      isDemo={cfg.isDemo}
    />
  );
}
