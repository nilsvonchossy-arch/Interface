// Chat-Dienst mit der gespielten KI: ganze Runde mit Werkzeugen, Speicherung, Bestätigung über den Dienst.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createChatService, errorText, type ChatEvent } from '../src';
import { setup, type TestEnv } from './helpers';

let env: TestEnv | null = null;
afterEach(async () => {
  await env?.cleanup();
  env = null;
});

const NOW = () => new Date('2026-11-05T10:00:00Z');

async function service() {
  env = await setup();
  return {
    env,
    chat: createChatService({ vault: env.vault, store: env.store, timeZone: 'Europe/Vienna', mode: 'mock', now: NOW }),
  };
}

describe('ChatService (mock)', () => {
  it('beantwortet „Was steht diese Woche an?“ über Kalender und Aufgaben, mit Verweisen', async () => {
    const { chat } = await service();
    const events: ChatEvent[] = [];
    await chat.send({ text: 'Was steht diese Woche an?', ui: { route: '/' } }, (e) => events.push(e));

    expect(events[0]).toMatchObject({ type: 'start', model: 'mock' });
    expect(events.filter((e) => e.type === 'tool' && e.status === 'done').map((e) => e.type === 'tool' && e.name)).toEqual([
      'list_events',
      'list_tasks',
    ]);
    const text = events.map((e) => (e.type === 'text' ? e.delta : '')).join('');
    expect(text).toContain('Lernblock Statistik');
    expect(text).toContain('[[planung/aufgaben.md|aufgaben]]');
    expect(events.at(-1)).toMatchObject({ type: 'done' });

    const conv = chat.conversation()!;
    expect(conv.title).toBe('Was steht diese Woche an?');
    expect(conv.turns.map((t) => t.role)).toEqual(['user', 'assistant']);
    expect(conv.turns[1]!.tools?.map((t) => t.status)).toEqual(['done', 'done']);
  });

  it('Abhaken erscheint als Vorschlag und wird erst mit confirm() geschrieben', async () => {
    const { chat, env } = await service();
    const events: ChatEvent[] = [];
    await chat.send({ text: 'Hak A0001 ab', ui: { route: '/todos' } }, (e) => events.push(e));
    const proposal = events.find((e) => e.type === 'proposal');
    expect(proposal?.type === 'proposal' && proposal.proposal.status).toBe('pending');
    const file = () => readFileSync(join(env.vaultPath, 'planung/aufgaben.md'), 'utf8');
    expect(file()).toContain('| A0001 | Quiz Statistik bearbeiten | Studium | offen |');

    const conv = chat.conversation()!;
    expect(conv.turns[1]!.proposals).toHaveLength(1);
    expect(conv.proposalList[0]!.status).toBe('pending');

    const id = conv.proposalList[0]!.id;
    expect((await chat.confirm(id)).status).toBe('done');
    expect(file()).toContain('| A0001 | Quiz Statistik bearbeiten | Studium | erledigt |');
    expect(chat.conversation()!.proposalList[0]!.status).toBe('done');
  });

  it('setzt ein Gespräch fort und schreibt Inbox-Notizen ohne Rückfrage', async () => {
    const { chat, env } = await service();
    let id = '';
    await chat.send({ text: 'Was steht diese Woche an?', ui: { route: '/' } }, (e) => {
      if (e.type === 'start') id = e.conversationId;
    });
    await chat.send({ conversationId: id, text: 'Merk dir: Buch über Statistik ausleihen', ui: { route: '/' } }, () => {});
    const conv = chat.conversation(id)!;
    expect(conv.turns).toHaveLength(4);
    expect(conv.messages).toHaveLength(4);
    expect(readFileSync(join(env.vaultPath, '00_inbox/2026-11-05 Buch über Statistik ausleihen.md'), 'utf8')).toContain(
      'Buch über Statistik ausleihen',
    );
    expect(chat.list()).toHaveLength(1);
  });

  it('ohne Schlüssel kommt eine verständliche Meldung, der Verlauf bleibt heil', async () => {
    env = await setup();
    const chat = createChatService({ vault: env.vault, store: env.store, timeZone: 'Europe/Vienna', apiKey: '', now: NOW });
    expect(chat.ready()).toBe(false);
    await expect(chat.send({ text: 'Hallo', ui: { route: '/' } }, () => {})).rejects.toThrow(/CORTEX_CLAUDE_KEY/);
  });

  it('errorText verrät keine Interna', () => {
    expect(errorText({ status: 401, message: 'invalid x-api-key sk-ant-123' })).toBe(
      'Der Claude-Schlüssel wird nicht angenommen. Bitte in .env prüfen.',
    );
    expect(errorText({ status: 529 })).toMatch(/überlastet/);
  });
});
