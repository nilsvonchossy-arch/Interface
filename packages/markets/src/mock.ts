// Erfundene Marktdaten für Tests und Demo (CORTEX_MARKET=mock): gleiche Kürzel, feste Werte, kein Netz.

import { KNOWN_NAMES, type Candle, type MarketProvider, type MarketRange } from './types';

const BASE: Record<string, { price: number; currency: string }> = {
  '^GDAXI': { price: 24_000, currency: 'EUR' },
  '^GSPC': { price: 7_000, currency: 'USD' },
  'EUNL.DE': { price: 120, currency: 'EUR' },
  'BTC-EUR': { price: 70_000, currency: 'EUR' },
  'EURUSD=X': { price: 1.12, currency: 'USD' },
  'GC=F': { price: 4_000, currency: 'USD' },
};

const POINTS: Record<MarketRange, { n: number; stepMs: number }> = {
  '1d': { n: 102, stepMs: 5 * 60_000 },
  '1mo': { n: 22, stepMs: 86_400_000 },
  '6mo': { n: 126, stepMs: 86_400_000 },
  '1y': { n: 252, stepMs: 86_400_000 },
  '5y': { n: 260, stepMs: 7 * 86_400_000 },
};

/** Kleiner, fester Zufallsgenerator je Kürzel (mulberry32), damit Tests stabile Werte sehen. */
function rng(seed: string) {
  let a = [...seed].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 2654435761), 1779033703) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const info = (symbol: string) => BASE[symbol] ?? { price: 100, currency: 'EUR' };

function series(symbol: string, range: MarketRange, end = Date.UTC(2026, 10, 5, 16, 30)): Candle[] {
  const { n, stepMs } = POINTS[range];
  const rand = rng(`${symbol}:${range}`);
  const base = info(symbol).price;
  // Rückwärts vom heutigen Kurs: endet immer beim selben Wert wie quote()
  let c = base;
  const out: Candle[] = [];
  for (let i = 0; i < n; i++) {
    const drift = (rand() - 0.47) * 0.012 * base;
    const o = c - drift;
    const h = Math.max(o, c) + rand() * 0.004 * base;
    const l = Math.min(o, c) - rand() * 0.004 * base;
    out.push({ t: new Date(end - i * stepMs).toISOString(), o, h, l, c });
    c = o;
  }
  return out.reverse();
}

export function createMockProvider(): MarketProvider {
  return {
    name: 'Testdaten',
    async quote(symbols) {
      return symbols.map((symbol) => {
        const day = series(symbol, '1mo');
        const last = day.at(-1)!;
        const prev = day.at(-2)!;
        return {
          symbol,
          name: KNOWN_NAMES[symbol] ?? symbol,
          currency: info(symbol).currency,
          price: last.c,
          change: last.c - prev.c,
          changePercent: ((last.c - prev.c) / prev.c) * 100,
          previousClose: prev.c,
          marketState: 'CLOSED',
          time: last.t,
        };
      });
    },
    async history(symbol, range) {
      return {
        symbol,
        name: KNOWN_NAMES[symbol] ?? symbol,
        currency: info(symbol).currency,
        range,
        candles: series(symbol, range),
      };
    },
    async search(query) {
      const q = query.toLowerCase();
      const all = [
        ...Object.entries(KNOWN_NAMES).map(([symbol, name]) => ({ symbol, name })),
        { symbol: 'AAPL', name: 'Apple Inc.' },
        { symbol: 'SAP.DE', name: 'SAP SE' },
      ];
      return all
        .filter((x) => x.symbol.toLowerCase().includes(q) || x.name.toLowerCase().includes(q))
        .map((x) => ({ ...x, type: null, exchange: null }));
    },
  };
}
