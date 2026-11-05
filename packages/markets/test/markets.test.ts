// Marktdaten: Testanbieter, Zwischenspeicher, Prüfung der Kürzel. Ohne Netz.

import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_WATCHLIST, createMarkets, createMockProvider, withCache, type MarketProvider } from '../src';

describe('Testdaten', () => {
  it('liefern Kurse und Verläufe, die zusammenpassen', async () => {
    const m = createMarkets('mock');
    const quotes = await m.quote(DEFAULT_WATCHLIST);
    expect(quotes.map((q) => q.name)).toEqual(['DAX', 'S&P 500', 'MSCI World (iShares Core)', 'Bitcoin', 'Euro/Dollar', 'Gold']);
    const dax = await m.history('^GDAXI', '6mo');
    expect(dax.candles).toHaveLength(126);
    expect(dax.candles.at(-1)?.c).toBeCloseTo(quotes[0]!.price);
    for (const c of dax.candles) expect(c.h).toBeGreaterThanOrEqual(Math.max(c.o, c.c));
    // Feste Werte: zweimal gleich
    expect((await createMockProvider().history('^GDAXI', '6mo')).candles[10]).toEqual(dax.candles[10]);
  });

  it('lehnen ungültige Kürzel und Zeiträume ab', async () => {
    const m = createMarkets('mock');
    await expect(m.history('../etc', '6mo')).rejects.toThrow();
    await expect(m.history('^GDAXI', '2w' as never)).rejects.toThrow();
    await expect(m.quote(['A B'])).rejects.toThrow();
  });
});

describe('Zwischenspeicher', () => {
  it('fragt Kurse gebündelt ab und speichert sie 60 Sekunden', async () => {
    let t = 0;
    const base = createMockProvider();
    const quote = vi.fn(base.quote);
    const provider: MarketProvider = { ...base, quote };
    const m = withCache(provider, () => t);
    await m.quote(['^GDAXI', 'BTC-EUR']);
    await m.quote(['BTC-EUR', 'GC=F']);
    expect(quote.mock.calls.map((c) => c[0])).toEqual([['^GDAXI', 'BTC-EUR'], ['GC=F']]);
    t += 61_000;
    await m.quote(['^GDAXI']);
    expect(quote).toHaveBeenCalledTimes(3);
  });

  it('speichert Fehler nicht', async () => {
    const base = createMockProvider();
    let fail = true;
    const m = withCache({
      ...base,
      history: async (s, r) => {
        if (fail) throw new Error('Netz weg');
        return base.history(s, r);
      },
    });
    await expect(m.history('^GDAXI', '1mo')).rejects.toThrow('Netz weg');
    fail = false;
    await expect(m.history('^GDAXI', '1mo')).resolves.toMatchObject({ symbol: '^GDAXI' });
  });
});

// Echter Abruf nur auf Wunsch: CORTEX_MARKET_LIVE=1 pnpm --filter @cortex/markets test
describe.skipIf(!process.env.CORTEX_MARKET_LIVE)('Yahoo (live)', () => {
  it('liefert den DAX', async () => {
    const m = createMarkets('yahoo');
    const q = await m.quoteOne('^GDAXI');
    expect(q).toMatchObject({ symbol: '^GDAXI', currency: 'EUR', name: 'DAX' });
    const h = await m.history('^GDAXI', '6mo');
    expect(h.candles.length).toBeGreaterThan(100);
    const day = await m.history('^GDAXI', '1d');
    expect(new Set(day.candles.map((c) => c.t.slice(0, 10))).size).toBe(1);
    expect((await m.search('Apple'))[0]?.symbol).toBe('AAPL');
  }, 30_000);
});

describe('cleanName', () => {
  it('entfernt Füllzeichen und nimmt den ersten brauchbaren Namen', async () => {
    const { cleanName } = await import('../src');
    expect(cleanName('SIEMENS AG                    N')).toBe('SIEMENS AG');
    expect(cleanName(undefined, '  ', 'Siemens AG')).toBe('Siemens AG');
    expect(cleanName(null)).toBeNull();
  });
});
