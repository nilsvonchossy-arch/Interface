// Bewerbungsnotiz aus einem Jobfinder-Treffer (Entscheidung 6.11.: nur gemerkte Jobs werden Notizen, ab dann ist der
// Vault die Wahrheit für den Status). Frontmatter mit den Pflichtfeldern von `job`, Status auf Deutsch.

import { z } from 'zod';
import { yamlScalar } from './frontmatter';
import { JOB_STATUS_DE, type JobStatus } from './typemap';

export const jobSaveSchema = z.object({
  role: z.string().trim().min(2).max(160),
  company: z.string().trim().min(1).max(120),
  url: z.url({ protocol: /^https?$/ }).max(600),
  location: z.string().trim().max(120).optional(),
  score: z.number().int().min(0).max(10).optional(),
  reason: z.string().trim().max(3000).optional(),
  skillsMatch: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  skillsMissing: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  workModel: z.string().trim().max(40).optional(),
  status: z.enum(['saved', 'applied']).default('saved'),
  source: z.string().trim().max(40).default('jobfinder'),
});
export type JobSave = z.input<typeof jobSaveSchema>;

const clean = (s: string) =>
  s
    .replace(/[\\/:*?"<>|#^[\]\r\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90)
    .replace(/[. ]+$/, '');

export function jobFileName(job: { role: string; company: string }): string {
  return `${clean(`${job.role} – ${job.company}`) || 'Bewerbung'}.md`;
}

const germanDay = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

export function jobNoteContent(input: JobSave, today: string): string {
  const j = jobSaveSchema.parse(input);
  const status: JobStatus = j.status;
  const line = (k: string, v: string | number) => `${k}: ${yamlScalar(v)}`;
  const fm = [
    '---',
    'typ: bewerbung',
    line('company', j.company),
    line('role', j.role),
    line('status', JOB_STATUS_DE[status]),
    line('url', j.url),
    ...(j.score !== undefined ? [line('score', j.score)] : []),
    ...(j.location ? [line('ort', j.location)] : []),
    ...(j.workModel && j.workModel !== 'unbekannt' ? [line('arbeitsmodell', j.workModel)] : []),
    line('quelle', j.source),
    `erstellt: ${today}`,
    `aktualisiert: ${today}`,
    '---',
  ];
  const body = [
    `# ${j.role} – ${j.company}`,
    '',
    `Gemerkt aus dem ${j.source === 'jobfinder' ? 'Jobfinder' : j.source} am ${germanDay(today)}${j.score !== undefined ? ` (Score ${j.score}/10)` : ''}. [Stellenanzeige](${j.url})`,
    ...(j.reason ? ['', '## Einschätzung des Jobfinders', '', j.reason] : []),
    ...(j.skillsMatch?.length ? ['', '## Passt', '', ...j.skillsMatch.map((s) => `- ${s}`)] : []),
    ...(j.skillsMissing?.length ? ['', '## Fehlt noch', '', ...j.skillsMissing.map((s) => `- ${s}`)] : []),
    '',
    '## Notizen',
    '',
  ];
  return [...fm, ...body].join('\n');
}
