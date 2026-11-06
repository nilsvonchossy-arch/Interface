// Beispieldaten für den Heute-Screen (Phase 1). Frei erfunden, passend zum Demo-Vault.
// Datumsangaben sind relativ zu heute, damit der Screen jeden Tag stimmig aussieht.
// Ab Phase 2/3/6 kommen die Daten aus Vault, Kalender und Agenten. Die Typen bleiben.

export const TIME_ZONE = process.env.CORTEX_TIMEZONE || 'Europe/Vienna';

export interface HeuteEvent {
  start: string;
  end: string;
  title: string;
  place?: string;
  kind: 'uni' | 'privat' | 'projekt';
  /** Kategorie aus dem Kalender, z. B. „Uni-Reserve“ (echte Daten). */
  category?: string;
}

export interface HeuteTask {
  text: string;
  note: string;
  due: string;
  bucket: 'ueberfaellig' | 'heute' | 'morgen' | 'spaeter';
  dueLabel: string;
  priority?: 'highest' | 'high' | 'medium';
  tags: string[];
}

export interface HeuteStory {
  category: string;
  /** Kachelfarbe aus der Vorlage */
  color: 'lavender' | 'pink' | 'mint' | 'sky';
  place: string;
  /** Teile in [eckigen Klammern] erscheinen in der Akzentfarbe (wie im Lagebild). */
  headline: string;
  source: string;
}

export interface HeuteAgent {
  id: string;
  name: string;
  ranAt: string;
  status: 'ok' | 'laeuft' | 'fehler';
  summary: string;
  items?: { title: string; meta: string; score?: number }[];
}

export interface HeuteData {
  dateLabel: string;
  week: number;
  weekDays: { label: string; date: number; today: boolean; busy: boolean }[];
  greeting: string;
  nowMinutes: number;
  /** Nächster Termin: heute, sonst der erste von morgen. */
  nextEvent: (HeuteEvent & { inMinutes: number; day: 'heute' | 'morgen' }) | null;
  kpis: {
    openTasks: { value: number; dueToday: number; overdue: number };
    goals: { average: number; delta: number; items: { label: string; value: number; quarter: boolean }[] };
    applications: { value: number; newMatches: number };
  };
  top3: { text: string; source: string; done: boolean }[];
  events: HeuteEvent[];
  tasks: HeuteTask[];
  briefing: {
    episode: number;
    duration: string;
    publishedAt: string;
    stories: HeuteStory[];
    /** Herkunft, z. B. „Demo-Folge“, wenn es noch keine tägliche Folge gibt */
    origin?: string;
  };
  focus: {
    title: string;
    status: string;
    repo: string | null;
    nextAction: string | null;
    due: string | null;
    goal: string | null;
    progress: number | null;
    commits: { message: string; ago: string }[];
    openIssues: number | null;
    /** Notiz im Vault (echte Daten) */
    path?: string;
  } | null;
  agents: HeuteAgent[];
  /** Welche Teile echte Daten sind (Phase 3); der Rest bleibt als Beispieldaten markiert. */
  real: { events: boolean; tasks: boolean; focus: boolean; briefing: boolean; agents: boolean; applications: boolean };
}

