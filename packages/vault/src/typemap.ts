// Übersetzt eigene Typ- und Statuswerte eines Vaults in die Cortex-Typen (IDEEN.md, M1 und M2).
// Der Vault bleibt unverändert: Cortex liest `type:` oder `typ:` und merkt sich den ursprünglichen Wert.

import type { Frontmatter, TaskStatus } from './types';

/** Cortex-Typen aus dem Bauplan. */
export const CORTEX_TYPES = ['project', 'goal', 'course', 'daily', 'agent-report', 'job', 'note'] as const;
export type CortexType = (typeof CORTEX_TYPES)[number];

/** Eigene Werte (deutsch, wie im Vault gepflegt) → Cortex-Typ. Alles andere mit Wert wird `note`. */
const ALIASES: Record<string, CortexType> = {
  projekt: 'project',
  ziel: 'goal',
  kurs: 'course',
  kursuebersicht: 'course',
  tag: 'daily',
  tagesnotiz: 'daily',
  agentenbericht: 'agent-report',
  bewerbung: 'job',
  job: 'job',
  stelle: 'job',
};

function clean(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim().toLowerCase() : null;
}

/**
 * Ermittelt den Cortex-Typ einer Notiz. `type:` hat Vorrang vor `typ:`.
 * kind ist der ursprüngliche Wert, wenn er vom Cortex-Typ abweicht (z. B. „quelle“ → note).
 */
export function resolveType(fm: Frontmatter): { type: string | null; kind: string | null } {
  const raw = clean(fm.type) ?? clean(fm.typ);
  if (!raw) return { type: null, kind: null };
  if ((CORTEX_TYPES as readonly string[]).includes(raw)) return { type: raw, kind: null };
  const mapped = ALIASES[raw] ?? 'note';
  return { type: mapped, kind: raw };
}

/** Status einer Bewerbung (wie im Jobfinder: Gemerkt, Beworben, Gespräch, Angebot, Absage). */
export type JobStatus = 'saved' | 'applied' | 'interview' | 'offer' | 'rejected';

const JOB_STATUS: Record<string, JobStatus> = {
  saved: 'saved',
  new: 'saved',
  neu: 'saved',
  gemerkt: 'saved',
  merken: 'saved',
  interessant: 'saved',
  applied: 'applied',
  beworben: 'applied',
  bewerbung_raus: 'applied',
  interview: 'interview',
  gespraech: 'interview',
  gespräch: 'interview',
  vorstellungsgespraech: 'interview',
  vorstellungsgespräch: 'interview',
  offer: 'offer',
  angebot: 'offer',
  zusage: 'offer',
  rejected: 'rejected',
  absage: 'rejected',
  abgelehnt: 'rejected',
};

export function jobStatus(value: unknown): JobStatus | null {
  const raw = clean(value);
  if (!raw) return null;
  return JOB_STATUS[raw.replace(/[\s-]+/g, '_')] ?? null;
}

/** Deutscher Wert für das Frontmatter (der Vault spricht Deutsch). */
export const JOB_STATUS_DE: Record<JobStatus, string> = {
  saved: 'gemerkt',
  applied: 'beworben',
  interview: 'gespräch',
  offer: 'angebot',
  rejected: 'absage',
};

export type ProjectStatus = 'idea' | 'active' | 'paused' | 'done';

const PROJECT_STATUS: Record<string, ProjectStatus> = {
  idea: 'idea',
  active: 'active',
  paused: 'paused',
  done: 'done',
  idee: 'idea',
  geplant: 'idea',
  vorgeschlagen: 'idea',
  entwurf: 'idea',
  konzept: 'idea',
  aktiv: 'active',
  laufend: 'active',
  in_arbeit: 'active',
  pausiert: 'paused',
  wartet: 'paused',
  ruht: 'paused',
  abgeschlossen: 'done',
  erledigt: 'done',
  fertig: 'done',
};

/** Projekt-Status auf die vier Spalten des Boards abbilden. Unbekannt → null. */
export function projectStatus(value: unknown): ProjectStatus | null {
  const raw = clean(value);
  if (!raw) return null;
  return PROJECT_STATUS[raw.replace(/[\s-]+/g, '_')] ?? null;
}

/** Status-Zelle einer Aufgabentabelle („offen“, „in_arbeit (KI-Entwurf)“, „erledigt“) → Aufgabenstatus. */
export function taskStatusFromText(value: string): TaskStatus {
  const raw = value.trim().toLowerCase();
  if (!raw || raw === '—' || raw === '-') return 'open';
  if (/^(erledigt|fertig|abgeschlossen|done|abgegeben)\b/.test(raw)) return 'done';
  if (/^(abgebrochen|verworfen|entfällt|entfaellt|cancelled|gestrichen)\b/.test(raw)) return 'cancelled';
  if (/^(in[_ ]arbeit|laufend|begonnen|in[_ ]progress)/.test(raw)) return 'in-progress';
  if (/^(offen|geplant|wartet|todo|neu)\b/.test(raw)) return 'open';
  return 'other';
}
