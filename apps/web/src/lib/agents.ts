import 'server-only';

// Agenten (Phase 6): Lagebild und Jobfinder. Jobfinder-Daten aus jobs.db im Branch „state“ (privates Repo, über die
// gh-Anmeldung), 10 Minuten zwischengespeichert. Berichte schreibt Cortex nach outputs/agenten/<agent>/ (eine
// Notiz pro Lauf, mit Commit). CORTEX_AGENTS=mock: erfundene Jobs.

import {
  AGENTS,
  MOCK_JOBS,
  MOCK_RUNS,
  agentById,
  buildBoard,
  jobfinderReport,
  lagebildReport,
  readJobsDb,
  type AgentStatus,
  type BoardCard,
  type JobHit,
  type JobRun,
} from '@cortex/agents';
import type { JobStatus } from '@cortex/vault';
import { dispatchWorkflow, githubToken, isMock as githubMock, workflowRuns, type WorkflowRun } from './github';
import { getLagebild } from './lagebild';
import { questionState } from './questions';
import { getVault } from './vault';

const TTL = 10 * 60_000;
const holder = globalThis as unknown as {
  __cortexJobs?: { at: number; value: Promise<{ jobs: JobHit[]; runs: JobRun[] }> };
  __cortexReports?: Set<string>;
};

export const agentsMock = () => process.env.CORTEX_AGENTS === 'mock';

