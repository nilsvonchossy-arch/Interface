// Werkzeuge: Schemas, .cortexignore, Vorschläge statt Schreiben, Inbox frei.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createProposals, createTools, findInboxDir, inboxFileName, type ChatEvent, type ToolContext } from '../src';
import { REGISTER, setup, type TestEnv } from './helpers';

let env: TestEnv | null = null;
afterEach(async () => {
  await env?.cleanup();
  env = null;
});

async function tools(extra: Partial<ToolContext> = {}) {
  env = await setup();
  const events: ChatEvent[] = [];
  const proposals = createProposals(env.store);
  const list = createTools({
    vault: env.vault,
    timeZone: 'Europe/Vienna',
    today: '2026-11-05',
    conversationId: 'c-test',
    inboxDir: '00_inbox',
    propose: (t, d, a) => proposals.add('c-test', t, d, a),
    emit: (e) => events.push(e),
    ...extra,
  });
  const byName = new Map(list.map((t) => [t.name, t]));
  const run = async (name: string, input: unknown) => {
    const tool = byName.get(name)!;
    return JSON.parse((await tool.run(tool.parse(input))) as string) as Record<string, unknown>;
  };
  return { env, events, proposals, run, byName };
}

describe('Werkzeug-Schemas', () => {
  it('haben Namen, Beschreibung und JSON-Schema mit eager_input_streaming', async () => {
    const { byName } = await tools();
    expect([...byName.keys()]).toEqual([
      'search_notes',
      'read_note',
      'list_tasks',
      'list_events',
      'list_projects',
      'get_goals',
      'list_courses',
      'repo_status',
      'navigate',
      'open_note',
      'complete_task',
      'create_task',
      'add_inbox_note',
      'market_quote',
      'market_history',
      'show_chart',
      'show_kpis',
      'show_table',
      'show_graph',
      'show_media',
      'show_timeline',
      'add_to_watchlist',
    ]);
    for (const tool of byName.values()) {
      expect(('description' in tool && tool.description?.length) || 0).toBeGreaterThan(20);
      expect(tool).toMatchObject({ eager_input_streaming: true, input_schema: { type: 'object' } });
    }
    // Es gibt kein Werkzeug zum Löschen oder Ändern beliebiger Notizen.
    expect([...byName.keys()].some((n) => /delete|write_note|update/.test(n))).toBe(false);
  });

  it('lehnen ungültige Eingaben ab', async () => {
    const { byName } = await tools();
    expect(() => byName.get('list_events')!.parse({ from: '5.11.2026', to: '2026-11-12' })).toThrow();
    expect(() => byName.get('search_notes')!.parse({ query: '' })).toThrow();
    expect(() => byName.get('navigate')!.parse({ screen: 'einstellungen' })).toThrow();
    expect(() => byName.get('complete_task')!.parse({})).toThrow(/id oder note/);
    expect(() => byName.get('repo_status')!.parse({ repo: 'https://github.com/x/y' })).toThrow();
    expect(() => byName.get('add_inbox_note')!.parse({ title: 'x'.repeat(81), text: 'a' })).toThrow();
  });
});

describe('Lesen', () => {
  it('findet Notizen, aber nichts aus .cortexignore', async () => {
    const { run } = await tools();
    const res = (await run('search_notes', { query: 'Statistik' })) as { hits: { path: string }[] };
    expect(res.hits.map((h) => h.path)).toContain('wiki/Statistik.md');
    expect(res.hits.some((h) => h.path.startsWith('me/privat'))).toBe(false);
    expect(await run('read_note', { path: 'me/privat/geheim.md' })).toMatchObject({
      error: expect.stringMatching(/nicht gefunden/),
    });
    expect(await run('read_note', { path: 'projekte/Garten' })).toMatchObject({ title: 'Garten', type: 'projekt' });
  });

  it('liest Aufgaben mit Frist und Termine in Ortszeit', async () => {
    const { run } = await tools();
    const tasks = (await run('list_tasks', { due_before: '2026-11-10' })) as { tasks: { id: string }[] };
    expect(tasks.tasks.map((t) => t.id)).toEqual(['A0001']);
    const events = (await run('list_events', { from: '2026-11-05', to: '2026-11-12' })) as {
      events: { title: string; start?: string; source: string }[];
    };
    expect(events.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ title: 'Lernblock Statistik', start: '2026-11-06 10:00', source: 'kalender' }),
      ]),
    );
  });

  it('navigate und open_note melden eine UI-Aktion', async () => {
    const { run, events } = await tools();
    await run('navigate', { screen: 'kalender' });
    await run('open_note', { path: 'projekte/Garten.md' });
    expect(events).toEqual([
      { type: 'ui', action: { kind: 'navigate', href: '/kalender' } },
      { type: 'ui', action: { kind: 'open_note', path: 'projekte/Garten.md' } },
    ]);
  });
});

