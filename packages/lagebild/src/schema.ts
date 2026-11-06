// Datenformat einer Lagebild-Folge (Repo nilsvonchossy-arch/Lagebild, src/shared/types.ts, Schema 2).
// Bewusst nachsichtig: unbekannte Felder bleiben erhalten (z. B. aus Schema 3: Hintergrund, Zeitleiste, Akteure),
// fehlende optionale Felder schaden nicht. Cortex zeigt an, was da ist.
// Auch für den Browser nutzbar (@cortex/lagebild/schema), hängt nur an Zod.

import { z } from 'zod';

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const sourceSchema = z.looseObject({
  name: z.string(),
  url: z.string(),
  date: z.string().optional(),
  title: z.string().optional(),
});

export const factSchema = z.looseObject({
  id: z.string(),
  text: z.string(),
  /** Schema 3: Art des Fakts (kern, problem, hintergrund …) und Index der Quelle in story.sources */
  kind: z.string().optional(),
  source: z.number().int().optional(),
});

const factRefs = z.array(z.string()).optional();

export const storySchema = z.looseObject({
  id: z.string(),
  category: z.string(),
  topic: z.string(),
  relevance: z.number().optional(),
  relevanceNote: z.string().optional(),
  /** aufmacher, meldung, kurz; Schema 3 zusätzlich fokus */
  format: z.string(),
  country: z.string().optional(),
  label: z.string().optional(),
  flag: z.string().optional(),
  lon: z.number().optional(),
  lat: z.number().optional(),
  headline: z.string(),
  brief: z.string(),
  figure: z
    .looseObject({
      value: z.number(),
      dec: z.number(),
      prefix: z.string().optional(),
      suffix: z.string().optional(),
      label: z.string(),
    })
    .optional(),
  source: sourceSchema,
  short: z.string(),
  facts: z.array(factSchema),
  symbol: z.string().optional(),
  comparison: z
    .looseObject({
      label: z.string(),
      unit: z.string(),
      dec: z.number(),
      items: z.array(z.object({ label: z.string(), value: z.number() })),
      facts: factRefs,
    })
    .optional(),
  deadline: z
    .looseObject({ time: z.string().optional(), date: z.string().optional(), label: z.string(), facts: factRefs })
    .optional(),
  images: z
    .array(
      z.looseObject({
        src: z.string(),
        motif: z.string(),
        author: z.string(),
        license: z.string(),
        page: z.string(),
      }),
    )
    .optional(),
  // Schema 3 (Erweiterungen aus dem Lagebild-Repo, alle optional)
  sources: z.array(sourceSchema).optional(),
  background: z.looseObject({ facts: factRefs }).optional(),
  timeline: z.array(z.looseObject({ date: z.string(), label: z.string(), facts: factRefs })).optional(),
  actors: z
    .array(z.looseObject({ name: z.string(), role: z.string().optional(), position: z.string().optional(), facts: factRefs }))
    .optional(),
  chain: z.array(z.looseObject({ label: z.string(), facts: factRefs })).optional(),
});

export const lineSchema = z.looseObject({
  role: z.string(),
  text: z.string(),
  story: z.string().optional(),
  kind: z.string(),
  facts: factRefs,
});

export const briefingSchema = z.looseObject({
  schema: z.number(),
  date: isoDay,
  generated: z.string().optional(),
  note: z.string().optional(),
  episode: z.number().optional(),
  tone: z.string().optional(),
  categories: z.array(z.looseObject({ id: z.string(), name: z.string(), color: z.string() })),
  stories: z.array(storySchema),
  script: z.array(lineSchema).optional(),
  markets: z
    .looseObject({
      asOf: z.string().optional(),
      items: z.array(z.looseObject({ id: z.string(), name: z.string(), value: z.number(), changePct: z.number().optional() })),
    })
    .optional(),
  audio: z.looseObject({ src: z.string(), dur: z.number().optional() }).optional(),
  meta: z.looseObject({ model: z.string().optional(), costUsd: z.number().optional() }).optional(),
});

export const dayIndexSchema = z.looseObject({
  schema: z.number().optional(),
  days: z.array(
    z.looseObject({ date: isoDay, count: z.number().optional(), top: z.string().optional(), episode: z.number().optional() }),
  ),
});

export type LagebildSource = z.infer<typeof sourceSchema>;
export type LagebildFact = z.infer<typeof factSchema>;
export type LagebildStory = z.infer<typeof storySchema>;
export type LagebildLine = z.infer<typeof lineSchema>;
export type Briefing = z.infer<typeof briefingSchema>;

/** Woher eine Folge stammt: täglicher Lauf (GitHub Pages), von Hand geschriebene Folge im Repo, Demo */
export type Origin = 'live' | 'folge' | 'demo' | 'test';

export interface DayEntry {
  date: string;
  origin: Origin;
  episode?: number | undefined;
  top?: string | undefined;
}

export const FORMAT_LABEL: Record<string, string> = {
  fokus: 'Im Fokus',
  aufmacher: 'Aufmacher',
  meldung: 'Meldung',
  kurz: 'Kurz notiert',
};

/** „[Israel] wählt mit [Rekord]beteiligung“ → Teile mit Akzent-Markierung */
export function headlineParts(headline: string): { text: string; accent: boolean }[] {
  const parts: { text: string; accent: boolean }[] = [];
  const re = /\[([^\]]+)\]/g;
  let last = 0;
  for (const m of headline.matchAll(re)) {
    if (m.index > last) parts.push({ text: headline.slice(last, m.index), accent: false });
    parts.push({ text: m[1]!, accent: true });
    last = m.index + m[0].length;
  }
  if (last < headline.length) parts.push({ text: headline.slice(last), accent: false });
  return parts;
}

export const plainHeadline = (h: string) => h.replace(/\[([^\]]+)\]/g, '$1');

/** Alle Quellen einer Meldung (Schema 3: sources, sonst nur die Hauptquelle) */
export function storySources(s: LagebildStory): LagebildSource[] {
  if (s.sources?.length) return s.sources;
  return [s.source];
}
