// Werkzeuge für Märkte und Bühne (Phase 5). show_* ändert nichts im Vault: Es schickt eine geprüfte Karte an die
// Bühne. Kurs-Charts bekommen nur Kürzel und Zeitraum; die Daten lädt der Server selbst (schneller, weniger Tokens).

import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { BetaRunnableTool } from '@anthropic-ai/sdk/lib/tools/BetaRunnableTool';
import { DEFAULT_WATCHLIST, rangeSchema, symbolSchema, type MarketRange, type Markets } from '@cortex/markets';
import type { GraphData } from '@cortex/vault';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { ToolContext } from './types';
import {
  chartSchema,
  graphSchema,
  kpisSchema,
  mediaSchema,
  tableSchema,
  timelineSchema,
  type ChartSpec,
  type GraphSpec,
  type Visual,
  type VisualSpec,
} from './visuals';

export const RANGE_LABEL: Record<MarketRange, string> = {
  '1d': 'Heute',
  '1mo': '1 Monat',
  '6mo': '6 Monate',
  '1y': '1 Jahr',
  '5y': '5 Jahre',
};

const json = (v: unknown) => JSON.stringify(v);
const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

export function newVisual(spec: VisualSpec, now = new Date()): Visual {
  return { ...spec, id: `vis-${randomUUID().slice(0, 8)}`, createdAt: now.toISOString() } as Visual;
}

/** Kurs-Chart mit Kennzahlen aus dem Verlauf. Auch für angepinnte Karten (immer frische Daten). */
export async function marketChart(
  markets: Markets,
  opts: { symbol: string; range: MarketRange; kind?: ChartSpec['kind'] | undefined; title?: string | undefined },
): Promise<{
  spec: ChartSpec;
  summary: { last: number; changePercent: number; high: number; low: number; currency: string | null };
}> {
  const h = await markets.history(opts.symbol, opts.range);
  if (h.candles.length < 2) throw new Error(`Für ${opts.symbol} gibt es in diesem Zeitraum keine Kurse`);
  const first = h.candles[0]!;
  const last = h.candles.at(-1)!;
  const high = Math.max(...h.candles.map((c) => c.h));
  const low = Math.min(...h.candles.map((c) => c.l));
  const changePercent = ((last.c - first.o) / first.o) * 100;
  const unit = h.currency ?? undefined;
  const spec = chartSchema.parse({
    type: 'chart',
    title: opts.title ?? h.name,
    subtitle: `${RANGE_LABEL[opts.range]} · ${markets.name}`,
    kind: opts.kind ?? 'area',
    ...(unit ? { unit } : {}),
    source: { kind: 'market', symbol: h.symbol, range: opts.range },
    series: [{ name: h.name, points: h.candles.map((c) => ({ t: c.t, v: c.c })) }],
    ...(opts.kind === 'candle' ? { candles: h.candles } : {}),
    kpis: [
      { label: 'Aktuell', value: round(last.c), ...(unit ? { unit } : {}) },
      // Als Text mit Vorzeichen; ein zusätzlicher Pfeil-Chip würde dieselbe Zahl wiederholen.
      {
        label: RANGE_LABEL[opts.range],
        value: `${changePercent >= 0 ? '+' : '−'}${Math.abs(round(changePercent)).toLocaleString('de-AT')} %`,
      },
      { label: 'Hoch', value: round(high), ...(unit ? { unit } : {}) },
      { label: 'Tief', value: round(low), ...(unit ? { unit } : {}) },
    ],
  }) as ChartSpec;
  return {
    spec,
    summary: {
      last: round(last.c),
      changePercent: round(changePercent),
      high: round(high),
      low: round(low),
      currency: h.currency,
    },
  };
}

