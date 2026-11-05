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
  return <HeuteView data={data} />;
}
