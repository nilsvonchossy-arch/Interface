// Anzeige-Helfer für alle Screens: Typ-Namen, Farben, Zeiten.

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

/** Ursprünglicher Typ-Wert des Vaults lesbar: „kursuebersicht“ → „Kursuebersicht“, „persoenliche_auswahl“ → „Persoenliche auswahl“. */
export function kindLabel(kind: string): string {
  const s = kind.replace(/[_-]+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function formatDate(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** Datum mit Jahr, wenn es nicht im laufenden Jahr liegt: „25. Nov.“ bzw. „25. Jän. 2027“. */
export function formatDay(iso: string, today = todayIso()): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  const sameYear = iso.slice(0, 4) === today.slice(0, 4);
  return d.toLocaleDateString('de-AT', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Ganze Tage von heute bis iso (negativ = vorbei). */
export function daysUntil(iso: string, today = todayIso()): number {
  const a = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10));
  const b = Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

/** „heute“, „morgen“, „in 5 Tagen“, „vor 2 Tagen“. */
export function relativeDay(iso: string, today = todayIso()): string {
  const n = daysUntil(iso, today);
  if (n === 0) return 'heute';
  if (n === 1) return 'morgen';
  if (n === -1) return 'gestern';
  return n > 0 ? `in ${n} Tagen` : `vor ${-n} Tagen`;
}

/** Link in die Notizansicht des Brain. */
export function brainHref(path: string): string {
  return `/brain?note=${encodeURIComponent(path)}`;
}

/** Zerlegt einen Such-Ausschnitt mit «Treffer» in Teile für die Hervorhebung. */
export function snippetParts(snippet: string): { text: string; hit: boolean }[] {
  return snippet
    .split(/(«[^»]*»)/)
    .filter(Boolean)
    .map((part) => (part.startsWith('«') ? { text: part.slice(1, -1), hit: true } : { text: part, hit: false }));
}

/** Wikilinks für die Anzeige kürzen: „[[Ordner/Notiz|Alias]]“ → „Alias“, „[[Ordner/Notiz]]“ → „Notiz“. */
export function plainLinks(text: string): string {
  return text
    .replace(/!?\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/!?\[\[([^\]]+)\]\]/g, (_, t: string) => (t.split('#')[0] ?? t).split('/').pop() ?? t);
}
