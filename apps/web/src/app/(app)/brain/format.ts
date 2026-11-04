// Anzeige-Helfer für /brain: Typ-Namen, Farben, Zeiten.

export const TYPE_META: Record<string, { label: string; color: string }> = {
  project: { label: 'Projekt', color: 'var(--type-project)' },
  goal: { label: 'Ziel', color: 'var(--type-goal)' },
  course: { label: 'Kurs', color: 'var(--type-course)' },
  daily: { label: 'Daily', color: 'var(--type-daily)' },
  'agent-report': { label: 'Agentenbericht', color: 'var(--type-agent)' },
  job: { label: 'Job', color: 'var(--type-job)' },
  note: { label: 'Notiz', color: 'var(--type-note)' },
};

export const NO_TYPE = 'ohne Typ';

export function typeLabel(type: string | null): string {
  if (!type) return 'Ohne Typ';
  return TYPE_META[type]?.label ?? type;
}

export function typeColor(type: string | null): string {
  if (!type) return 'var(--type-none)';
  return TYPE_META[type]?.color ?? 'var(--info)';
}

const rtf = new Intl.RelativeTimeFormat('de', { numeric: 'auto' });

export function relativeTime(ms: number, now: number): string {
  const diff = (ms - now) / 1000;
  const abs = Math.abs(diff);
  if (abs < 45) return 'gerade eben';
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day');
  return new Date(ms).toLocaleDateString('de-AT', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDate(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Zerlegt einen Such-Ausschnitt mit «Treffer» in Teile für die Hervorhebung. */
export function snippetParts(snippet: string): { text: string; hit: boolean }[] {
  return snippet
    .split(/(«[^»]*»)/)
    .filter(Boolean)
    .map((part) => (part.startsWith('«') ? { text: part.slice(1, -1), hit: true } : { text: part, hit: false }));
}