describe('Schreiben', () => {
  it('complete_task und create_task ändern nichts, sie legen Vorschläge an', async () => {
    const { run, events, proposals, env } = await tools();
    const res = await run('complete_task', { id: 'A0001' });
    expect(res).toMatchObject({ status: expect.stringMatching(/Bestätigung/) });
    await run('create_task', { text: 'Milch kaufen', due_text: '07.11.2026' });
    expect(readFileSync(join(env.vaultPath, 'planung/aufgaben.md'), 'utf8')).toBe(REGISTER);
    const proposed = events.filter((e) => e.type === 'proposal').map((e) => e.proposal);
    expect(proposed.map((p) => p.action.kind)).toEqual(['complete_task', 'create_task']);
    expect(proposed.every((p) => p.status === 'pending')).toBe(true);
    expect(proposals.get(proposed[0]!.id)?.title).toBe('Abhaken: A0001 Quiz Statistik bearbeiten');
  });

  it('complete_task meldet unbekannte Aufgaben', async () => {
    const { run } = await tools();
    expect(await run('complete_task', { id: 'A0999' })).toMatchObject({ error: expect.any(String) });
  });

  it('add_inbox_note schreibt sofort eine neue Notiz in die Inbox, mit Commit', async () => {
    const { run, env } = await tools();
    const res = await run('add_inbox_note', { title: 'Idee: Lernplan / Woche', text: 'Montags Statistik.' });
    expect(res).toMatchObject({ ok: true, note: '00_inbox/2026-11-05 Idee Lernplan Woche.md' });
    const content = readFileSync(join(env.vaultPath, '00_inbox/2026-11-05 Idee Lernplan Woche.md'), 'utf8');
    expect(content).toBe('---\nerstellt: 2026-11-05\nquelle: cortex-chat\n---\n# Idee: Lernplan / Woche\n\nMontags Statistik.\n');
    // Gleicher Titel noch einmal: neue Datei, nichts überschrieben
    const again = await run('add_inbox_note', { title: 'Idee: Lernplan / Woche', text: 'Zweite.' });
    expect(again.note).toBe('00_inbox/2026-11-05 Idee Lernplan Woche 2.md');
    expect(readdirSync(join(env.vaultPath, '00_inbox')).length).toBe(3);
    expect(existsSync(join(env.vaultPath, '.git'))).toBe(false);
  });

  it('add_inbox_note ohne Inbox-Ordner schreibt nichts', async () => {
    const { run } = await tools({ inboxDir: null });
    expect(await run('add_inbox_note', { title: 'Test', text: 'x' })).toMatchObject({ error: expect.any(String) });
  });
});

describe('Hilfen', () => {
  it('findInboxDir bevorzugt nummerierte Inbox-Ordner', () => {
    expect(findInboxDir(['wiki', '00_inbox', 'raw/inbox', 'Inbox'])).toBe('00_inbox');
    expect(findInboxDir(['00 Inbox/x', 'Daily'])).toBe('00 Inbox');
    expect(findInboxDir(['raw/inbox', 'wiki'])).toBeNull();
  });

  it('inboxFileName entfernt verbotene Zeichen', () => {
    expect(inboxFileName('2026-11-05', 'a/b: c? [[d]]')).toBe('2026-11-05 a b c d.md');
    expect(inboxFileName('2026-11-05', '...')).toBe('2026-11-05 Notiz.md');
  });
});
