import type { NoteSummary } from '@cortex/vault';
import type { Metadata } from 'next';
import { PageHeader, PageScroll } from '@/components/shell/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { getVault, vaultConfig, VaultNotFoundError } from '@/lib/vault';
import { BrainView } from './brain-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Brain' };

export default async function BrainPage({ searchParams }: PageProps<'/brain'>) {
  const cfg = vaultConfig();
  const note = (await searchParams).note;
  const selected = typeof note === 'string' ? note : null;

  let notes: NoteSummary[] | null = null;
  let error: unknown = null;
  try {
    notes = (await getVault()).list();
  } catch (err) {
    error = err;
  }

  if (!notes) return <VaultProblem error={error} vaultPath={cfg.vaultPath} />;
  // key: Ein Sprung aus der Befehlspalette zu einer anderen Notiz setzt die Ansicht neu auf.
  return <BrainView key={selected ?? ''} initialNotes={notes} initialSelected={selected} isDemo={cfg.isDemo} />;
}

function VaultProblem({ error, vaultPath }: { error: unknown; vaultPath: string }) {
  const missing = error instanceof VaultNotFoundError;
  return (
    <PageScroll>
      <PageHeader title="Brain" />
      <Card index={0} className="max-w-xl">
        <CardContent className="space-y-3 py-6">
          <p className="text-sm font-medium text-warning-fg">
            {missing ? 'Vault nicht gefunden' : 'Vault konnte nicht gelesen werden'}
          </p>
          <h2 className="text-xl font-semibold">Cortex braucht einen Vault</h2>
          <p className="text-sm leading-relaxed text-fg-2">
            {missing ? (
              <>
                Unter <code className="font-mono text-fg">{vaultPath}</code> liegt kein Ordner. Trag in der{' '}
                <code className="font-mono text-fg">.env</code> im Repo den Pfad zu deinem Obsidian-Vault ein (
                <code className="font-mono text-fg">VAULT_PATH=…</code>) oder lass die Zeile weg, um den Demo-Vault zu nutzen.
              </>
            ) : (
              String(error)
            )}
          </p>
        </CardContent>
      </Card>
    </PageScroll>
  );
}
