// Erfundene Jobfinder-Daten für Tests und Demo (CORTEX_AGENTS=mock). Keine echten Firmen oder Stellen.

import type { JobHit, JobRun } from './types';

const job = (
  key: string,
  title: string,
  company: string,
  score: number,
  firstSeen: string,
  extra: Partial<JobHit> = {},
): JobHit => ({
  key,
  title,
  company,
  location: 'Wien',
  url: `https://example.com/jobs/${key}`,
  site: 'beispiel',
  score,
  reason: `Passt zu deinem Profil (${title}).`,
  skillsMatch: ['Python', 'Excel'],
  skillsMissing: ['SAP'],
  firstSeen,
  datePosted: firstSeen.slice(0, 10),
  workModel: 'hybrid',
  notified: score >= 7,
  ...extra,
});

export const MOCK_JOBS: JobHit[] = [
  job('daten-werkstudent', 'Werkstudent Datenanalyse', 'Beispiel Daten GmbH', 9, '2026-11-06T07:05:00+00:00', {
    skillsMatch: ['Python', 'SQL', 'Statistik'],
  }),
  job('marketing-praktikum', 'Praktikum Marketing Analytics', 'Muster Medien AG', 8, '2026-11-06T07:05:00+00:00'),
  job('controlling-junior', 'Junior Controlling (Teilzeit)', 'Platzhalter Handel KG', 7, '2026-11-05T07:05:00+00:00', {
    workModel: 'vor Ort',
  }),
  job('it-support', 'IT-Support Studentenjob', 'Erfunden IT OG', 5, '2026-11-05T07:05:00+00:00'),
];

export const MOCK_RUNS: JobRun[] = [
  { date: '2026-11-06', finishedAt: '2026-11-06T07:10:00+00:00', scraped: 500, new: 120, scored: 100, hits: 2 },
  { date: '2026-11-05', finishedAt: '2026-11-05T07:10:00+00:00', scraped: 480, new: 90, scored: 80, hits: 1 },
];
