// Bestätigungslogik: nur ein Klick führt aus, genau einmal, nicht nach Ablauf, Fehler landen im Ergebnis.

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { PROPOSAL_TTL, ProposalError, createProposals } from '../src';
import { REGISTER, setup, type TestEnv } from './helpers';

let env: TestEnv | null = null;
afterEach(async () => {
  await env?.cleanup();
  env = null;
});

async function prepare(clock = { t: Date.parse('2026-11-05T10:00:00Z') }) {
  env = await setup();
  const proposals = createProposals(env.store, () => clock.t);
  const task = env.vault.tasks().find((t) => t.id === 'A0001')!;
  const complete = proposals.add('c-1', 'Abhaken: A0001', 'planung/aufgaben.md', {
    kind: 'complete_task',
    path: task.path,
    line: task.line,
    expected: task.raw,
    label: 'A0001 Quiz Statistik bearbeiten',
  });
  return { env, proposals, complete, clock };
}

describe('Vorschläge', () => {
  it('führen Abhaken erst nach Bestätigung aus, mit Commit', async () => {
    const { env, proposals, complete } = await prepare();
    expect(readFileSync(join(env.vaultPath, 'planung/aufgaben.md'), 'utf8')).toBe(REGISTER);
    const done = await proposals.confirm(complete.id, env.vault);
    expect(done).toMatchObject({ status: 'done', result: expect.stringMatching(/^erledigt \(Commit [0-9a-f]{7}\)$/) });
    expect(readFileSync(join(env.vaultPath, 'planung/aufgaben.md'), 'utf8')).toContain(
      '| A0001 | Quiz Statistik bearbeiten | Studium | erledigt | 06.11.2026 |',
    );
    const log = execFileSync('git', [`--git-dir=${join(env.root, 'history.git')}`, 'log', '--format=%s'], { encoding: 'utf8' });
    expect(log.split('\n')[0]).toBe('cortex: Aufgabe erledigt: A0001 Quiz Statistik bearbeiten');
    // Zweiter Klick schreibt nicht noch einmal
    await expect(proposals.confirm(complete.id, env.vault)).rejects.toMatchObject({ status: 409 });
    expect(env.store.getProposal(complete.id)?.status).toBe('done');
  });

  it('legen neue Aufgaben mit der nächsten ID an', async () => {
    const { env, proposals } = await prepare();
    const p = proposals.add('c-1', 'Neue Aufgabe', 'planung/aufgaben.md', {
      kind: 'create_task',
      path: 'planung/aufgaben.md',
      text: 'Milch kaufen',
      dueText: '07.11.2026',
    });
    expect((await proposals.confirm(p.id, env.vault)).result).toMatch(/^A0003 angelegt/);
    expect(env.vault.tasks().find((t) => t.id === 'A0003')).toMatchObject({ text: 'Milch kaufen', due: '2026-11-07' });
  });

  it('abgelehnt ändert nichts und ist endgültig', async () => {
    const { env, proposals, complete } = await prepare();
    expect(proposals.reject(complete.id).status).toBe('rejected');
    await expect(proposals.confirm(complete.id, env.vault)).rejects.toBeInstanceOf(ProposalError);
    expect(readFileSync(join(env.vaultPath, 'planung/aufgaben.md'), 'utf8')).toBe(REGISTER);
  });

  it('laufen nach einer Stunde ab', async () => {
    const { env, proposals, complete, clock } = await prepare();
    clock.t += PROPOSAL_TTL + 1;
    await expect(proposals.confirm(complete.id, env.vault)).rejects.toMatchObject({ status: 410 });
    expect(readFileSync(join(env.vaultPath, 'planung/aufgaben.md'), 'utf8')).toBe(REGISTER);
  });

  it('melden Konflikte, wenn die Zeile inzwischen anders aussieht', async () => {
    const { env, proposals, complete } = await prepare();
    writeFileSync(join(env.vaultPath, 'planung/aufgaben.md'), REGISTER.replace('Quiz Statistik', 'Quiz am iPad'));
    const res = await proposals.confirm(complete.id, env.vault);
    expect(res.status).toBe('failed');
    expect(readFileSync(join(env.vaultPath, 'planung/aufgaben.md'), 'utf8')).toContain('Quiz am iPad');
  });

  it('unbekannte IDs geben 404', async () => {
    const { env, proposals } = await prepare();
    await expect(proposals.confirm('v-gibtsnicht', env.vault)).rejects.toMatchObject({ status: 404 });
  });
});
