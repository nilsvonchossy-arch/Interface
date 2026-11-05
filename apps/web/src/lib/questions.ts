import 'server-only';

// Nachfragen auf dem Server: Fragen kommen aus dem Vault, „Später“ und „Nicht mehr fragen“ aus
// .cortex/state-<vault>.db (nie im Vault).

import { openQuestionState, todayIn, type Question, type QuestionState } from '@cortex/vault';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { TIME_ZONE, getVault, vaultConfig } from './vault';

const holder = globalThis as unknown as { __cortexQuestionState?: { path: string; state: QuestionState } };

export function questionState(): QuestionState {
  const file = vaultConfig().dbPath.replace(/index-([^/\\]+)\.db$/, 'state-$1.db');
  const current = holder.__cortexQuestionState;
  if (current?.path === file) return current.state;
  current?.state.close();
  mkdirSync(path.dirname(file), { recursive: true });
  const state = openQuestionState(file);
  holder.__cortexQuestionState = { path: file, state };
  return state;
}

export const SCREENS = ['/uni', '/todos', '/projekte', '/ziele'] as const;

export function tomorrow(today: string): string {
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Offene Nachfragen, ohne zurückgestellte und abgelehnte. */
export async function listQuestions(screen?: string): Promise<{ today: string; questions: Question[] }> {
  const vault = await getVault();
  const today = todayIn(TIME_ZONE);
  const hidden = questionState().hidden(today);
  const questions = vault.questions(today).filter((q) => !hidden.has(q.id) && (!screen || q.screen === screen));
  return { today, questions };
}
