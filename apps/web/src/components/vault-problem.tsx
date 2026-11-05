import { PageHeader, PageScroll } from '@/components/shell/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { VaultNotFoundError } from '@/lib/vault';

/** Hinweis, wenn der Vault fehlt oder nicht lesbar ist. Gemeinsam für alle Screens mit Vault-Daten. */
export function VaultProblem({ title, error, vaultPath }: { title: string; error: unknown; vaultPath: string }) {
  const missing = error instanceof VaultNotFoundError;
  return (
    <PageScroll>
      <PageHeader title={title} />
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
