import 'server-only';

// GitHub (Phase 3): Repo-Status, letzte Commits und offene Issues, nur lesend und nur auf dem Server.
// Token: CORTEX_GITHUB_TOKEN aus .env, sonst die vorhandene Anmeldung der GitHub CLI (`gh auth token`).
// CORTEX_GITHUB=mock liefert erfundene Daten (Tests, Demo). Antworten werden 10 Minuten zwischengespeichert.

import { execFile } from 'node:child_process';
import { z } from 'zod';

export interface RepoCommit {
  sha: string;
  message: string;
  author: string | null;
  date: string;
  url: string;
}

export interface RepoIssue {
  number: number;
  title: string;
  url: string;
  updatedAt: string;
  labels: string[];
}

export interface RepoStatus {
  fullName: string;
  url: string;
  private: boolean;
  description: string | null;
  pushedAt: string | null;
  defaultBranch: string;
  openIssues: number;
  openPulls: number;
  commits: RepoCommit[];
  issues: RepoIssue[];
}

export interface RepoSummary {
  fullName: string;
  url: string;
  private: boolean;
  description: string | null;
  pushedAt: string | null;
  /** Offene Issues inklusive Pull Requests (so zählt GitHub in der Übersicht). */
  openIssuesAndPulls: number;
}

export class GitHubError extends Error {}

const TTL = 10 * 60 * 1000;
const cache = new Map<string, { at: number; value: Promise<unknown> }>();

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value as Promise<T>;
  const value = load();
  cache.set(key, { at: Date.now(), value });
  value.catch(() => cache.delete(key));
  return value;
}

let tokenPromise: Promise<string> | null = null;
function token(): Promise<string> {
  const fromEnv = process.env.CORTEX_GITHUB_TOKEN?.trim();
  if (fromEnv) return Promise.resolve(fromEnv);
  tokenPromise ??= new Promise<string>((resolve, reject) => {
    // Fester Befehlsname (keine Variable), sonst nimmt der Next-Build das ganze Projekt in die Server-Ausgabe.
    execFile('gh', ['auth', 'token'], { windowsHide: true, timeout: 10_000 }, (err, stdout) => {
      const t = stdout.trim();
      if (err || !t)
        reject(new GitHubError('Nicht mit GitHub verbunden: `gh auth login` ausführen oder CORTEX_GITHUB_TOKEN setzen'));
      else resolve(t);
    });
  }).catch((err: unknown) => {
    tokenPromise = null;
    throw err;
  });
  return tokenPromise;
}

async function api<T>(path: string, schema: z.ZodType<T>): Promise<T> {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      Authorization: `Bearer ${await token()}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'cortex-local',
    },
    cache: 'no-store',
  });
  if (res.status === 401) throw new GitHubError('GitHub lehnt das Token ab (abgelaufen?)');
  if (res.status === 404) throw new GitHubError(`Nicht gefunden oder kein Zugriff: ${path}`);
  if (!res.ok) throw new GitHubError(`GitHub antwortet mit ${res.status}`);
  return schema.parse(await res.json());
}

const repoSchema = z.object({
  full_name: z.string(),
  html_url: z.string(),
  private: z.boolean(),
  description: z.string().nullable(),
  pushed_at: z.string().nullable(),
  default_branch: z.string(),
  open_issues_count: z.number(),
});
const commitSchema = z.object({
  sha: z.string(),
  html_url: z.string(),
  commit: z.object({
    message: z.string(),
    author: z.object({ name: z.string().nullable().optional(), date: z.string().nullable().optional() }).nullable(),
  }),
});
const issueSchema = z.object({
  number: z.number(),
  title: z.string(),
  html_url: z.string(),
  updated_at: z.string(),
  labels: z.array(z.union([z.string(), z.object({ name: z.string().nullable().optional() })])),
  pull_request: z.unknown().optional(),
});

const FULL_NAME = /^[\w.-]+\/[\w.-]+$/;

/** Token für andere Server-Module (z. B. Lagebild), null ohne Anmeldung. */
export function githubToken(): Promise<string | null> {
  return isMock() ? Promise.resolve(null) : token().catch(() => null);
}

/**
 * Workflow in einem eigenen Repo starten (workflow_dispatch). Nur auf ausdrücklichen Klick des Nutzers.
 * Braucht ein Token mit Recht „Actions: Schreiben“ (die gh-Anmeldung hat es meist).
 */
export async function dispatchWorkflow(
  repo: string,
  workflow: string,
  inputs: Record<string, string> = {},
  ref = 'main',
): Promise<void> {
  if (!FULL_NAME.test(repo) || !/^[\w.-]+\.ya?ml$/.test(workflow)) throw new GitHubError('Ungültiger Workflow');
  if (isMock()) return;
  const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${workflow}/dispatches`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${await token()}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ ref, inputs }),
  });
  if (res.status === 403 || res.status === 404) {
    throw new GitHubError('Kein Recht, den Workflow zu starten (Token braucht „Actions: Schreiben“)');
  }
  if (!res.ok) throw new GitHubError(`GitHub antwortet mit ${res.status}`);
}

