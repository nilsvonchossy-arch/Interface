// Folgen laden. Reihenfolge: täglicher Lauf auf GitHub Pages (data/index.json), sonst von Hand geschriebene Folgen
// im Repo (folgen/), sonst die Demo-Folge. Das Repo ist öffentlich; ein Token ist nur gegen das Abruflimit da.
// Zwischenspeicher: 10 Minuten, Fehler werden nicht gespeichert.

import { BEISPIEL } from './beispiel';
import { z } from 'zod';
import { ArticleError, fetchArticle, type Article } from './article';
import {
  briefingSchema,
  dayIndexSchema,
  storySources,
  type Briefing,
  type DayEntry,
  type LagebildStory,
  type Origin,
} from './schema';

export interface LagebildOptions {
  /** GitHub-Pages-Adresse der App, z. B. https://nilsvonchossy-arch.github.io/Lagebild/ */
  pagesUrl?: string;
  /** owner/name des Repos */
  repo?: string;
  /** „mock“: erfundene Testfolge statt Netz */
  mode?: 'live' | 'mock';
  token?: () => Promise<string | null>;
  fetch?: typeof fetch;
  now?: () => number;
}

export interface LoadedBriefing {
  briefing: Briefing;
  origin: Origin;
}

export interface Lagebild {
  readonly pagesUrl: string;
  readonly repo: string;
  /** Verfügbare Tage, neueste zuerst */
  days(): Promise<DayEntry[]>;
  /** Folge eines Tages (ohne Datum: die neueste) */
  day(date?: string): Promise<LoadedBriefing | null>;
  story(id: string, date?: string): Promise<{ story: LagebildStory; date: string; origin: Origin } | null>;
  /** Volltext einer Quelle der Meldung (Index in storySources) */
  article(storyId: string, index?: number, date?: string): Promise<Article & { source: string }>;
}

export class LagebildError extends Error {
  override name = 'LagebildError';
}

const TTL = 10 * 60_000;
const DEMO = 'demo/2026-10-27.json';

export function createLagebild(opts: LagebildOptions = {}): Lagebild {
  const pagesUrl = (opts.pagesUrl ?? 'https://nilsvonchossy-arch.github.io/Lagebild/').replace(/\/?$/, '/');
  const repo = opts.repo ?? 'nilsvonchossy-arch/Lagebild';
  const doFetch = opts.fetch ?? fetch;
  const now = opts.now ?? (() => Date.now());
  const cache = new Map<string, { at: number; value: Promise<unknown> }>();

  const cached = <T>(key: string, load: () => Promise<T>): Promise<T> => {
    const hit = cache.get(key);
    if (hit && now() - hit.at < TTL) return hit.value as Promise<T>;
    const value = load();
    cache.set(key, { at: now(), value });
    value.catch(() => cache.delete(key));
    return value;
  };

  const json = async (url: string, auth = false): Promise<unknown | null> => {
    const headers: Record<string, string> = { accept: 'application/json' };
    if (auth && opts.token) {
      const t = await opts.token().catch(() => null);
      if (t) headers.authorization = `Bearer ${t}`;
    }
    const res = await doFetch(url, { headers, signal: AbortSignal.timeout(10_000) }).catch(() => null);
    if (!res) throw new LagebildError(`Nicht erreichbar: ${url}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new LagebildError(`${url} antwortet mit ${res.status}`);
    return res.json();
  };

  const parse = (data: unknown, where: string): Briefing => {
    const r = briefingSchema.safeParse(data);
    if (!r.success) throw new LagebildError(`Folge in ${where} hat ein unbekanntes Format: ${r.error.issues[0]?.message ?? ''}`);
    return r.data;
  };

  if (opts.mode === 'mock') {
    const fixture = parse(BEISPIEL, 'Testdaten');
    return makeApi(
      async () => [{ date: fixture.date, origin: 'test', episode: fixture.episode, top: fixture.stories[0]?.short }],
      async () => ({ briefing: fixture, origin: 'test' }),
    );
  }

  /** Täglicher Lauf: Pages data/index.json */
  const liveDays = () =>
    cached('live-index', async () => {
      const data = await json(`${pagesUrl}data/index.json`);
      if (!data) return [];
      const idx = dayIndexSchema.safeParse(data);
      return idx.success
        ? idx.data.days.map((d) => ({ date: d.date, origin: 'live' as const, episode: d.episode, top: d.top }))
        : [];
    });

  /** Von Hand geschriebene Folgen: folgen/JJJJ-MM-TT.json im Repo */
  const handDays = () =>
    cached('folgen', async () => {
      const list = await json(`https://api.github.com/repos/${repo}/contents/folgen`, true);
      const files = z.array(z.object({ name: z.string() })).safeParse(list);
      if (!files.success) return [];
      return files.data
        .map((f) => /^(\d{4}-\d{2}-\d{2})\.json$/.exec(f.name)?.[1])
        .filter((d): d is string => Boolean(d))
        .map((date) => ({ date, origin: 'folge' as const }));
    });

  const days = async (): Promise<DayEntry[]> => {
    const [live, hand] = await Promise.all([liveDays().catch(() => []), handDays().catch(() => [])]);
    const byDate = new Map<string, DayEntry>();
    for (const d of [...hand, ...live]) byDate.set(d.date, d); // täglicher Lauf hat Vorrang
    const list = [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
    return list.length ? list : [{ date: '2026-10-27', origin: 'demo' }];
  };

  const day = async (date?: string): Promise<LoadedBriefing | null> => {
    const list = await days();
    const entry = date ? list.find((d) => d.date === date) : list[0];
    if (!entry) return null;
    return cached(`day:${entry.origin}:${entry.date}`, async () => {
      const url =
        entry.origin === 'live'
          ? `${pagesUrl}data/${entry.date}.json`
          : entry.origin === 'folge'
            ? `https://raw.githubusercontent.com/${repo}/main/folgen/${entry.date}.json`
            : `${pagesUrl}${DEMO}`;
      const data = await json(url);
      if (!data) throw new LagebildError(`Folge vom ${entry.date} nicht gefunden`);
      return { briefing: parse(data, url), origin: entry.origin };
    });
  };

  return makeApi(days, day);

  function makeApi(daysFn: () => Promise<DayEntry[]>, dayFn: (date?: string) => Promise<LoadedBriefing | null>): Lagebild {
    const story: Lagebild['story'] = async (id, date) => {
      const d = await dayFn(date);
      const s = d?.briefing.stories.find((x) => x.id === id);
      return d && s ? { story: s, date: d.briefing.date, origin: d.origin } : null;
    };
    return {
      pagesUrl,
      repo,
      days: daysFn,
      day: dayFn,
      story,
      async article(storyId, index = 0, date) {
        const found = await story(storyId, date);
        if (!found) throw new LagebildError('Meldung nicht gefunden');
        const src = storySources(found.story)[index];
        if (!src) throw new LagebildError('Diese Quelle gibt es nicht');
        if (opts.mode === 'mock') {
          // Testdaten: Artikel aus den Fakten, kein Netz
          const text = found.story.facts.map((f) => f.text).join(' ');
          return { url: src.url, title: src.name, text: `${found.story.brief} ${text}`, source: src.name };
        }
        const a = await cached(`article:${src.url}`, () => fetchArticle(src.url, doFetch));
        return { ...a, source: src.name };
      },
    };
  }
}

export { ArticleError };
