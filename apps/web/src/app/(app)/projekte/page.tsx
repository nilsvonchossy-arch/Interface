import type { ProjectView } from '@cortex/vault';
import type { Metadata } from 'next';
import { VaultProblem } from '@/components/vault-problem';
import { getVault, vaultConfig } from '@/lib/vault';
import { ProjectsView } from './projects-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Projekte' };

export default async function ProjektePage() {
  const cfg = vaultConfig();
  let projects: ProjectView[];
  try {
    projects = (await getVault()).projects();
  } catch (error) {
    return <VaultProblem title="Projekte" error={error} vaultPath={cfg.vaultPath} />;
  }
  return <ProjectsView initialProjects={projects} isDemo={cfg.isDemo} />;
}
