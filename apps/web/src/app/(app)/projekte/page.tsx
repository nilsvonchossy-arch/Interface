import type { ProjectView } from '@cortex/vault';
import type { Question } from '@cortex/vault';
import type { Metadata } from 'next';
import { VaultProblem } from '@/components/vault-problem';
import { listQuestions } from '@/lib/questions';
import { getVault, vaultConfig } from '@/lib/vault';
import { ProjectsView } from './projects-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Projekte' };

export default async function ProjektePage() {
  const cfg = vaultConfig();
  let projects: ProjectView[];
  let questions: Question[];
  try {
    questions = (await listQuestions('/projekte')).questions;
    projects = (await getVault()).projects();
  } catch (error) {
    return <VaultProblem title="Projekte" error={error} vaultPath={cfg.vaultPath} />;
  }
  return <ProjectsView initialQuestions={questions} initialProjects={projects} isDemo={cfg.isDemo} />;
}
