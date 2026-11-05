import type { Metadata } from 'next';
import { buildHeuteFromVault } from '@/lib/heute';
import { getVault, TIME_ZONE } from '@/lib/vault';
import { buildHeute } from '@/mocks/heute';
import { HeuteView } from './_heute/heute-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Heute' };

export default async function HeutePage() {
  // Echte Termine, Aufgaben und Fokusprojekt aus dem Vault; ohne Vault bleiben es Beispieldaten.
  const data = await getVault()
    .then((vault) => buildHeuteFromVault(vault, TIME_ZONE))
    .catch(() => buildHeute());
  // Nur zählen (liest die Dashboard-Notiz); die Karten selbst lädt der Browser.
  const pinned = await getVault()
    .then(async (vault) => (await vault.dashboard()).cards.length)
    .catch(() => 0);
  return <HeuteView data={data} pinned={pinned} />;
}
