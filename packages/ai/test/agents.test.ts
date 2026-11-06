// Agenten-Werkzeuge: Job-Board lesen, Status lesen, Start nur als Vorschlag (erst der Klick startet).

import { MOCK_JOBS, buildBoard, type AgentStatus } from '@cortex/agents';
import { afterEach, describe, expect, it } from 'vitest';
import { createChatService, createProposals, createTools, type AgentAccess, type ChatEvent } from '../src';
import { setup, type TestEnv } from './helpers';

let env: TestEnv | null = null;
afterEach(async () => {
  await env?.cleanup();
  env = null;
});

const STATUS: AgentStatus[] = [
  {
    id: 'jobfinder',
    name: 'Jobfinder',
    description: 'Erfunden',
    repo: 'beispiel/jobfinder',
    schedule: null,
    page: '/agenten',
    lastRun: null,
    report: null,
    summary: '2 neue Treffer',
    items: [],
    problem: null,
  },
];

const access: AgentAccess = {
  board: (min = 7) => Promise.resolve(buildBoard(MOCK_JOBS, [], new Set(), min)),
  statuses: () => Promise.resolve(STATUS),
};

async function tools() {
  env = await setup();
  const started: string[] = [];
  const proposals = createProposals(env.store, () => Date.now(), {
    runAgent: (id) => {
      started.push(id);
      return Promise.resolve(`${id} gestartet`);
    },
  });
  const list = createTools({
    vault: env.vault,
    timeZone: 'Europe/Vienna',
    today: '2026-11-06',
    conversationId: 'c-1',
    inboxDir: '00_inbox',
    agents: access,
    propose: (t, d, a) => proposals.add('c-1', t, d, a),
    emit: () => {},
  });
  const byName = new Map(list.map((t) => [t.name, t]));
  const run = async (name: string, input: unknown) => {
    const tool = byName.get(name)!;
    return JSON.parse((await tool.run(tool.parse(input))) as string) as Record<string, unknown>;
  };
  return { byName, run, proposals, started };
}

describe('Agenten-Werkzeuge', () => {
  it('lesen das Job-Board mit Filter', async () => {
    const { run } = await tools();
    const all = await run('list_jobs', {});
    const jobs = all.jobs as { title: string; score: number; column: string }[];
    expect(jobs.length).toBeGreaterThan(0);
    expect(jobs.every((j) => j.score >= 7 && j.column === 'Neu')).toBe(true);
    const first = jobs[0]!;
    const filtered = await run('list_jobs', { query: first.title.slice(0, 6) });
    expect((filtered.jobs as { title: string }[]).some((j) => j.title === first.title)).toBe(true);
    expect(await run('agent_status', {})).toMatchObject({ agents: [{ id: 'jobfinder', summary: '2 neue Treffer' }] });
  });

  it('starten nur nach Bestätigung', async () => {
    const { run, proposals, started } = await tools();
    const res = await run('run_agent', { id: 'jobfinder' });
    expect(started).toEqual([]);
    const p = await proposals.confirm(String(res.proposal), env!.vault);
    expect(p).toMatchObject({ status: 'done', result: 'jobfinder gestartet' });
    expect(started).toEqual(['jobfinder']);
  });

  it('fehlen ohne Agenten-Zugang; gespielte KI fragt das Board ab', async () => {
    env = await setup();
    const plain = createTools({
      vault: env.vault,
      timeZone: 'Europe/Vienna',
      today: '2026-11-06',
      conversationId: 'c-1',
      inboxDir: '00_inbox',
      propose: () => {
        throw new Error('nicht erwartet');
      },
      emit: () => {},
    });
    expect(plain.some((t) => t.name === 'list_jobs')).toBe(false);

    const service = createChatService({
      vault: env.vault,
      store: env.store,
      timeZone: 'Europe/Vienna',
      mode: 'mock',
      agents: access,
      now: () => new Date('2026-11-06T09:00:00Z'),
    });
    const events: ChatEvent[] = [];
    await service.send({ text: 'Welche Jobs hat der Jobfinder?', ui: { route: '/agenten' } }, (e) => events.push(e));
    const text = events.flatMap((e) => (e.type === 'text' ? [e.delta] : [])).join('');
    expect(text).toContain('Neue Treffer vom Jobfinder');
    expect(events.some((e) => e.type === 'tool' && e.name === 'list_jobs' && e.status === 'done')).toBe(true);
  });
});
