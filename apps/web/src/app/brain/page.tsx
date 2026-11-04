import type { NoteSummary } from '@cortex/vault';
import type { Metadata } from 'next';
import { getVault, vaultConfig, VaultNotFoundError } from '@/lib/vault';
import { BrainView } from './brain-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Brain' };

export default async function BrainPage() {
  const cfg = vaultConfig();
  let notes: NoteSummary[] | null = null;
  let error: unknown = null;
  try {
    notes = (await getVault()).list();
  } catch (err) {
    error = err;
  }

  if (!notes) return <VaultProblem error={error} vaultPath={cfg.vaultPath} />;
  return <BrainView initialNotes={notes} vaultName={cfg.vaultName} isDemo={cfg.isDemo} />;
}

function VaultProblem({ error, vaultPath }: { error: unknown; vaultPath: string }) {
  const missing = error instanceof VaultNotFoundError;
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-3 px-6">
      <p className="text-sm font-medium text-warning">{missing ? 'Vault nicht gefunden' : 'Vault konnte nicht gelesen werden'}</p>
      <h1 className="text-xl font-semibold">Cortex braucht einen Vault</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {missing ? (
          <>
            Unter <code className="font-mono text-foreground">{vaultPath}</code> liegt kein Ordner. Trag in der{' '}
            <code className="font-mono text-foreground">.env</code> im Repo den Pfad zu deinem Obsidian-Vault ein (
            <code className="font-mono text-foreground">VAULT_PATH=…</code>) oder lass die Zeile weg, um den Demo-Vault zu nutzen.
          </>
        ) : (
          String(error)
        )}
      </p>
    </main>
  );
}
