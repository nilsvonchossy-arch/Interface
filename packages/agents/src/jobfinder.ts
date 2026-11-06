// Jobfinder-Daten: jobs.db aus dem Branch „state“ (SQLite, nur lesen, im Speicher). Tabellen seen_jobs und runs.

import Database from 'better-sqlite3';
import type { JobHit, JobRun } from './types';

const list = (v: unknown): string[] => {
  if (typeof v !== 'string' || !v) return [];
  try {
    const d = JSON.parse(v) as unknown;
    return Array.isArray(d) ? d.map(String) : [];
  } catch {
    return [];
  }
};
const text = (v: unknown) => (typeof v === 'string' ? v : '');

export function readJobsDb(buffer: Buffer): { jobs: JobHit[]; runs: JobRun[] } {
  const db = new Database(buffer, { readonly: true });
  try {
    const cols = new Set(
      db
        .prepare<[], { name: string }>('PRAGMA table_info(seen_jobs)')
        .all()
        .map((c) => c.name),
    );
    if (!cols.size) return { jobs: [], runs: [] };
    const extra = ['begruendung', 'passende_skills', 'fehlende_skills', 'date_posted', 'arbeitsmodell'].filter((c) =>
      cols.has(c),
    );
    const select = ['url_key', 'title', 'company', 'location', 'url', 'site', 'score', 'notified', 'first_seen', ...extra].join(
      ', ',
    );
    const rows = db
      .prepare<[], Record<string, unknown>>(
        `SELECT ${select} FROM seen_jobs WHERE status = 'scored' ORDER BY first_seen DESC, score DESC`,
      )
      .all();
    const seen = new Set<string>();
    const jobs: JobHit[] = [];
    for (const r of rows) {
      const key = text(r.url_key) || text(r.url);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      jobs.push({
        key,
        title: text(r.title),
        company: text(r.company),
        location: text(r.location),
        url: text(r.url),
        site: text(r.site),
        score: typeof r.score === 'number' ? r.score : null,
        reason: text(r.begruendung),
        skillsMatch: list(r.passende_skills),
        skillsMissing: list(r.fehlende_skills),
        firstSeen: text(r.first_seen),
        datePosted: text(r.date_posted),
        workModel: text(r.arbeitsmodell) || 'unbekannt',
        notified: Boolean(r.notified),
      });
    }
    const hasRuns = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='runs'").get();
    const runs = hasRuns
      ? db
          .prepare<[], Record<string, unknown>>('SELECT * FROM runs ORDER BY run_date DESC LIMIT 30')
          .all()
          .map((r) => ({
            date: text(r.run_date),
            finishedAt: text(r.finished_at),
            scraped: typeof r.n_scraped === 'number' ? r.n_scraped : null,
            new: typeof r.n_new === 'number' ? r.n_new : null,
            scored: typeof r.n_scored === 'number' ? r.n_scored : null,
            hits: typeof r.n_hits === 'number' ? r.n_hits : null,
          }))
      : [];
    return { jobs, runs };
  } finally {
    db.close();
  }
}
