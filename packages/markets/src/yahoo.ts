// Yahoo Finance über das Paket yahoo-finance2 (Entscheidung 5.11.). Inoffiziell, ohne Schlüssel und kostenlos.
// Nur lesend; es gehen nur Kürzel an Yahoo, keine Inhalte aus dem Vault.

import YahooFinance from 'yahoo-finance2';
import { KNOWN_NAMES, MarketError, type Candle, type MarketProvider, type MarketRange, type Quote } from './types';

const DAY = 86_400_000;

/** Zeitraum → Startzeit und Abstand der Punkte */
const RANGE: Record<MarketRange, { days: number; interval: '5m' | '1d' | '1wk' }> = {
  '1d': { days: 4, interval: '5m' }, // über Wochenenden hinweg, danach nur der letzte Handelstag
  '1mo': { days: 31, interval: '1d' },
  '6mo': { days: 183, interval: '1d' },
  '1y': { days: 366, interval: '1d' },
  '5y': { days: 1827, interval: '1wk' },
};

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Yahoo füllt Kurznamen deutscher Börsen mit Leerzeichen auf („SIEMENS AG          N“). Lange Namen bevorzugen. */
export function cleanName(...names: unknown[]): string | null {
  for (const n of names) {
    if (typeof n !== 'string') continue;
    const s = n.replace(/\s{2,}.*$/, '').trim();
    if (s) return s;
  }
  return null;
}

export function createYahooProvider(): MarketProvider {
  const yf = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

  return {
    name: 'Yahoo Finance',
    async quote(symbols) {
      if (symbols.length === 0) return [];
      let rows: Awaited<ReturnType<typeof yf.quote>>;
      try {
        rows = await yf.quote(symbols, { return: 'array' });
      } catch (err) {
        throw new MarketError(`Kurse nicht abrufbar: ${err instanceof Error ? err.message : String(err)}`);
      }
      const list = Array.isArray(rows) ? rows : [rows];
      return list
        .map((r): Quote | null => {
          const price = num(r.regularMarketPrice);
          if (price === null) return null;
          const time = r.regularMarketTime instanceof Date ? r.regularMarketTime.toISOString() : null;
          return {
            symbol: r.symbol,
            name: KNOWN_NAMES[r.symbol] ?? cleanName(r.longName, r.shortName) ?? r.symbol,
            currency: r.currency ?? null,
            price,
            change: num(r.regularMarketChange),
            changePercent: num(r.regularMarketChangePercent),
            previousClose: num(r.regularMarketPreviousClose),
            marketState: typeof r.marketState === 'string' ? r.marketState : null,
            time,
          };
        })
        .filter((q): q is Quote => q !== null);
    },

    async history(symbol, range) {
      const { days, interval } = RANGE[range];
      const res = await yf
        .chart(symbol, { period1: new Date(Date.now() - days * DAY), interval, return: 'array' })
        .catch((err: unknown) => {
          throw new MarketError(`Verlauf für ${symbol} nicht abrufbar: ${err instanceof Error ? err.message : String(err)}`);
        });
      let candles: Candle[] = res.quotes
        .map((q) => {
          const c = num(q.close);
          if (c === null) return null;
          return { t: q.date.toISOString(), o: num(q.open) ?? c, h: num(q.high) ?? c, l: num(q.low) ?? c, c };
        })
        .filter((c): c is Candle => c !== null);
      if (range === '1d' && candles.length) {
        // Nur der letzte Handelstag
        const lastDay = candles.at(-1)!.t.slice(0, 10);
        candles = candles.filter((c) => c.t.slice(0, 10) === lastDay);
      }
      return {
        symbol: res.meta.symbol,
        name: KNOWN_NAMES[res.meta.symbol] ?? cleanName(res.meta.longName, res.meta.shortName) ?? res.meta.symbol,
        currency: res.meta.currency ?? null,
        range,
        candles,
      };
    },

    async search(query) {
      try {
        const res = await yf.search(query, { quotesCount: 8, newsCount: 0 });
        return res.quotes
          .filter((q): q is typeof q & { symbol: string } => 'symbol' in q && typeof q.symbol === 'string')
          .map((q) => ({
            symbol: q.symbol,
            name: cleanName('longname' in q ? q.longname : null, 'shortname' in q ? q.shortname : null) ?? q.symbol,
            type: 'quoteType' in q && typeof q.quoteType === 'string' ? q.quoteType : null,
            exchange: 'exchange' in q && typeof q.exchange === 'string' ? q.exchange : null,
          }));
      } catch (err) {
        throw new MarketError(`Suche nicht möglich: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
  };
}
