import 'server-only';

// Lagebild (Phase 6): tägliches News-Update aus dem Repo nilsvonchossy-arch/Lagebild. Gelesen von GitHub Pages
// (täglicher Lauf), sonst Folgen im Repo, sonst die Demo. CORTEX_LAGEBILD=mock: erfundene Testfolge.

import { createLagebild, type Lagebild, type LoadedBriefing } from '@cortex/lagebild';
import type { HeuteData } from '@/mocks/heute';
import { githubToken } from './github';

const holder = globalThis as unknown as { __cortexLagebild?: { key: string; lb: Lagebild } };

export const LAGEBILD_WORKFLOW = 'update.yml';

export function getLagebild(): Lagebild {
  const mode = process.env.CORTEX_LAGEBILD === 'mock' ? 'mock' : 'live';
  const pagesUrl = process.env.CORTEX_LAGEBILD_URL?.trim() || 'https://nilsvonchossy-arch.github.io/Lagebild/';
  const repo = process.env.CORTEX_LAGEBILD_REPO?.trim() || 'nilsvonchossy-arch/Lagebild';
  const key = `${mode}|${pagesUrl}|${repo}`;
  if (holder.__cortexLagebild?.key !== key) {
    const lb = createLagebild({ mode, pagesUrl, repo, token: githubToken });
    holder.__cortexLagebild = { key, lb };
    // Vorwärmen: Heute soll nicht auf das Netz warten
    void lb.day().catch(() => undefined);
  }
  return holder.__cortexLagebild.lb;
}

const ORIGIN: Record<string, string> = {
  live: 'Täglicher Lauf',
  folge: 'Von Hand erstellte Folge',
  demo: 'Demo-Folge',
  test: 'Testdaten',
};
const COLORS = ['lavender', 'pink', 'mint', 'sky'] as const;

/** Tagesbriefing-Karte auf Heute aus einer Lagebild-Folge (die ersten drei Meldungen). */
export function briefingForHeute(loaded: LoadedBriefing, timeZone: string): HeuteData['briefing'] {
  const b = loaded.briefing;
  const dur = b.audio?.dur;
  const time = b.generated
    ? new Intl.DateTimeFormat('de-AT', { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(b.generated))
    : '';
  return {
    episode: b.episode ?? 0,
    duration: dur ? `${Math.floor(dur / 60)}:${String(Math.round(dur % 60)).padStart(2, '0')}` : 'Folge',
    publishedAt: time,
    origin: ORIGIN[loaded.origin] ?? loaded.origin,
    stories: b.stories.slice(0, 3).map((s) => {
      const k = Math.max(
        0,
        b.categories.findIndex((c) => c.id === s.category),
      );
      return {
        category: b.categories[k]?.name ?? s.topic,
        color: COLORS[k % COLORS.length]!,
        place: s.label ? s.label.charAt(0) + s.label.slice(1).toLowerCase() : s.topic,
        headline: s.headline,
        source: s.source.name,
      };
    }),
  };
}

/** Folge laden, aber höchstens ms warten (für Seiten, die sonst hängen würden). */
export async function lagebildWithin(ms: number, date?: string): Promise<LoadedBriefing | null> {
  return Promise.race([
    getLagebild()
      .day(date)
      .catch(() => null),
    new Promise<null>((r) => setTimeout(() => r(null), ms)),
  ]);
}
