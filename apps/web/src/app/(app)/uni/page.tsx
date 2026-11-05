import type { CourseView } from '@cortex/vault';
import type { Metadata } from 'next';
import { VaultProblem } from '@/components/vault-problem';
import { getVault, vaultConfig } from '@/lib/vault';
import { UniView } from './uni-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Uni' };

export default async function UniPage() {
  const cfg = vaultConfig();
  let courses: CourseView[];
  try {
    courses = (await getVault()).courses();
  } catch (error) {
    return <VaultProblem title="Uni" error={error} vaultPath={cfg.vaultPath} />;
  }
  return <UniView initialCourses={courses} isDemo={cfg.isDemo} />;
}
