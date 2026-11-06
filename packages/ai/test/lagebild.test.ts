// Lagebild-Werkzeuge: Folge, Meldung mit Fakten und Hintergrund, Quelle; Nachfrage mit der gespielten KI.

import { createLagebild } from '@cortex/lagebild';
import { afterEach, describe, expect, it } from 'vitest';
import { createChatService, createProposals, createTools, type ChatEvent } from '../src';
import { setup, type TestEnv } from './helpers';

let env: TestEnv | null = null;
afterEach(async () => {
  await env?.cleanup();
  env = null;
});

async function tools() {
  env = await setup();
  const proposals = createProposals(env.store);
  const list = createTools({
    vault: env.vault,
    timeZone: 'Europe/Vienna',
    today: '2026-11-06',
    conversationId: 'c-1',
    inboxDir: '00_inbox',
    lagebild: createLagebild({ mode: 'mock' }),
    propose: (t, d, a) => proposals.add('c-1', t, d, a),
    emit: () => {},
  });
  const byName = new Map(list.map((t) => [t.name, t]));
  const run = async (name: string, input: unknown) => {
    const tool = byName.get(name)!;
    return JSON.parse((await tool.run(tool.parse(input))) as string) as Record<string, unknown>;
  };
  return { byName, run };
}

describe('Lagebild-Werkzeuge', () => {
  it('gibt es nur mit Lagebild; Folge und Meldung mit Hintergrund', async () => {
    const { byName, run } = await tools();
    expect([...byName.keys()].filter((n) => n.startsWith('lagebild_'))).toEqual([
      'lagebild_briefing',
      'lagebild_story',
      'lagebild_source',
    ]);

    const b = await run('lagebild_briefing', {});
    expect(b).toMatchObject({ date: '2026-11-05', episode: 7 });
    expect((b.stories as { id: string; format: string }[]).map((s) => `${s.id}:${s.format}`)).toEqual([
      'nordland:Im Fokus',
      'chips:Meldung',
      'ki-regeln:Kurz notiert',
    ]);

    const s = await run('lagebild_story', { id: 'nordland' });
    expect(s.headline).toBe('Nordland: Recherche deckt geheime Verträge auf');
    const facts = s.facts as { id: string; kind?: string; source?: string }[];
    expect(facts.find((f) => f.id === 'H1')).toMatchObject({ kind: 'hintergrund', source: 'Beispiel-Rundfunk' });
    expect(s.timeline).toHaveLength(4);
    expect((s.episodeLines as string[])[0]).toBe(
      'LAGE: Eine Zeitung in Nordland hat Verträge über 2,4 Milliarden Euro veröffentlicht.',
    );
    expect(s.episodeLines).toContain('LEITUNG: Wie kam es dazu?');
    expect(await run('lagebild_story', { id: 'gibt-es-nicht' })).toMatchObject({ error: expect.any(String) });

    const src = await run('lagebild_source', { id: 'nordland', index: 1 });
    expect(src).toMatchObject({ source: 'Beispiel-Rundfunk' });
    expect(() => byName.get('lagebild_story')!.parse({ id: 'x', date: '6.11.' })).toThrow();
  });

  it('Nachfrage aus dem Lagebild: gespielte KI antwortet mit Fakten, Hintergrund und Quellen', async () => {
    env = await setup();
    const chat = createChatService({
      vault: env.vault,
      store: env.store,
      timeZone: 'Europe/Vienna',
      mode: 'mock',
      lagebild: createLagebild({ mode: 'mock' }),
    });
    const events: ChatEvent[] = [];
    await chat.send(
      { text: 'Was steckt dahinter?', ui: { route: '/lagebild', lagebild: { date: '2026-11-05', story: 'nordland' } } },
      (e) => events.push(e),
    );
    const text = events.map((e) => (e.type === 'text' ? e.delta : '')).join('');
    expect(text).toContain('Hintergrund:');
    expect(text).toContain('Baukraft hatte 2024 die Ausschreibung');
    expect(text).toContain('Quellen: Nordland Zeitung, Beispiel-Rundfunk.');
    expect(events.some((e) => e.type === 'tool' && e.name === 'lagebild_story' && e.status === 'done')).toBe(true);
  });
});
