import { marketChart, type ChartSpec } from '@cortex/ai';
import type { Quote } from '@cortex/markets';
import type { Metadata } from 'next';
import { VaultProblem } from '@/components/vault-problem';
import { getMarkets, loadDashboardMeta } from '@/lib/markets';
import { vaultConfig } from '@/lib/vault';
import { MarketsView } from './markets-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Märkte' };

/** Höchstens so lange auf Yahoo warten; danach lädt der Browser nach (die Seite soll nicht hängen). */
const WAIT_MS = 1500;
const withTimeout = <T,>(p: Promise<T>): Promise<T | null> =>
  Promise.race([p.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), WAIT_MS))]);

export default async function MaerktePage() {
  const cfg = vaultConfig();
  let watchlist: string[];
  try {
    watchlist = (await loadDashboardMeta()).watchlist;
  } catch (error) {
    return <VaultProblem title="Märkte" error={error} vaultPath={cfg.vaultPath} />;
  }
  // Erste Daten gleich mitgeben (Zwischenspeicher macht das meist sofort), damit Kurs und Chart nicht nachspringen.
  const markets = getMarkets();
  const first = watchlist[0] ?? '^GDAXI';
  const [quotes, chart, sparks] = await Promise.all([
    withTimeout<Quote[]>(markets.quote(watchlist)),
    withTimeout<ChartSpec>(marketChart(markets, { symbol: first, range: '6mo', kind: 'area' }).then((r) => r.spec)),
    withTimeout<Record<string, number[]>>(
      Promise.all(
        watchlist.map((s) =>
          markets
            .history(s, '1mo')
            .then((h) => [s, h.candles.map((c) => c.c)] as const)
            .catch(() => [s, [] as number[]] as const),
        ),
      ).then((rows) => Object.fromEntries(rows)),
    ),
  ]);

  return (
    <MarketsView
      initialWatchlist={watchlist}
      initialQuotes={quotes ?? []}
      initialChart={chart}
      initialSparks={sparks ?? {}}
      source={quotes ? markets.name : null}
      mock={process.env.CORTEX_MARKET === 'mock'}
    />
  );
}
