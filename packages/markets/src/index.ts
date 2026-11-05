// Marktdaten für Cortex. createMarkets() gibt den Anbieter mit Zwischenspeicher zurück:
// Kurse 60 Sekunden, Verläufe 5 Minuten (Tag 1 Minute). Fehler werden nicht gespeichert.

import { createMockProvider } from './mock';
import { MarketError, rangeSchema, symbolSchema, type History, type MarketProvider, type MarketRange, type Quote } from './types';
import { createYahooProvider } from './yahoo';

export * from './types';
export { createMockProvider } from './mock';
export { cleanName, createYahooProvider } from './yahoo';

export interface Markets extends MarketProvider {
  /** Ein Kurs; wirft, wenn es das Kürzel nicht gibt */
  quoteOne(symbol: string): Promise<Quote>;
}

export function withCache(provider: MarketProvider, now = () => Date.now()): Markets {
  const store = new Map<string, { at: number; ttl: number; value: Promise<unknown> }>();
  const cached = <T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> => {
    const hit = store.get(key);
    if (hit && now() - hit.at < hit.ttl) return hit.value as Promise<T>;
    const value = load();
    store.set(key, { at: now(), ttl, value });
    value.catch(() => store.delete(key));
    return value;
  };

  const markets: Markets = {
    name: provider.name,
    async quote(symbols) {
      const list = [...new Set(symbols.map((s) => symbolSchema.parse(s)))];
      // Einzeln zwischenspeichern, aber gemeinsam abfragen, was fehlt.
      const missing = list.filter((s) => {
        const hit = store.get(`q:${s}`);
        return !hit || now() - hit.at >= hit.ttl;
      });
      if (missing.length) {
        const batch = provider.quote(missing);
        for (const s of missing) {
          const one = batch.then((rows) => rows.find((r) => r.symbol === s) ?? null);
          store.set(`q:${s}`, { at: now(), ttl: 60_000, value: one });
          one.catch(() => store.delete(`q:${s}`));
        }
      }
      const rows = await Promise.all(list.map((s) => store.get(`q:${s}`)!.value as Promise<Quote | null>));
      return rows.filter((r): r is Quote => r !== null);
    },
    async quoteOne(symbol) {
      const [q] = await markets.quote([symbol]);
      if (!q) throw new MarketError(`Kein Kurs für ${symbol}`);
      return q;
    },
    async history(symbol: string, range: MarketRange): Promise<History> {
      const s = symbolSchema.parse(symbol);
      const r = rangeSchema.parse(range);
      return cached(`h:${s}:${r}`, r === '1d' ? 60_000 : 300_000, () => provider.history(s, r));
    },
    search: (query) => cached(`s:${query.trim().toLowerCase()}`, 3_600_000, () => provider.search(query.trim())),
  };
  return markets;
}

/** CORTEX_MARKET=mock: erfundene Daten (Tests). Sonst Yahoo. */
export function createMarkets(mode: 'yahoo' | 'mock' = 'yahoo'): Markets {
  return withCache(mode === 'mock' ? createMockProvider() : createYahooProvider());
}
