import type { GoalNoteView, GoalsFile } from '@cortex/vault';
import type { Question } from '@cortex/vault';
import type { Metadata } from 'next';
import { VaultProblem } from '@/components/vault-problem';
import { listQuestions } from '@/lib/questions';
import { getVault, vaultConfig } from '@/lib/vault';
import { GoalsView } from './goals-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Ziele' };

export default async function ZielePage() {
  const cfg = vaultConfig();
  let goals: { file: GoalsFile | null; notes: GoalNoteView[] };
  let questions: Question[];
  try {
    questions = (await listQuestions('/ziele')).questions;
    goals = (await getVault()).goals();
  } catch (error) {
    return <VaultProblem title="Ziele" error={error} vaultPath={cfg.vaultPath} />;
  }
  const goalsPath = process.env.CORTEX_GOALS_PATH?.trim() || 'me/ziele.md';
  return <GoalsView initialQuestions={questions} initial={goals} goalsPath={goalsPath} isDemo={cfg.isDemo} />;
}
