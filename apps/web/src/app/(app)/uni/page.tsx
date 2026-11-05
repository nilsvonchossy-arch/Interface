import type { CourseView } from '@cortex/vault';
import type { Question } from '@cortex/vault';
import type { Metadata } from 'next';
import { VaultProblem } from '@/components/vault-problem';
import { listQuestions } from '@/lib/questions';
import { getVault, vaultConfig } from '@/lib/vault';
import { UniView } from './uni-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Uni' };

export default async function UniPage() {
  const cfg = vaultConfig();
  let courses: CourseView[];
  let questions: Question[];
  try {
    questions = (await listQuestions('/uni')).questions;
    courses = (await getVault()).courses();
  } catch (error) {
    return <VaultProblem title="Uni" error={error} vaultPath={cfg.vaultPath} />;
  }
  return <UniView initialQuestions={questions} initialCourses={courses} isDemo={cfg.isDemo} />;
}
