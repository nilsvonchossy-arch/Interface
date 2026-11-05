import type { TaskRow } from '@cortex/vault';
import type { Question } from '@cortex/vault';
import type { Metadata } from 'next';
import { VaultProblem } from '@/components/vault-problem';
import { listQuestions } from '@/lib/questions';
import { getVault, vaultConfig } from '@/lib/vault';
import { TodosView } from './todos-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Todos' };

export default async function TodosPage() {
  const cfg = vaultConfig();
  let tasks: TaskRow[];
  let questions: Question[];
  try {
    questions = (await listQuestions('/todos')).questions;
    tasks = (await getVault()).tasks({ status: 'all', limit: 5000 });
  } catch (error) {
    return <VaultProblem title="Todos" error={error} vaultPath={cfg.vaultPath} />;
  }
  return <TodosView initialQuestions={questions} initialTasks={tasks} isDemo={cfg.isDemo} />;
}
