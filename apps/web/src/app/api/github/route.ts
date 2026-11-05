import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/api';
import { GitHubError, listRepos, repoStatus, type RepoStatus } from '@/lib/github';
import { getVault } from '@/lib/vault';

export const dynamic = 'force-dynamic';

/**
 * GET /api/github → Status der Repos, die in Projektnotizen stehen (`repo: owner/name`), und die übrigen eigenen Repos.
 * Ohne Verbindung: { connected: false, error }. Das Token verlässt nie den Server.
 */
export async function GET() {
  try {
    const vault = await getVault();
    const linked = [
      ...new Set(
        vault
          .projects()
          .map((p) => p.repo)
          .filter((r): r is string => !!r),
      ),
    ];
    const results = await Promise.allSettled(linked.map((r) => repoStatus(r)));
    const repos: RepoStatus[] = [];
    const errors: string[] = [];
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') repos.push(r.value);
      else errors.push(`${linked[i]}: ${r.reason instanceof Error ? r.reason.message : String(r.reason)}`);
    });
    let others: Awaited<ReturnType<typeof listRepos>> = [];
    try {
      const all = await listRepos();
      const taken = new Set(linked.map((r) => r.toLowerCase()));
      others = all.filter((r) => !taken.has(r.fullName.toLowerCase()));
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
    const connected = repos.length > 0 || others.length > 0 || errors.every((e) => !/Nicht mit GitHub verbunden|Token/.test(e));
    return NextResponse.json({ connected, repos, others, errors });
  } catch (err) {
    if (err instanceof GitHubError) return NextResponse.json({ connected: false, repos: [], others: [], errors: [err.message] });
    return errorResponse(err);
  }
}
