// Bühne: show_* prüft mit Zod und schickt Karten, Kurs-Charts holen ihre Daten selbst, Watchlist nur mit Klick.

import { createMarkets } from '@cortex/markets';
import { afterEach, describe, expect, it } from 'vitest';
import {
  chartSchema,
  createProposals,
  createTools,
  marketChart,
  neighborhood,
  stripForPin,
  visualSpecSchema,
  youtubeId,
  type ChatEvent,
} from '../src';
import { setup, type TestEnv } from './helpers';

let env: TestEnv | null = null;
afterEach(async () => {
  await env?.cleanup();
  env = null;
});

async function stage() {
  env = await setup();
  const events: ChatEvent[] = [];
  const proposals = createProposals(env.store);
  const list = createTools({
    vault: env.vault,
    timeZone: 'Europe/Vienna',
    today: '2026-11-05',
    conversationId: 'c-1',
    inboxDir: '00_inbox',
    markets: createMarkets('mock'),
    propose: (t, d, a) => proposals.add('c-1', t, d, a),
    emit: (e) => events.push(e),
  });
  const byName = new Map(list.map((t) => [t.name, t]));
  const run = async (name: string, input: unknown) => {
    const tool = byName.get(name)!;
    return JSON.parse((await tool.run(tool.parse(input))) as string) as Record<string, unknown>;
  };
  const visuals = () => events.flatMap((e) => (e.type === 'visual' ? [e.visual] : []));
  return { env, events, run, visuals, proposals, byName };
}

describe('show_chart', () => {
  it('lädt Kurse selbst und zeigt Kennzahlen', async () => {
    const { run, visuals } = await stage();
    const res = await run('show_chart', { market: { symbol: '^GDAXI', range: '6mo' } });
    expect(res).toMatchObject({ shown: expect.stringMatching(/^vis-/), currency: 'EUR' });
    const [v] = visuals();
    expect(v).toMatchObject({ type: 'chart', title: 'DAX', kind: 'area', unit: 'EUR', subtitle: '6 Monate · Testdaten' });
    if (v?.type !== 'chart') throw new Error('kein Chart');
    expect(v.series?.[0]?.points).toHaveLength(126);
    expect(v.kpis?.map((k) => k.label)).toEqual(['Aktuell', '6 Monate', 'Hoch', 'Tief']);
    expect(v.source).toEqual({ kind: 'market', symbol: '^GDAXI', range: '6mo' });
  });

  it('nimmt eigene Zahlen und lehnt Unsinn ab', async () => {
    const { run, visuals, byName } = await stage();
    await run('show_chart', {
      title: 'Aufgaben pro Woche',
      kind: 'bar',
      series: [
        {
          name: 'Erledigt',
          points: [
            { t: 'KW 44', v: 5 },
            { t: 'KW 45', v: 8 },
          ],
        },
      ],
    });
    expect(visuals()[0]).toMatchObject({ type: 'chart', kind: 'bar', title: 'Aufgaben pro Woche' });
    expect(() => byName.get('show_chart')!.parse({ title: 'leer' })).toThrow(/market oder series/);
    expect(() => byName.get('show_chart')!.parse({ market: { symbol: '^GDAXI', range: '2w' } })).toThrow();
  });
});

describe('weitere Karten', () => {
  it('Kennzahlen, Tabelle, Zeitachse und Medien werden geprüft', async () => {
    const { run, visuals, byName } = await stage();
    await run('show_kpis', {
      title: 'Semester',
      items: [
        { label: 'ECTS', value: 30 },
        { label: 'Schnitt', value: '1,8' },
      ],
    });
    await run('show_table', {
      title: 'Fristen',
      columns: [
        { key: 'was', label: 'Was' },
        { key: 'wann', label: 'Wann', align: 'right' },
      ],
      rows: [{ was: 'Quiz', wann: '06.11.' }],
    });
    await run('show_timeline', { title: 'Plan', items: [{ label: 'Klausur', start: '2026-11-25' }] });
    await run('show_media', { title: 'Video', kind: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ' });
    expect(visuals().map((v) => v.type)).toEqual(['kpis', 'table', 'timeline', 'media']);
    expect(await run('show_media', { title: 'x', kind: 'image', url: 'http://unsicher.example/a.png' })).toMatchObject({
      error: expect.any(String),
    });
    expect(() => byName.get('show_kpis')!.parse({ title: 'x', items: [] })).toThrow();
    expect(() => byName.get('show_timeline')!.parse({ title: 'x', items: [{ label: 'a', start: '25.11.2026' }] })).toThrow();
  });

  it('show_graph zeigt die Nachbarschaft einer Notiz', async () => {
    const { run, visuals } = await stage();
    const res = await run('show_graph', { note: 'projekte/Garten.md' });
    expect(res).toMatchObject({ nodes: 1 });
    expect(visuals()[0]).toMatchObject({ type: 'graph', center: 'projekte/Garten.md', title: 'Rund um Garten' });
    expect(await run('show_graph', { note: 'me/privat/geheim.md' })).toMatchObject({ error: expect.any(String) });
  });
});

describe('Watchlist', () => {
  it('schlägt nur vor; erst confirm schreibt ins Dashboard', async () => {
    const { run, events, proposals, env } = await stage();
    expect(await run('add_to_watchlist', { symbol: '^GDAXI' })).toMatchObject({ info: 'Schon in der Watchlist' });
    const res = await run('add_to_watchlist', { symbol: 'SAP.DE' });
    expect(res).toMatchObject({ status: expect.stringMatching(/Bestätigung/) });
    expect((await env.vault.dashboard()).exists).toBe(false);
    const p = events.find((e) => e.type === 'proposal');
    if (p?.type !== 'proposal') throw new Error('kein Vorschlag');
    expect((await proposals.confirm(p.proposal.id, env.vault)).result).toMatch(/^hinzugefügt/);
    expect((await env.vault.dashboard()).watchlist).toEqual([
      '^GDAXI',
      '^GSPC',
      'EUNL.DE',
      'BTC-EUR',
      'EURUSD=X',
      'GC=F',
      'SAP.DE',
    ]);
  });
});

describe('Hilfen', () => {
  it('youtubeId, stripForPin und neighborhood', async () => {
    expect(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('https://boese.example/watch?v=dQw4w9WgXcQ')).toBeNull();

    const { spec: chart } = await marketChart(createMarkets('mock'), { symbol: 'BTC-EUR', range: '1mo' });
    const pinned = stripForPin(chart);
    expect(pinned).not.toHaveProperty('series');
    expect(chartSchema.safeParse(pinned).success).toBe(true);
    expect(visualSpecSchema.safeParse({ type: 'chart', title: 'x', kind: 'line' }).success).toBe(false);

    const g = {
      nodes: ['a', 'b', 'c', 'd'].map((p, i) => ({ path: p, title: p.toUpperCase(), type: null, folder: '', degree: 4 - i })),
      edges: [
        { source: 'a', target: 'b' },
        { source: 'b', target: 'c' },
        { source: 'c', target: 'd' },
      ],
    };
    expect(neighborhood(g, 'a', 1).nodes.map((n) => n.id)).toEqual(['a', 'b']);
    expect(neighborhood(g, 'a', 2).nodes.map((n) => n.id)).toEqual(['a', 'b', 'c']);
    expect(neighborhood(g, 'b', 1).edges).toHaveLength(2);
  });
});
