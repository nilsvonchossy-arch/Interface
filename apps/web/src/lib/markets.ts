import 'server-only';

// Marktdaten und Dashboard auf dem Server. CORTEX_MARKET=mock liefert erfundene Kurse (Tests).
// Angepinnte Kurs-Charts liegen ohne Daten im Vault und werden beim Anzeigen frisch geladen.

import { marketChart, stripForPin, visualSpecSchema, type VisualSpec } from '@cortex/ai';
import { DEFAULT_WATCHLIST, createMarkets, type Markets } from '@cortex/markets';
import { getVault } from './vault';

const holder = globalThis as unknown as { __cortexMarkets?: { mode: string; markets: Markets } };

export function marketMode(): 'yahoo' | 'mock' {
  return process.env.CORTEX_MARKET === 'mock' ? 'mock' : 'yahoo';
}

export function getMarkets(): Markets {
  const mode = marketMode();
  if (holder.__cortexMarkets?.mode !== mode) holder.__cortexMarkets = { mode, markets: createMarkets(mode) };
  return holder.__cortexMarkets.markets;
}

/** Karte anzeigefertig machen: Kurs-Charts mit aktuellen Daten füllen. Ohne Netz bleibt die Karte leer stehen. */
export async function hydrateVisual(v: VisualSpec): Promise<VisualSpec> {
  if (v.type !== 'chart' || !v.source) return v;
  try {
    const { spec } = await marketChart(getMarkets(), {
      symbol: v.source.symbol,
      range: v.source.range,
      kind: v.kind,
      title: v.title,
    });
    return spec;
  } catch {
    return v;
  }
}

export interface DashboardView {
  path: string;
  exists: boolean;
  watchlist: string[];
  /** true, solange keine eigene Watchlist gespeichert ist */
  defaultWatchlist: boolean;
  cards: { id: string; pinnedAt: string; visual: VisualSpec }[];
  /** Blöcke, die nicht lesbar oder nicht gültig sind */
  skipped: number;
}

export async function loadDashboard(): Promise<DashboardView> {
  const vault = await getVault();
  const d = await vault.dashboard();
  const valid = d.cards.flatMap((c) => {
    const parsed = visualSpecSchema.safeParse(c.visual);
    return parsed.success ? [{ id: c.id, pinnedAt: c.pinnedAt, visual: parsed.data }] : [];
  });
  const cards = await Promise.all(valid.map(async (c) => ({ ...c, visual: await hydrateVisual(c.visual) })));
  return {
    path: d.path,
    exists: d.exists,
    watchlist: d.watchlist ?? DEFAULT_WATCHLIST,
    defaultWatchlist: d.watchlist === null,
    cards: cards.reverse(), // neueste zuerst
    skipped: d.broken + (d.cards.length - valid.length),
  };
}

/** Nur Watchlist und Anzahl der Karten, ohne Marktdaten (schnell, für den Seitenaufbau). */
export async function loadDashboardMeta(): Promise<{ watchlist: string[]; defaultWatchlist: boolean; cards: number }> {
  const d = await (await getVault()).dashboard();
  return { watchlist: d.watchlist ?? DEFAULT_WATCHLIST, defaultWatchlist: d.watchlist === null, cards: d.cards.length };
}

/** Zum Anpinnen: prüfen, Kurs-Daten weglassen. */
export function pinnable(input: unknown): VisualSpec {
  return stripForPin(visualSpecSchema.parse(input));
}