/** Nachbarschaft einer Notiz im Wissensgraphen, höchstens max Knoten (die meistverlinkten zuerst). */
export function neighborhood(graph: GraphData, center: string, depth: 1 | 2, max = 40): Pick<GraphSpec, 'nodes' | 'edges'> {
  const adj = new Map<string, Set<string>>();
  for (const e of graph.edges) {
    if (!adj.has(e.source)) adj.set(e.source, new Set());
    if (!adj.has(e.target)) adj.set(e.target, new Set());
    adj.get(e.source)!.add(e.target);
    adj.get(e.target)!.add(e.source);
  }
  const byPath = new Map(graph.nodes.map((n) => [n.path, n]));
  const keep = new Set([center]);
  let frontier = [center];
  for (let d = 0; d < depth; d++) {
    const next: string[] = [];
    for (const p of frontier) for (const q of adj.get(p) ?? []) if (!keep.has(q)) next.push(q);
    next.sort((a, b) => (byPath.get(b)?.degree ?? 0) - (byPath.get(a)?.degree ?? 0));
    for (const q of next) {
      if (keep.size >= max) break;
      keep.add(q);
    }
    frontier = next.filter((q) => keep.has(q));
  }
  const nodes = [...keep].map((p) => ({ id: p, label: byPath.get(p)?.title ?? p, type: byPath.get(p)?.type ?? null }));
  const edges = graph.edges.filter((e) => keep.has(e.source) && keep.has(e.target)).slice(0, 200);
  return { nodes, edges };
}

const kpiInput = z.object({
  label: z.string().min(1).max(40),
  value: z.union([z.number(), z.string().min(1).max(24)]),
  unit: z.string().max(12).optional(),
  delta: z.number().optional().describe('Veränderung in Prozent'),
  hint: z.string().max(80).optional(),
});

export const STAGE_TOOL_LABELS: Record<string, string> = {
  market_quote: 'Kurse lesen',
  market_history: 'Kursverlauf lesen',
  show_chart: 'Chart zeigen',
  show_kpis: 'Kennzahlen zeigen',
  show_table: 'Tabelle zeigen',
  show_graph: 'Graph zeigen',
  show_media: 'Medien zeigen',
  show_timeline: 'Zeitachse zeigen',
  add_to_watchlist: 'Watchlist vorschlagen',
};

