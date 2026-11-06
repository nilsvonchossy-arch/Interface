// Job-Board: Treffer aus jobs.db (Spalte „Neu“) zusammen mit Bewerbungsnotizen aus dem Vault (alle anderen
// Spalten). Gemerkte Stellen stehen nur einmal da, über die Adresse verbunden. Ausgeblendete fehlen.

import type { BoardCard, BoardColumn, JobHit } from './types';

/** Was das Board von einer Bewerbungsnotiz braucht (passt zu JobView aus @cortex/vault) */
export interface JobNote {
  path: string;
  title: string;
  company: string | null;
  role: string | null;
  status: Exclude<BoardColumn, 'new'> | null;
  url: string | null;
  score: number | null;
}

const normUrl = (u: string) =>
  u
    .trim()
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '')
    .toLowerCase();

export function buildBoard(hits: JobHit[], notes: JobNote[], hidden: ReadonlySet<string>, minScore = 7): BoardCard[] {
  const byUrl = new Map(hits.filter((h) => h.url).map((h) => [normUrl(h.url), h]));
  const noted = new Set<string>();
  const cards: BoardCard[] = [];

  for (const n of notes) {
    const hit = n.url ? byUrl.get(normUrl(n.url)) : undefined;
    if (n.url) noted.add(normUrl(n.url));
    cards.push({
      id: n.path,
      column: n.status ?? 'saved',
      title: n.role ?? n.title,
      company: n.company ?? hit?.company ?? '',
      location: hit?.location || null,
      url: n.url,
      score: n.score ?? hit?.score ?? null,
      reason: hit?.reason || null,
      skillsMatch: hit?.skillsMatch ?? [],
      skillsMissing: hit?.skillsMissing ?? [],
      workModel: hit?.workModel ?? null,
      firstSeen: hit?.firstSeen ?? null,
      note: n.path,
    });
  }

  for (const h of hits) {
    if ((h.score ?? 0) < minScore || hidden.has(h.key) || (h.url && noted.has(normUrl(h.url)))) continue;
    cards.push({
      id: h.key,
      column: 'new',
      title: h.title,
      company: h.company,
      location: h.location || null,
      url: h.url || null,
      score: h.score,
      reason: h.reason || null,
      skillsMatch: h.skillsMatch,
      skillsMissing: h.skillsMissing,
      workModel: h.workModel,
      firstSeen: h.firstSeen || null,
      note: null,
    });
  }

  return cards.sort((a, b) => (b.firstSeen ?? '').localeCompare(a.firstSeen ?? '') || (b.score ?? 0) - (a.score ?? 0));
}
