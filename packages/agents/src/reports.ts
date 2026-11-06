// Berichte der Agenten als Notizen im Vault (Entscheidung 6.11.: outputs/agenten/<agent>/, eine Notiz pro Lauf,
// typ: agentenbericht mit den Pflichtfeldern agent, run_at, summary). Damit findet die KI sie auch über die Suche.

import { plainHeadline, storySources, type Briefing } from '@cortex/lagebild/schema';
import type { AgentManifest, JobHit, JobRun } from './types';

const q = (s: string) => JSON.stringify(s); // YAML versteht JSON-Strings
const cell = (s: string) =>
  s
    .replace(/\|/g, '\\|')
    .replace(/[\r\n]+/g, ' ')
    .trim() || '—';
const germanDay = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

export interface Report {
  path: string;
  content: string;
  title: string;
}

export function jobfinderReport(agent: AgentManifest, run: JobRun, hits: JobHit[], minScore = 7): Report {
  const today = hits.filter((h) => h.firstSeen.slice(0, 10) === run.date && (h.score ?? 0) >= minScore);
  const summary = `${run.hits ?? today.length} Treffer ab Score ${minScore} von ${run.scored ?? '?'} bewerteten Stellen (${run.new ?? '?'} neu, ${run.scraped ?? '?'} gefunden)`;
  const title = `Jobfinder · ${germanDay(run.date)}`;
  const lines = [
    '---',
    'typ: agentenbericht',
    'agent: jobfinder',
    `run_at: ${q(run.finishedAt || run.date)}`,
    `summary: ${q(summary)}`,
    `quelle: ${q(`https://github.com/${agent.repo}`)}`,
    `datum: ${run.date}`,
    '---',
    `# ${title}`,
    '',
    `${summary}.`,
    '',
  ];
  if (today.length) {
    lines.push('| Score | Stelle | Firma | Ort | Anzeige |', '|---|---|---|---|---|');
    for (const h of today.sort((a, b) => (b.score ?? 0) - (a.score ?? 0))) {
      lines.push(
        `| ${h.score ?? '—'} | ${cell(h.title)} | ${cell(h.company)} | ${cell(h.location)} | ${h.url ? `[öffnen](${h.url})` : '—'} |`,
      );
    }
    lines.push('');
    for (const h of today) {
      if (!h.reason) continue;
      lines.push(`## ${h.title} – ${h.company}`, '', h.reason, '');
    }
  } else {
    lines.push('Heute keine neuen Treffer über der Schwelle.', '');
  }
  lines.push('Erstellt von Cortex aus jobs.db. Merken und Status pflegst du im Job-Board.', '');
  return { path: `${agent.vault_target.replace(/\/?$/, '/')}${run.date}.md`, content: lines.join('\n'), title };
}

export function lagebildReport(agent: AgentManifest, b: Briefing): Report {
  const shorts = b.stories.map((s) => s.short).join(', ');
  const summary = `${b.stories.length} Meldungen: ${shorts}`.slice(0, 300);
  const title = `Lagebild · Folge ${b.episode ?? '–'} · ${germanDay(b.date)}`;
  const lines = [
    '---',
    'typ: agentenbericht',
    'agent: lagebild',
    `run_at: ${q(b.generated ?? b.date)}`,
    `summary: ${q(summary)}`,
    `quelle: ${q(`https://github.com/${agent.repo}`)}`,
    `datum: ${b.date}`,
    ...(b.episode ? [`folge: ${b.episode}`] : []),
    '---',
    `# ${title}`,
    '',
  ];
  for (const s of b.stories) {
    lines.push(`## ${plainHeadline(s.headline)}`, '', s.brief, '');
    for (const f of s.facts) lines.push(`- ${f.text} (${f.id})`);
    lines.push(
      '',
      `Quellen: ${storySources(s)
        .map((x) => `[${x.name}](${x.url})`)
        .join(', ')}`,
      '',
    );
  }
  lines.push('Erstellt von Cortex aus der Lagebild-Folge. Nachfragen im Tab Lagebild.', '');
  return { path: `${agent.vault_target.replace(/\/?$/, '/')}${b.date}.md`, content: lines.join('\n'), title };
}
