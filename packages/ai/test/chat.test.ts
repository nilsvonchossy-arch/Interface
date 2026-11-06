// Chat-Schleife gegen einen gespielten API-Server (fetch mit SSE-Antworten): Werkzeug-Runde, Text-Streaming,
// Verlauf, Anfrage-Parameter. Kein echter Schlüssel, kein Netz.

import Anthropic from '@anthropic-ai/sdk';
import { afterEach, describe, expect, it } from 'vitest';
import {
  MissingKeyError,
  SYSTEM_PROMPT,
  createClient,
  createProposals,
  createTools,
  runChat,
  summarizeResult,
  type ChatEvent,
} from '../src';
import { setup, type TestEnv } from './helpers';

let env: TestEnv | null = null;
afterEach(async () => {
  await env?.cleanup();
  env = null;
});

type Block = { type: 'text'; text: string } | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> };

/** SSE-Antwort der Messages API für eine Runde. */
function sse(blocks: Block[], stopReason: string): string {
  const events: unknown[] = [
    {
      type: 'message_start',
      message: {
        id: `msg_${Math.random().toString(36).slice(2)}`,
        type: 'message',
        role: 'assistant',
        model: 'claude-sonnet-5-5',
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 100, output_tokens: 1, cache_read_input_tokens: 40, cache_creation_input_tokens: 0 },
      },
    },
  ];
  blocks.forEach((b, index) => {
    if (b.type === 'text') {
      events.push({ type: 'content_block_start', index, content_block: { type: 'text', text: '' } });
      for (const part of b.text.match(/\S+\s*/g) ?? []) {
        events.push({ type: 'content_block_delta', index, delta: { type: 'text_delta', text: part } });
      }
    } else {
      events.push({ type: 'content_block_start', index, content_block: { type: 'tool_use', id: b.id, name: b.name, input: {} } });
      events.push({
        type: 'content_block_delta',
        index,
        delta: { type: 'input_json_delta', partial_json: JSON.stringify(b.input) },
      });
    }
    events.push({ type: 'content_block_stop', index });
  });
  events.push({ type: 'message_delta', delta: { stop_reason: stopReason, stop_sequence: null }, usage: { output_tokens: 20 } });
  events.push({ type: 'message_stop' });
  return events.map((e) => `event: ${(e as { type: string }).type}\ndata: ${JSON.stringify(e)}\n\n`).join('');
}

function fakeApi(turns: string[]) {
  const requests: { body: Record<string, unknown>; headers: Headers; url: string }[] = [];
  const fetch = async (url: string | URL | Request, init?: RequestInit) => {
    requests.push({
      url: String(url),
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
      headers: new Headers(init?.headers),
    });
    const turn = turns.shift();
    if (!turn)
      return new Response('{"type":"error","error":{"type":"invalid_request_error","message":"zu viele"}}', { status: 400 });
    return new Response(turn, { status: 200, headers: { 'content-type': 'text/event-stream' } });
  };
  const client = new Anthropic({
    apiKey: 'test-key',
    baseURL: 'http://api.test',
    fetch: fetch as typeof globalThis.fetch,
    maxRetries: 0,
  });
  return { client, requests };
}

async function toolsFor(events: ChatEvent[]) {
  env = await setup();
  const proposals = createProposals(env.store);
  return createTools({
    vault: env.vault,
    timeZone: 'Europe/Vienna',
    today: '2026-11-05',
    conversationId: 'c-1',
    inboxDir: '00_inbox',
    propose: (t, d, a) => proposals.add('c-1', t, d, a),
    emit: (e) => events.push(e),
  });
}