/** jobs.db laden (oder Testdaten) */
export function jobsData(): Promise<{ jobs: JobHit[]; runs: JobRun[] }> {
  if (agentsMock()) return Promise.resolve({ jobs: MOCK_JOBS, runs: MOCK_RUNS });
  const hit = holder.__cortexJobs;
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const agent = agentById('jobfinder')!;
  const value = (async () => {
    const token = await githubToken();
    if (!token) throw new Error('Nicht mit GitHub verbunden (gh auth login)');
    const res = await fetch(`https://api.github.com/repos/${agent.repo}/contents/jobs.db?ref=state`, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github.raw', 'x-github-api-version': '2022-11-28' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`jobs.db nicht abrufbar (${res.status})`);
    return readJobsDb(Buffer.from(await res.arrayBuffer()));
  })();
  holder.__cortexJobs = { at: Date.now(), value };
  value.catch(() => {
    if (holder.__cortexJobs?.value === value) holder.__cortexJobs = undefined;
  });
  return value;
}

/** Ausgeblendete Treffer (in .cortex/, nicht im Vault) */
const HIDE = 'job:';
export function hideJob(key: string): void {
  questionState().dismiss(`${HIDE}${key}`);
}

export async function jobBoard(minScore = 7): Promise<BoardCard[]> {
  const vault = await getVault();
  const hidden = new Set(
    [...questionState().hidden('9999-12-31')].filter((id) => id.startsWith(HIDE)).map((id) => id.slice(HIDE.length)),
  );
  const { jobs } = await jobsData().catch(() => ({ jobs: [] as JobHit[] }));
  const notes = vault
    .jobs()
    .map((j) => ({
      path: j.path,
      title: j.title,
      company: j.company,
      role: j.role,
      status: j.status,
      url: j.url,
      score: j.score,
    }));
  return buildBoard(jobs, notes, hidden, minScore);
}

/** Berichte in den Vault schreiben, wenn es sie noch nicht gibt (ein Mal je Lauf). */
export async function syncReports(): Promise<string[]> {
  const done = (holder.__cortexReports ??= new Set());
  const vault = await getVault();
  const written: string[] = [];
  const write = async (path: string, content: string, title: string) => {
    if (done.has(path) || vault.get(path)) {
      done.add(path);
      return;
    }
    done.add(path);
    try {
      await vault.writeNote({ path, content, expected: null, action: `Agentenbericht: ${title}` });
      written.push(path);
    } catch {
      done.delete(path); // später noch einmal versuchen
    }
  };
  const jf = agentById('jobfinder')!;
  const lb = agentById('lagebild')!;
  const [data, day] = await Promise.all([
    jobsData().catch(() => null),
    getLagebild()
      .day()
      .catch(() => null),
  ]);
  const run = data?.runs[0];
  if (run) {
    const r = jobfinderReport(jf, run, data.jobs);
    await write(r.path, r.content, r.title);
  }
  // Nur echte Folgen (täglicher Lauf oder von Hand), nicht die Demo
  if (day && day.origin !== 'demo') {
    const r = lagebildReport(lb, day.briefing);
    await write(r.path, r.content, r.title);
  }
  return written;
}

const lastRun = async (repo: string, entry: string): Promise<WorkflowRun | null> =>
  agentsMock() || githubMock() ? null : ((await workflowRuns(repo, entry).catch(() => []))[0] ?? null);

export async function agentStatuses(): Promise<AgentStatus[]> {
  const vault = await getVault();
  const latestReport = (target: string) =>
    vault
      .list()
      .filter((n) => n.path.startsWith(target) && n.type === 'agent-report')
      .sort((a, b) => b.path.localeCompare(a.path))[0]?.path ?? null;

  return Promise.all(
    AGENTS.map(async (a): Promise<AgentStatus> => {
      const base = {
        id: a.id,
        name: a.name,
        description: a.description,
        repo: a.repo,
        schedule: a.schedule ?? null,
        page: a.page ?? null,
        lastRun: await lastRun(a.repo, a.entry),
        report: latestReport(a.vault_target),
      };
      if (a.output === 'jobfinder') {
        const data = await jobsData().catch((err: unknown) => err);
        if (data instanceof Error || !data || !('runs' in (data as object))) {
          return { ...base, summary: 'Keine Daten', items: [], problem: data instanceof Error ? data.message : 'jobs.db fehlt' };
        }
        const { jobs, runs } = data as { jobs: JobHit[]; runs: JobRun[] };
        const run = runs[0];
        const fresh = jobs.filter((j) => run && j.firstSeen.slice(0, 10) === run.date && (j.score ?? 0) >= 7);
        return {
          ...base,
          summary: run
            ? `${run.hits ?? fresh.length} neue Treffer von ${run.scored ?? '?'} bewerteten Stellen`
            : 'Noch kein Lauf',
          items: fresh
            .slice(0, 3)
            .map((j) => ({ title: j.title, meta: j.company, ...(j.score !== null ? { score: j.score } : {}) })),
          problem: null,
        };
      }
      const day = await getLagebild()
        .day()
        .catch(() => null);
      if (!day) return { ...base, summary: 'Keine Folge', items: [], problem: 'Lagebild nicht erreichbar' };
      return {
        ...base,
        summary: `Folge ${day.briefing.episode ?? '–'}: ${day.briefing.stories.length} Meldungen`,
        items: day.briefing.stories.slice(0, 3).map((s) => ({ title: s.short, meta: s.source.name })),
        problem:
          day.origin === 'live' || day.origin === 'test'
            ? null
            : 'Noch keine täglichen Folgen (Claude-Schlüssel im Lagebild-Repo fehlt)',
      };
    }),
  );
}

/** Agent per workflow_dispatch starten (Klick im Agenten-Screen oder bestätigter Vorschlag im Chat). */
export async function runAgent(id: string): Promise<string> {
  const agent = agentById(id);
  if (!agent) throw new Error('Unbekannter Agent');
  if (!agentsMock()) await dispatchWorkflow(agent.repo, agent.entry, agent.inputs);
  return `${agent.name} gestartet, Ergebnis nach dem Lauf`;
}

export type { JobStatus };

// Vorwärmen beim ersten Laden des Moduls: Heute und der Agenten-Screen sollen nicht auf GitHub warten.
if (!agentsMock()) void jobsData().catch(() => undefined);