export function createStageTools(ctx: ToolContext): BetaRunnableTool[] {
  const common = { eager_input_streaming: true } as const;
  const markets = ctx.markets;
  const show = (spec: VisualSpec) => {
    const visual = newVisual(spec);
    ctx.emit({ type: 'visual', visual });
    return visual;
  };
  const needMarkets = () => {
    if (!markets) throw new Error('Marktdaten sind nicht eingerichtet');
    return markets;
  };

  const marketQuote = betaZodTool({
    name: 'market_quote',
    description:
      'Aktuelle Kurse zu Kürzeln wie ^GDAXI (DAX), ^GSPC (S&P 500), EUNL.DE (MSCI World), BTC-EUR, EURUSD=X, GC=F (Gold), AAPL. ' +
      'Ohne Kürzel: die Watchlist des Nutzers. Ist das Kürzel unbekannt, query für die Suche nutzen.',
    inputSchema: z.object({
      symbols: z.array(symbolSchema).max(12).optional(),
      query: z.string().min(2).max(60).optional().describe('Suche nach Name, z. B. „Siemens“'),
    }),
    run: async ({ symbols, query }) => {
      const m = needMarkets();
      if (query) return json({ hits: (await m.search(query)).slice(0, 6) });
      const list = symbols?.length ? symbols : ((await ctx.vault.dashboard()).watchlist ?? DEFAULT_WATCHLIST);
      return json({ source: m.name, quotes: await m.quote(list) });
    },
    ...common,
  });

  const marketHistory = betaZodTool({
    name: 'market_history',
    description:
      'Kursverlauf als Kennzahlen (Start, Ende, Hoch, Tief, Veränderung). Für einen Chart direkt show_chart mit market nutzen.',
    inputSchema: z.object({ symbol: symbolSchema, range: rangeSchema }),
    run: async ({ symbol, range }) => {
      const h = await needMarkets().history(symbol, range);
      const first = h.candles[0];
      const last = h.candles.at(-1);
      if (!first || !last) return json({ error: 'Keine Kurse in diesem Zeitraum' });
      return json({
        symbol: h.symbol,
        name: h.name,
        currency: h.currency,
        from: first.t.slice(0, 10),
        to: last.t.slice(0, 10),
        start: round(first.o),
        end: round(last.c),
        high: round(Math.max(...h.candles.map((c) => c.h))),
        low: round(Math.min(...h.candles.map((c) => c.l))),
        changePercent: round(((last.c - first.o) / first.o) * 100),
        points: h.candles.length,
      });
    },
    ...common,
  });

  const showChart = betaZodTool({
    name: 'show_chart',
    description:
      'Zeigt einen animierten Chart auf der Bühne neben dem Chat. Für Kurse nur market angeben (Kürzel und Zeitraum), die ' +
      'Daten lädt Cortex selbst. Für eigene Zahlen series mit Punkten (t = Datum oder Beschriftung, v = Zahl). ' +
      'Danach kurz kommentieren, die Zahlen nicht alle wiederholen.',
    inputSchema: z
      .object({
        title: z.string().max(120).optional(),
        subtitle: z.string().max(200).optional(),
        kind: z.enum(['line', 'area', 'bar', 'candle']).optional().describe('Standard: area; candle nur für Kurse'),
        unit: z.string().max(12).optional(),
        market: z.object({ symbol: symbolSchema, range: rangeSchema }).optional(),
        series: z
          .array(
            z.object({
              name: z.string().min(1).max(60),
              points: z
                .array(z.object({ t: z.string().max(40), v: z.number() }))
                .min(1)
                .max(500),
            }),
          )
          .max(4)
          .optional(),
      })
      .refine((v) => v.market || v.series?.length, 'market oder series angeben'),
    run: async ({ title, subtitle, kind, unit, market, series }) => {
      if (market) {
        const { summary, spec } = await marketChart(needMarkets(), { ...market, kind, title });
        const v = show(spec);
        return json({ shown: v.id, ...summary });
      }
      const spec = chartSchema.parse({
        type: 'chart',
        title: title ?? series![0]!.name,
        kind: kind === 'candle' ? 'line' : (kind ?? 'area'),
        ...(subtitle ? { subtitle } : {}),
        ...(unit ? { unit } : {}),
        series,
      });
      return json({ shown: show(spec).id });
    },
    ...common,
  });

  const showKpis = betaZodTool({
    name: 'show_kpis',
    description: 'Zeigt Kennzahl-Kacheln (bis 6) auf der Bühne, z. B. offene Aufgaben, ECTS, Fortschritt. Zahlen zählen hoch.',
    inputSchema: z.object({ title: z.string().min(1).max(120), items: z.array(kpiInput).min(1).max(6) }),
    run: ({ title, items }) => json({ shown: show(kpisSchema.parse({ type: 'kpis', title, items })).id }),
    ...common,
  });

  const showTable = betaZodTool({
    name: 'show_table',
    description:
      'Zeigt eine sortierbare Tabelle auf der Bühne (bis 8 Spalten, 100 Zeilen). rows sind Objekte mit den Spaltenschlüsseln.',
    inputSchema: z.object({
      title: z.string().min(1).max(120),
      columns: z
        .array(
          z.object({
            key: z.string().min(1).max(40),
            label: z.string().min(1).max(40),
            align: z.enum(['left', 'right']).optional(),
          }),
        )
        .min(1)
        .max(8),
      rows: z.array(z.record(z.string(), z.union([z.string().max(200), z.number(), z.null()]))).max(100),
    }),
    run: (input) => json({ shown: show(tableSchema.parse({ type: 'table', ...input })).id }),
    ...common,
  });

  const showGraph = betaZodTool({
    name: 'show_graph',
    description: 'Zeigt den Wissensgraphen um eine Notiz (verlinkte Notizen, Tiefe 1 oder 2) auf der Bühne.',
    inputSchema: z.object({
      note: z.string().min(1).max(400).describe('Pfad der Notiz aus search_notes'),
      depth: z.union([z.literal(1), z.literal(2)]).optional(),
      title: z.string().max(120).optional(),
    }),
    run: ({ note, depth, title }) => {
      const detail = ctx.vault.get(note) ?? ctx.vault.get(`${note}.md`);
      if (!detail) return json({ error: 'Notiz nicht gefunden' });
      const { nodes, edges } = neighborhood(ctx.vault.graph(), detail.path, depth ?? 1);
      const spec = graphSchema.parse({
        type: 'graph',
        title: title ?? `Rund um ${detail.title}`,
        center: detail.path,
        nodes,
        edges,
      });
      return json({ shown: show(spec).id, nodes: nodes.length, edges: edges.length });
    },
    ...common,
  });

  const showMedia = betaZodTool({
    name: 'show_media',
    description:
      'Zeigt ein Bild (https-Adresse) oder ein YouTube-Video auf der Bühne. Es lädt erst, wenn der Nutzer klickt. Nur Adressen ' +
      'nutzen, die der Nutzer genannt hat oder die sicher passen; keine erfundenen Links.',
    inputSchema: z.object({
      title: z.string().min(1).max(120),
      kind: z.enum(['image', 'youtube']),
      url: z.string().max(500),
      caption: z.string().max(200).optional(),
    }),
    run: (input) => {
      const parsed = mediaSchema.safeParse({ type: 'media', ...input });
      if (!parsed.success) return json({ error: 'Nur https-Adressen' });
      return json({ shown: show(parsed.data).id });
    },
    ...common,
  });

  const showTimeline = betaZodTool({
    name: 'show_timeline',
    description: 'Zeigt eine Zeitachse oder einen Gantt-Plan auf der Bühne, z. B. Fristen und Projekte bis Semesterende.',
    inputSchema: z.object({
      title: z.string().min(1).max(120),
      items: z
        .array(
          z.object({
            label: z.string().min(1).max(80),
            start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            end: z
              .string()
              .regex(/^\d{4}-\d{2}-\d{2}$/)
              .optional(),
            group: z.string().max(40).optional(),
            tone: z.enum(['accent', 'success', 'warning', 'danger', 'info']).optional(),
          }),
        )
        .min(1)
        .max(40),
    }),
    run: (input) => json({ shown: show(timelineSchema.parse({ type: 'timeline', ...input })).id }),
    ...common,
  });

  const addToWatchlist = betaZodTool({
    name: 'add_to_watchlist',
    description: 'Schlägt vor, ein Kürzel in die Watchlist (Tab Märkte) aufzunehmen. Der Nutzer bestätigt per Klick.',
    inputSchema: z.object({ symbol: symbolSchema }),
    run: async ({ symbol }) => {
      const current = (await ctx.vault.dashboard()).watchlist ?? DEFAULT_WATCHLIST;
      if (current.includes(symbol)) return json({ info: 'Schon in der Watchlist' });
      let name = symbol;
      if (markets) {
        const q = await markets.quote([symbol]);
        if (!q[0]) return json({ error: 'Kürzel unbekannt. Mit market_quote und query suchen.' });
        name = q[0].name;
      }
      const p = ctx.propose(`Zur Watchlist: ${name} (${symbol})`, 'Tab Märkte, gespeichert im Dashboard', {
        kind: 'watchlist_add',
        symbol,
        name,
      });
      ctx.emit({ type: 'proposal', proposal: p });
      return json({ proposal: p.id, status: 'wartet auf Bestätigung durch den Nutzer' });
    },
    ...common,
  });

  return [marketQuote, marketHistory, showChart, showKpis, showTable, showGraph, showMedia, showTimeline, addToWatchlist];
}