export function viennaParts(date: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return {
    iso: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isoWeek(iso: string): number {
  const d = new Date(`${iso}T12:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
}

export function weekday(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('de-AT', { weekday: 'long', timeZone: 'UTC' });
}

export function buildHeute(now = new Date()): HeuteData {
  const { iso: today, hour, minute } = viennaParts(now);
  const dateLabel = new Date(`${today}T12:00:00Z`).toLocaleDateString('de-AT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
  const greeting = hour < 11 ? 'Guten Morgen' : hour < 17 ? 'Guten Tag' : 'Guten Abend';

  const task = (text: string, note: string, offset: number, extra: Partial<HeuteTask> = {}): HeuteTask => {
    const due = addDays(today, offset);
    const bucket = offset < 0 ? 'ueberfaellig' : offset === 0 ? 'heute' : offset === 1 ? 'morgen' : 'spaeter';
    const dueLabel = offset === -1 ? 'Gestern' : offset === 0 ? 'Heute' : offset === 1 ? 'Morgen' : weekday(due);
    return { text, note, due, bucket, dueLabel, tags: [], ...extra };
  };

  const nowMinutes = hour * 60 + minute;
  const events: HeuteEvent[] = [
    { start: '09:00', end: '10:30', title: 'Vorlesung Investition und Finanzierung', place: 'Hörsaal 3', kind: 'uni' },
    { start: '12:30', end: '13:00', title: 'Wochenplanung Sauber getestet', kind: 'projekt' },
    { start: '14:00', end: '15:30', title: 'Lernrunde Statistik', place: 'Bibliothek', kind: 'uni' },
    { start: '18:30', end: '19:15', title: 'Laufen', place: 'Prater', kind: 'privat' },
  ];
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const upcoming = events.find((e) => toMin(e.start) > nowMinutes);

  // Wochenleiste Montag bis Sonntag, heute hervorgehoben (Termine an Werktagen als Punkt).
  const dow = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const iso = addDays(today, i - dow);
    return {
      label: new Date(`${iso}T12:00:00Z`).toLocaleDateString('de-AT', { weekday: 'short', timeZone: 'UTC' }).replace('.', ''),
      date: Number(iso.slice(8, 10)),
      today: i === dow,
      busy: i < 5,
    };
  });

  return {
    dateLabel,
    week: isoWeek(today),
    weekDays,
    greeting,
    nowMinutes,
    nextEvent: upcoming
      ? { ...upcoming, inMinutes: toMin(upcoming.start) - nowMinutes, day: 'heute' }
      : events[0]
        ? { ...events[0], inMinutes: 24 * 60 - nowMinutes + toMin(events[0].start), day: 'morgen' }
        : null,
    kpis: {
      openTasks: { value: 19, dueToday: 3, overdue: 1 },
      // Ziele aus dem Demo-Vault; Quartalsziele: Fundament 15 %, Werkstudentenjob 40 % → Schnitt 27,5 %
      goals: {
        average: 27.5,
        delta: 5,
        items: [
          { label: 'Basis', value: 15, quarter: true },
          { label: 'Job', value: 40, quarter: true },
          { label: 'Kanal', value: 5, quarter: false },
          { label: 'Leben', value: 60, quarter: false },
        ],
      },
      applications: { value: 1, newMatches: 2 },
    },
    top3: [
      { text: 'Phase 1 von Cortex abnehmen', source: 'Cortex', done: false },
      { text: 'Präsentation Investition und Finanzierung vorbereiten', source: 'Uni', done: false },
      { text: '30 Minuten Sport', source: 'Daily', done: false },
    ],
    events,
    tasks: [
      task('Bewerbung Praktikum Strategie abschicken', 'Muster GmbH', -1, { priority: 'high' }),
      task('Vault-Pfad für Cortex festlegen', 'Daily', 0, { priority: 'highest' }),
      task('Vorlesung nachbereiten', 'Investition und Finanzierung', 0, { tags: ['uni'] }),
      task('Drei Videos drehen', 'Sauber getestet', 0),
      task('Offene Fragen aus dem Bauplan beantworten', 'Cortex', 1, { priority: 'medium' }),
      task('Ausschlusswörter ergänzen', 'Jobfinder', 1),
      task('Kapitel 5 lesen', 'Investition und Finanzierung', 2, { tags: ['uni'] }),
    ],
    briefing: {
      episode: 9,
      duration: '3:04',
      publishedAt: '07:58',
      stories: [
        {
          category: 'Wissenschaft & Klima',
          color: 'mint',
          place: 'Klimakonferenz',
          headline: 'Verhandlungen über das [Finanzierungsziel] gehen in die Verlängerung',
          source: 'Beispielquelle',
        },
        {
          category: 'Wirtschaft & Märkte',
          color: 'pink',
          place: 'Euroraum',
          headline: 'Notenbank lässt den [Leitzins] unverändert',
          source: 'Beispielquelle',
        },
        {
          category: 'KI & Technologie',
          color: 'lavender',
          place: 'Brüssel',
          headline: 'Neue [Leitlinien] für KI-Assistenten vorgestellt',
          source: 'Beispielquelle',
        },
      ],
    },
    focus: {
      title: 'Cortex',
      status: 'aktiv',
      repo: 'nilsvonchossy-arch/Interface',
      nextAction: 'Phase 1 abnehmen',
      due: '20. Dez.',
      goal: '2026-Q4 Fundament legen',
      progress: 15,
      commits: [
        { message: 'Ideen: Antworten zu PC, Dropbox und Zeitpunkt des Hostings', ago: 'vor 2 Std.' },
        { message: 'Phase 0: Fundament mit Vault-Index und /brain live', ago: 'vor 3 Std.' },
        { message: 'Bauplan und Ideen-Datei', ago: 'vor 3 Std.' },
      ],
      openIssues: 0,
    },
    real: { events: false, tasks: false, focus: false, briefing: false, agents: false, applications: false },
    agents: [
      {
        id: 'jobfinder',
        name: 'Jobfinder',
        ranAt: '07:12',
        status: 'ok',
        summary: '38 neue Stellen geprüft, 2 Treffer ab Score 7',
        items: [
          { title: 'Werkstudent Data Analytics', meta: 'Beispiel AG · Wien, hybrid', score: 8 },
          { title: 'Praktikum Strategie', meta: 'Muster GmbH · beworben', score: 7 },
        ],
      },
      { id: 'lagebild', name: 'Lagebild', ranAt: '07:58', status: 'ok', summary: 'Folge 9 · 3 Minuten · 5 Meldungen' },
    ],
  };
}