export interface WorkflowRun {
  status: string;
  conclusion: string | null;
  createdAt: string;
  url: string;
  event: string;
}

/** Letzte Läufe eines Workflows (nur lesend) */
export async function workflowRuns(repo: string, workflow: string): Promise<WorkflowRun[]> {
  if (isMock())
    return [
      {
        status: 'completed',
        conclusion: 'success',
        createdAt: '2026-11-05T06:42:00Z',
        url: 'https://github.com',
        event: 'schedule',
      },
    ];
  // Zwischengespeichert wie die übrigen Abfragen (10 Minuten), damit Heute nicht wartet
  return cached(`runs:${repo}:${workflow}`, async () => {
    const data = await api(
      `/repos/${repo}/actions/workflows/${workflow}/runs?per_page=5`,
      z.object({
        workflow_runs: z.array(
          z.object({
            status: z.string(),
            conclusion: z.string().nullable(),
            created_at: z.string(),
            html_url: z.string(),
            event: z.string(),
          }),
        ),
      }),
    );
    return data.workflow_runs.map((r) => ({
      status: r.status,
      conclusion: r.conclusion,
      createdAt: r.created_at,
      url: r.html_url,
      event: r.event,
    }));
  });
}

export function isMock(): boolean {
  return process.env.CORTEX_GITHUB === 'mock';
}

export async function repoStatus(fullName: string): Promise<RepoStatus> {
  if (!FULL_NAME.test(fullName)) throw new GitHubError(`Ungültiger Repo-Name: ${fullName}`);
  if (isMock()) return mockStatus(fullName);
  return cached(`status:${fullName}`, async () => {
    const [repo, commits, issues] = await Promise.all([
      api(`/repos/${fullName}`, repoSchema),
      api(`/repos/${fullName}/commits?per_page=5`, z.array(commitSchema)).catch(() => []),
      api(`/repos/${fullName}/issues?state=open&per_page=30`, z.array(issueSchema)),
    ]);
    const realIssues = issues.filter((i) => i.pull_request === undefined);
    return {
      fullName: repo.full_name,
      url: repo.html_url,
      private: repo.private,
      description: repo.description,
      pushedAt: repo.pushed_at,
      defaultBranch: repo.default_branch,
      openIssues: realIssues.length,
      openPulls: issues.length - realIssues.length,
      commits: commits.map((c) => ({
        sha: c.sha.slice(0, 7),
        message: c.commit.message.split('\n')[0] ?? '',
        author: c.commit.author?.name ?? null,
        date: c.commit.author?.date ?? '',
        url: c.html_url,
      })),
      issues: realIssues.slice(0, 5).map((i) => ({
        number: i.number,
        title: i.title,
        url: i.html_url,
        updatedAt: i.updated_at,
        labels: i.labels.map((l) => (typeof l === 'string' ? l : (l.name ?? ''))).filter(Boolean),
      })),
    };
  });
}

/** Eigene Repos, zuletzt gepusht zuerst. */
export async function listRepos(): Promise<RepoSummary[]> {
  if (isMock()) return MOCK_REPOS;
  return cached('repos', async () => {
    const repos = await api('/user/repos?per_page=100&affiliation=owner&sort=pushed', z.array(repoSchema));
    return repos.map((r) => ({
      fullName: r.full_name,
      url: r.html_url,
      private: r.private,
      description: r.description,
      pushedAt: r.pushed_at,
      openIssuesAndPulls: r.open_issues_count,
    }));
  });
}

// --- Erfundene Daten für Tests und Demo (CORTEX_GITHUB=mock) ----------------------------------

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

function mockStatus(fullName: string): RepoStatus {
  return {
    fullName,
    url: `https://github.com/${fullName}`,
    private: true,
    description: 'Beispiel-Repo (erfundene Daten)',
    pushedAt: hoursAgo(2),
    defaultBranch: 'main',
    openIssues: 2,
    openPulls: 1,
    commits: [
      { sha: 'a1b2c3d', message: 'Kalender-Screen mit Wochenansicht', author: 'Beispiel', date: hoursAgo(2), url: '#' },
      { sha: 'b2c3d4e', message: 'Projektkarten zeigen Commits', author: 'Beispiel', date: hoursAgo(5), url: '#' },
      { sha: 'c3d4e5f', message: 'Fristen aus der Aufgabenliste', author: 'Beispiel', date: hoursAgo(26), url: '#' },
    ],
    issues: [
      { number: 12, title: 'Monatsansicht auf dem Handy prüfen', url: '#', updatedAt: hoursAgo(3), labels: ['ui'] },
      { number: 9, title: 'Zeitzone bei Reisen', url: '#', updatedAt: hoursAgo(50), labels: [] },
    ],
  };
}

const MOCK_REPOS: RepoSummary[] = [
  {
    fullName: 'beispiel/wetter-bot',
    url: '#',
    private: false,
    description: 'Erfundenes Repo',
    pushedAt: hoursAgo(20),
    openIssuesAndPulls: 1,
  },
  {
    fullName: 'beispiel/notizen-export',
    url: '#',
    private: true,
    description: null,
    pushedAt: hoursAgo(200),
    openIssuesAndPulls: 0,
  },
];
