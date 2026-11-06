import type { Metadata } from 'next';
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
  const [data, lagebild, pinned] = await Promise.all([
    getVault()
      .then((vault) => buildHeuteFromVault(vault, TIME_ZONE))
      .catch(() => buildHeute()),
    lagebildWithin(800),
    // Nur zählen (liest die Dashboard-Notiz); die Karten selbst lädt der Browser.
    getVault()
      .then(async (vault) => (await vault.dashboard()).cards.length)
      .catch(() => 0),
  ]);
  if (lagebild) {
    data.briefing = briefingForHeute(lagebild, TIME_ZONE);
    data.real.briefing = true;
  }
  return <HeuteView data={data} pinned={pinned} />;
}
