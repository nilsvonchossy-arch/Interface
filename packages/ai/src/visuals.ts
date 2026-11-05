// Komponenten-Registry der Bühne (PLAN.md, Live-Visualisierungen): Die KI schreibt keinen UI-Code. Sie ruft show_*
// mit strukturierten Daten auf, der Server prüft sie hier mit Zod, das Frontend rendert fertige Komponenten.
// Dieselben Schemas prüfen angepinnte Karten, wenn sie aus dem Vault gelesen werden.

import { rangeSchema, symbolSchema } from '@cortex/markets/types';
import { z } from 'zod';

const title = z.string().trim().min(1).max(120);
const text = (max: number) => z.string().trim().max(max);
const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}/, 'Datum als JJJJ-MM-TT');

const kpi = z.object({
  label: z.string().trim().min(1).max(40),
  value: z.union([z.number().finite(), z.string().trim().min(1).max(24)]),
  unit: text(12).optional(),
  /** Veränderung in Prozent, z. B. -1.2 */
  delta: z.number().finite().optional(),
  hint: text(80).optional(),
});

const point = z.object({ t: z.string().min(1).max(40), v: z.number().finite() });
const candle = z.object({ t: z.string().min(1).max(40), o: z.number(), h: z.number(), l: z.number(), c: z.number() });

/** Woher die Daten kommen: Bei Kursen lädt Cortex sie selbst (auch für angepinnte Karten, dann immer aktuell). */
export const marketSourceSchema = z.object({ kind: z.literal('market'), symbol: symbolSchema, range: rangeSchema });

export const chartSchema = z
  .object({
    type: z.literal('chart'),
    title,
    subtitle: text(200).optional(),
    kind: z.enum(['line', 'area', 'bar', 'candle']),
    unit: text(12).optional(),
    series: z
      .array(z.object({ name: z.string().trim().min(1).max(60), points: z.array(point).min(1).max(500) }))
      .min(1)
      .max(4)
      .optional(),
    candles: z.array(candle).min(2).max(500).optional(),
    kpis: z.array(kpi).max(4).optional(),
    source: marketSourceSchema.optional(),
  })
  .refine((c) => c.series || c.candles || c.source, 'Daten (series, candles) oder eine Quelle angeben');

export const kpisSchema = z.object({
  type: z.literal('kpis'),
  title,
  items: z.array(kpi).min(1).max(6),
});

const cell = z.union([z.string().max(200), z.number().finite(), z.null()]);
export const tableSchema = z
  .object({
    type: z.literal('table'),
    title,
    columns: z
      .array(
        z.object({
          key: z.string().min(1).max(40),
          label: z.string().trim().min(1).max(40),
          align: z.enum(['left', 'right']).optional(),
        }),
      )
      .min(1)
      .max(8),
    rows: z.array(z.record(z.string(), cell)).max(100),
  })
  .refine((t) => new Set(t.columns.map((c) => c.key)).size === t.columns.length, 'Spaltenschlüssel doppelt');

export const graphSchema = z.object({
  type: z.literal('graph'),
  title,
  /** Notiz in der Mitte */
  center: z.string().max(400).optional(),
  nodes: z
    .array(z.object({ id: z.string().max(400), label: z.string().max(120), type: z.string().max(40).nullable() }))
    .min(1)
    .max(60),
  edges: z.array(z.object({ source: z.string().max(400), target: z.string().max(400) })).max(200),
});

/** Nur https. YouTube wird über youtube-nocookie eingebettet; beides lädt erst nach einem Klick (Datenschutz). */
export const mediaSchema = z.object({
  type: z.literal('media'),
  title,
  kind: z.enum(['image', 'youtube']),
  url: z.url({ protocol: /^https$/ }).max(500),
  caption: text(200).optional(),
});

export const timelineSchema = z.object({
  type: z.literal('timeline'),
  title,
  items: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(80),
        start: isoDay,
        end: isoDay.optional(),
        group: text(40).optional(),
        tone: z.enum(['accent', 'success', 'warning', 'danger', 'info']).optional(),
      }),
    )
    .min(1)
    .max(40),
});

export const visualSpecSchema = z.union([chartSchema, kpisSchema, tableSchema, graphSchema, mediaSchema, timelineSchema]);
export type VisualSpec = z.infer<typeof visualSpecSchema>;
export type ChartSpec = z.infer<typeof chartSchema>;
export type KpisSpec = z.infer<typeof kpisSchema>;
export type TableSpec = z.infer<typeof tableSchema>;
export type GraphSpec = z.infer<typeof graphSchema>;
export type MediaSpec = z.infer<typeof mediaSchema>;
export type TimelineSpec = z.infer<typeof timelineSchema>;

/** Eine Karte auf der Bühne */
export type Visual = VisualSpec & { id: string; createdAt: string };

/** YouTube-Adresse → ID, sonst null. */
export { youtubeId } from './youtube';

/** Für angepinnte Kurs-Charts: Daten weglassen, sie werden beim Anzeigen frisch geladen. */
export function stripForPin(v: VisualSpec): VisualSpec {
  if (v.type === 'chart' && v.source) {
    const { series: _s, candles: _c, kpis: _k, ...rest } = v;
    return rest;
  }
  return v;
}
