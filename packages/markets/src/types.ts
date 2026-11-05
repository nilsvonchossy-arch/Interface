// Marktdaten hinter einer Schnittstelle (PLAN.md, Phase 5): Ein Anbieterwechsel (z. B. zu Twelve Data) betrifft nur
// eine Datei. Alles hier ist JSON-serialisierbar.

import { z } from 'zod';

/** Zeiträume für Charts. 1d zeigt den Tag in 5-Minuten-Schritten. */
export const RANGES = ['1d', '1mo', '6mo', '1y', '5y'] as const;
export type MarketRange = (typeof RANGES)[number];
export const rangeSchema = z.enum(RANGES);

/** Kürzel wie bei Yahoo: ^GDAXI, BTC-EUR, EURUSD=X, GC=F, EUNL.DE, AAPL */
export const symbolSchema = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .regex(/^[\w^.=-]+$/, 'Ungültiges Kürzel');

export interface Quote {
  symbol: string;
  name: string;
  currency: string | null;
  price: number;
  /** Änderung zum Vortag in Punkten bzw. Währung */
  change: number | null;
  changePercent: number | null;
  previousClose: number | null;
  /** REGULAR, CLOSED, PRE, POST … */
  marketState: string | null;
  /** Zeit des Kurses (ISO) */
  time: string | null;
}

export interface Candle {
  /** ISO-Zeit */
  t: string;
  o: number;
  h: number;
  l: number;
  c: number;
}

export interface History {
  symbol: string;
  name: string;
  currency: string | null;
  range: MarketRange;
  candles: Candle[];
}

export interface SymbolHit {
  symbol: string;
  name: string;
  type: string | null;
  exchange: string | null;
}

export interface MarketProvider {
  readonly name: string;
  quote(symbols: string[]): Promise<Quote[]>;
  history(symbol: string, range: MarketRange): Promise<History>;
  search(query: string): Promise<SymbolHit[]>;
}

export class MarketError extends Error {
  override name = 'MarketError';
}

/** Startwerte der Watchlist (Entscheidung 5.11.): DAX, S&P 500, MSCI World, Bitcoin, Euro/Dollar, Gold. */
export const DEFAULT_WATCHLIST = ['^GDAXI', '^GSPC', 'EUNL.DE', 'BTC-EUR', 'EURUSD=X', 'GC=F'];

/** Bekannte Namen, damit die Anzeige auch ohne Netz verständlich ist. */
export const KNOWN_NAMES: Record<string, string> = {
  '^GDAXI': 'DAX',
  '^GSPC': 'S&P 500',
  'EUNL.DE': 'MSCI World (iShares Core)',
  'BTC-EUR': 'Bitcoin',
  'EURUSD=X': 'Euro/Dollar',
  'GC=F': 'Gold',
};
