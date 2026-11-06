// Agenten: jobs.db lesen, Job-Board zusammenführen, Berichte für den Vault.

import { BEISPIEL } from '@cortex/lagebild/beispiel';
import { briefingSchema } from '@cortex/lagebild/schema';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { AGENTS, MOCK_JOBS, MOCK_RUNS, agentById, buildBoard, jobfinderReport, lagebildReport, readJobsDb } from '../src';

/** Kleine jobs.db im Format des Jobfinders (erfundene Daten) */
function fakeDb(): Buffer {
  const db = new Database(':memory:');
  db.exec(`CREATE TABLE seen_jobs (id INTEGER PRIMARY KEY, url_key TEXT, tc_key TEXT, title TEXT, company TEXT, location TEXT,
    url TEXT, site TEXT, status TEXT, score INTEGER, notified INTEGER, first_seen TEXT, begruendung TEXT, passende_skills TEXT,
    fehlende_skills TEXT, date_posted TEXT, arbeitsmodell TEXT);
    CREATE TABLE runs (run_date TEXT PRIMARY KEY, finished_at TEXT, n_scraped INTEGER, n_new INTEGER, n_scored INTEGER, n_hits INTEGER);`);
  const ins = db.prepare('INSERT INTO seen_jobs (url_key, tc_key, title, company, location, url, site, status, score, notified, first_seen, begruendung, passende_skills, fehlende_skills, arbeitsmodell) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  ins.run('a', 'a', 'Werkstudent BI', 'Beispiel AG', 'Wien', 'https://example.com/a', 'x', 'scored', 9, 1, '2026-11-06T07:00:00', 'Passt.', '["SQL"]', '["SAP"]', 'remote');
  ins.run('a', 'a', 'Werkstudent BI', 'Beispiel AG', 'Wien', 'https://example.com/a', 'x', 'scored', 9, 1, '2026-11-06T07:00:00', '', '', '', null);
  ins.run('b', 'b', 'Lager', 'Muster KG', 'Linz', 'https://example.com/b', 'x', 'excluded', null, 0, '2026-11-06T07:00:00', '', '', '', null);
  ins.run('c', 'c', 'Controlling', 'Muster KG', 'Wien', 'https://example.com/c', 'x', 'scored', 6, 0, '2026-11-05T07:00:00', '', 'kaputt', '', null);
  db.prepare('INSERT INTO runs VALUES (?, ?, ?, ?, ?, ?)').run('2026-11-06', '2026-11-06T07:10:00+00:00', 500, 100, 80, 1);
  const buf = db.serialize();
  db.close();
  return buf;
}

describe('jobs.db', () => {
  it('liest bewertete Stellen ohne Doppelte und die Läufe', () => {
    const { jobs, runs } = readJobsDb(fakeDb());
    expect(jobs.map((j) => j.key)).toEqual(['a', 'c']);
    expect(jobs[0]).toMatchObject({ score: 9, reason: 'Passt.', skillsMatch: ['SQL'], skillsMissing: ['SAP'], workModel: 'remote' });
    expect(jobs[1]).toMatchObject({ skillsMatch: [], workModel: 'unbekannt' });
    expect(runs).toEqual([{ date: '2026-11-06', finishedAt: '2026-11-06T07:10:00+00:00', scraped: 500, new: 100, scored: 80, hits: 1 }]);
  });
});

describe('Job-Board', () => {
  it('zeigt Treffer ab Score 7 als Neu, gemerkte nur einmal mit Status aus dem Vault, ausgeblendete nicht', () => {
    const notes = [
      { path: 'Jobs/Praktikum.md', title: 'Praktikum', company: 'Muster Medien AG', role: 'Praktikum Marketing Analytics', status: 'applied' as const, url: 'https://example.com/jobs/marketing-praktikum/', score: null },
      { path: 'Jobs/Alt.md', title: 'Alt', company: 'Alt GmbH', role: null, status: null, url: null, score: 6 },
    ];
    const board = buildBoard(MOCK_JOBS, notes, new Set(['controlling-junior']));
    expect(board.map((c) => `${c.column}:${c.id}`)).toEqual(['new:daten-werkstudent', 'applied:Jobs/Praktikum.md', 'saved:Jobs/Alt.md']);
    // Gemerkte Karte bekommt Begründung und Score aus jobs.db
    expect(board[1]).toMatchObject({ score: 8, reason: expect.stringContaining('Marketing'), note: 'Jobs/Praktikum.md' });
    // IT-Support (Score 5) erst mit niedrigerer Schwelle
    expect(buildBoard(MOCK_JOBS, [], new Set(), 5).some((c) => c.id === 'it-support')).toBe(true);
  });
});

describe('Berichte', () => {
  it('Jobfinder: eine Notiz pro Lauf mit den Treffern des Tages', () => {
    const r = jobfinderReport(agentById('jobfinder')!, MOCK_RUNS[0]!, MOCK_JOBS);
    expect(r.path).toBe('outputs/agenten/jobfinder/2026-11-06.md');
    expect(r.content).toMatch(/^---\ntyp: agentenbericht\nagent: jobfinder\nrun_at: "2026-11-06T07:10:00\+00:00"\nsummary: "2 Treffer ab Score 7 von 100 bewerteten Stellen/);
    expect(r.content).toContain('| 9 | Werkstudent Datenanalyse | Beispiel Daten GmbH | Wien | [öffnen](https://example.com/jobs/daten-werkstudent) |');
    expect(r.content).not.toContain('Junior Controlling');
  });

  it('Lagebild: Meldungen mit Fakten und Quellen', () => {
    const b = briefingSchema.parse(BEISPIEL);
    const r = lagebildReport(agentById('lagebild')!, b);
    expect(r.path).toBe('outputs/agenten/lagebild/2026-11-05.md');
    expect(r.content).toContain('agent: lagebild');
    expect(r.content).toContain('## Nordland: Recherche deckt geheime Verträge auf');
    expect(r.content).toContain('- Die Verträge haben ein Volumen von 2,4 Milliarden Euro. (A2)');
    expect(r.content).toContain('Quellen: [Nordland Zeitung](https://example.org/nordland/vertraege), [Beispiel-Rundfunk]');
    expect(AGENTS.map((a) => a.id)).toEqual(['lagebild', 'jobfinder']);
  });
});