describe('runChat', () => {
  it('ruft Werkzeuge auf, streamt die Antwort und hängt den Verlauf an', async () => {
    const events: ChatEvent[] = [];
    const tools = await toolsFor(events);
    const { client, requests } = fakeApi([
      sse([{ type: 'tool_use', id: 'toolu_1', name: 'list_tasks', input: { due_before: '2026-11-10' } }], 'tool_use'),
      sse([{ type: 'text', text: 'Fr 6.11.: A0001 Quiz Statistik ([[planung/aufgaben.md|Aufgaben]]).' }], 'end_turn'),
    ]);
    const res = await runChat({
      client,
      history: [],
      userText: 'Was steht diese Woche an?',
      context: 'Jetzt: Donnerstag, 2026-11-05',
      tools,
      emit: (e) => events.push(e),
    });

    expect(res.text).toBe('Fr 6.11.: A0001 Quiz Statistik ([[planung/aufgaben.md|Aufgaben]]).');
    expect(res.stopReason).toBe('end_turn');
    expect(res.usage).toEqual({ input: 200, output: 40, cacheRead: 80 });
    expect(events.filter((e) => e.type === 'tool')).toEqual([
      { type: 'tool', id: 'toolu_1', name: 'list_tasks', label: 'Aufgaben lesen', status: 'running' },
      { type: 'tool', id: 'toolu_1', name: 'list_tasks', label: 'Aufgaben lesen', status: 'done', summary: '1 Aufgaben' },
    ]);
    expect(events.filter((e) => e.type === 'text').length).toBeGreaterThan(3);

    // Verlauf: Frage, Kontext, Werkzeugaufruf, Ergebnis, Antwort
    expect(res.messages.map((m) => m.role)).toEqual(['user', 'system', 'assistant', 'user', 'assistant']);
    const toolResult = JSON.stringify(res.messages[3]);
    expect(toolResult).toContain('toolu_1');
    expect(toolResult).toContain('A0001');

    // Anfrage: Modell, Systemtext mit Cache, Aufwand, Ersatzmodell, Werkzeuge mit eager_input_streaming
    const first = requests[0]!;
    expect(first.url).toBe('http://api.test/v1/messages');
    expect(first.body).toMatchObject({
      model: 'claude-sonnet-5-5',
      stream: true,
      system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
      output_config: { effort: 'medium' },
      cache_control: { type: 'ephemeral' },
      fallbacks: 'default',
    });
    expect(first.headers.get('anthropic-beta')).toContain('server-side-fallback-2026-07-01');
    expect((first.body.messages as { role: string }[]).map((m) => m.role)).toEqual(['user', 'system']);
    const tools0 = first.body.tools as { name: string; eager_input_streaming?: boolean }[];
    expect(tools0).toHaveLength(22);
    expect(tools0.every((t) => t.eager_input_streaming)).toBe(true);
    expect(requests[1]!.body.messages).toHaveLength(4);
  });

  it('setzt einen bestehenden Verlauf fort, ohne ihn zu ändern', async () => {
    const events: ChatEvent[] = [];
    const tools = await toolsFor(events);
    const history = [
      { role: 'user' as const, content: 'Hallo' },
      { role: 'system' as const, content: 'Jetzt: Mittwoch' },
      { role: 'assistant' as const, content: [{ type: 'text' as const, text: 'Hallo!' }] },
    ];
    const { client, requests } = fakeApi([sse([{ type: 'text', text: 'Gern.' }], 'end_turn')]);
    const res = await runChat({
      client,
      history,
      userText: 'Danke',
      context: 'Jetzt: Donnerstag',
      tools,
      emit: () => {},
      effort: 'low',
    });
    // Gesprochene Frage: geringer Aufwand
    expect(requests[0]!.body).toMatchObject({ output_config: { effort: 'low' } });
    expect(requests[0]!.body.messages).toEqual([
      ...history,
      { role: 'user', content: 'Danke' },
      { role: 'system', content: 'Jetzt: Donnerstag' },
    ]);
    expect(res.messages.slice(0, 3)).toEqual(history);
    expect(res.messages).toHaveLength(6);
  });

  it('führt abgeschnittene Werkzeug-Eingaben nicht aus', async () => {
    const events: ChatEvent[] = [];
    const tools = await toolsFor(events);
    const { client } = fakeApi([
      sse([{ type: 'tool_use', id: 'toolu_2', name: 'complete_task', input: { id: 'A0001' } }], 'max_tokens'),
    ]);
    await expect(
      runChat({ client, history: [], userText: 'hak A0001 ab', context: 'x', tools, emit: (e) => events.push(e) }),
    ).rejects.toThrow(/zu lang/);
    expect(events.some((e) => e.type === 'proposal')).toBe(false);
    expect(events.filter((e) => e.type === 'tool').at(-1)).toMatchObject({ id: 'toolu_2', status: 'error' });
  });

  it('meldet eine Ablehnung ohne Text mit einem Satz', async () => {
    const tools = await toolsFor([]);
    const { client } = fakeApi([sse([], 'refusal')]);
    const res = await runChat({ client, history: [], userText: '?', context: 'x', tools, emit: () => {} });
    expect(res).toMatchObject({ stopReason: 'refusal', text: 'Dazu kann ich nichts sagen.' });
  });
});

describe('createClient', () => {
  it('nimmt nur CORTEX_CLAUDE_KEY und die feste API-Adresse', () => {
    const saved = { key: process.env.CORTEX_CLAUDE_KEY, base: process.env.ANTHROPIC_BASE_URL };
    try {
      delete process.env.CORTEX_CLAUDE_KEY;
      process.env.ANTHROPIC_BASE_URL = 'http://fremd.example';
      expect(() => createClient()).toThrow(MissingKeyError);
      expect(() => createClient('  ')).toThrow(MissingKeyError);
      const client = createClient('sk-ant-test');
      expect(client.baseURL).toBe('https://api.anthropic.com');
      expect(client.apiKey).toBe('sk-ant-test');
    } finally {
      if (saved.key === undefined) delete process.env.CORTEX_CLAUDE_KEY;
      else process.env.CORTEX_CLAUDE_KEY = saved.key;
      if (saved.base === undefined) delete process.env.ANTHROPIC_BASE_URL;
      else process.env.ANTHROPIC_BASE_URL = saved.base;
    }
  });
});

describe('summarizeResult', () => {
  it('fasst Werkzeug-Ergebnisse für die Chips zusammen', () => {
    expect(summarizeResult('{"total":3,"tasks":[]}')).toEqual({ ok: true, summary: '3 Aufgaben' });
    expect(summarizeResult('{"events":[1,2]}')).toEqual({ ok: true, summary: '2 Termine' });
    expect(summarizeResult('{"error":"weg"}')).toEqual({ ok: false, summary: 'weg' });
    expect(summarizeResult('kein json')).toEqual({ ok: true });
  });
});
