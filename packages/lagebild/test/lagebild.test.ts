// Lagebild: Format, Ladereihenfolge (täglicher Lauf → Folgen im Repo → Demo), Artikeltext. Ohne Netz.

import { describe, expect, it } from 'vitest';
import { createLagebild, extractText, fetchArticle, headlineParts, plainHeadline, storySources } from '../src';
import { BEISPIEL } from '../src/beispiel';

const day = (date: string, extra: Record<string, unknown> = {}) => ({
  ...(BEISPIEL as Record<string, unknown>),
  date,
  ...extra,
});

/** Gespielter Server: Adresse → Antwort */
function fakeFetch(routes: Record<string, unknown | number>) {
  const calls: string[] = [];
  const f = (async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    const hit = routes[url];
    if (hit === undefined) return new Response('nicht da', { status: 404 });
    if (typeof hit === 'number') return new Response('', { status: hit });
    if (typeof hit === 'string')
      return new Response(hit, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
    return new Response(JSON.stringify(hit), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  return { f, calls };
}

const PAGES = 'https://pages.test/Lagebild/';
const API = 'https://api.github.com/repos/o/Lagebild/contents/folgen';

describe('Laden', () => {
  it('nimmt den täglichen Lauf vor den Folgen im Repo', async () => {
    const { f } = fakeFetch({
      [`${PAGES}data/index.json`]: { schema: 2, days: [{ date: '2026-11-06', episode: 9, top: 'Live' }] },
      [`${PAGES}data/2026-11-06.json`]: day('2026-11-06'),
      [API]: [{ name: '2026-10-29.json' }, { name: 'README.md' }],
      'https://raw.githubusercontent.com/o/Lagebild/main/folgen/2026-10-29.json': day('2026-10-29'),
    });
    const lb = createLagebild({ pagesUrl: PAGES, repo: 'o/Lagebild', fetch: f });
    expect((await lb.days()).map((d) => `${d.date}:${d.origin}`)).toEqual(['2026-11-06:live', '2026-10-29:folge']);
    expect((await lb.day())?.origin).toBe('live');
    expect((await lb.day('2026-10-29'))?.briefing.date).toBe('2026-10-29');
  });

  it('fällt ohne täglichen Lauf und ohne Folgen auf die Demo zurück', async () => {
    const { f } = fakeFetch({ [`${PAGES}demo/2026-10-27.json`]: day('2026-10-27', { schema: 2 }) });
    const lb = createLagebild({ pagesUrl: PAGES, repo: 'o/Lagebild', fetch: f });
    const d = await lb.day();
    expect(d).toMatchObject({ origin: 'demo', briefing: { date: '2026-10-27' } });
  });

  it('speichert 10 Minuten zwischen und lehnt kaputte Folgen ab', async () => {
    let t = 0;
    const { f, calls } = fakeFetch({
      [`${PAGES}data/index.json`]: { days: [{ date: '2026-11-06' }] },
      [`${PAGES}data/2026-11-06.json`]: { schema: 2, date: 'kaputt', stories: [] },
    });
    const lb = createLagebild({ pagesUrl: PAGES, repo: 'o/Lagebild', fetch: f, now: () => t });
    await expect(lb.day()).rejects.toThrow(/unbekanntes Format/);
    const before = calls.length;
    await lb.days();
    expect(calls.length).toBe(before); // Index aus dem Zwischenspeicher
    t += 11 * 60_000;
    await lb.days();
    expect(calls.length).toBeGreaterThan(before);
  });

  it('Testdaten: Meldung, Quellen und Artikel ohne Netz', async () => {
    const lb = createLagebild({ mode: 'mock' });
    const s = await lb.story('nordland');
    expect(s?.story.format).toBe('fokus');
    expect(storySources(s!.story).map((x) => x.name)).toEqual(['Nordland Zeitung', 'Beispiel-Rundfunk']);
    expect(s?.story.timeline).toHaveLength(4);
    const a = await lb.article('nordland', 1);
    expect(a.source).toBe('Beispiel-Rundfunk');
    await expect(lb.article('nordland', 5)).rejects.toThrow(/Quelle/);
    await expect(lb.article('gibt-es-nicht')).rejects.toThrow(/Meldung/);
  });
});

describe('Schlagzeile', () => {
  it('trennt Akzente', () => {
    expect(headlineParts('[Israel] wählt mit [Rekord]beteiligung')).toEqual([
      { text: 'Israel', accent: true },
      { text: ' wählt mit ', accent: false },
      { text: 'Rekord', accent: true },
      { text: 'beteiligung', accent: false },
    ]);
    expect(plainHeadline('[VW] mit [Milliarden]verlust')).toBe('VW mit Milliardenverlust');
  });
});

describe('Artikel', () => {
  const html = `<html><head><title>Großes Ereignis &ndash; Zeitung</title><script>var x="<p>kein Text</p>"</script></head>
    <body><nav><p>Menü Menü Menü Menü Menü Menü Menü Menü Menü</p></nav>
    <article><h2>Was passiert ist</h2><p>Die Regierung hat am Dienstag ein neues Gesetz beschlossen, das ab Januar gilt.</p>
    <p>Kritiker sagen, das Gesetz gehe nicht weit genug. Die Opposition kündigt Widerstand an &amp; will klagen.</p>
    <figure><figcaption>Bild: Agentur</figcaption></figure></article><footer><p>Impressum und Datenschutz und mehr Text hier</p></footer></body></html>`;

  it('liest Absätze aus dem Artikel, ohne Menü, Skript und Fußzeile', () => {
    const { title, text } = extractText(html);
    expect(title).toBe('Großes Ereignis – Zeitung');
    expect(text).toContain('Die Regierung hat am Dienstag ein neues Gesetz beschlossen');
    expect(text).toContain('Widerstand an & will klagen.');
    expect(text).not.toMatch(/Menü|kein Text|Impressum|Agentur/);
  });

  it('lädt nur https und meldet gesperrte Seiten verständlich', async () => {
    const long = html.replace('</article>', `<p>${'Mehr Inhalt zum Thema. '.repeat(20)}</p></article>`);
    const { f } = fakeFetch({ 'https://zeitung.test/a': long, 'https://zeitung.test/gesperrt': 403 });
    await expect(fetchArticle('http://zeitung.test/a', f)).rejects.toThrow(/https/);
    await expect(fetchArticle('https://localhost/x', f)).rejects.toThrow(/lokal/);
    await expect(fetchArticle('https://zeitung.test/gesperrt', f)).rejects.toThrow(/403/);
    const a = await fetchArticle('https://zeitung.test/a', f);
    expect(a.text).toContain('neues Gesetz');
  });
});

// Echter Abruf nur auf Wunsch: CORTEX_LAGEBILD_LIVE=1 pnpm --filter @cortex/lagebild test
describe.skipIf(!process.env.CORTEX_LAGEBILD_LIVE)('Lagebild (live)', () => {
  it('findet die Folgen aus dem Repo und die Demo', async () => {
    const lb = createLagebild();
    const days = await lb.days();
    expect(days.length).toBeGreaterThan(0);
    const d = await lb.day();
    expect(d?.briefing.stories.length).toBeGreaterThan(0);
    const demo = await createLagebild({
      pagesUrl: 'https://nilsvonchossy-arch.github.io/Lagebild/',
      repo: 'nilsvonchossy-arch/gibt-es-nicht',
    }).day();
    expect(demo?.origin).toBe('demo');
  }, 30_000);
});
