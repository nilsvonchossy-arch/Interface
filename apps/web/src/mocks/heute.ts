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
  color: string;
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
  greeting: string;
  nowMinutes: number;
  kpis: { label: string; value: string; hint: string; trend?: 'up' | 'down' | 'flat' }[];
  top3: { text: string; source: string; done: boolean }[];
  events: HeuteEvent[];
  tasks: HeuteTask[];
  briefing: { episode: number; duration: string; publishedAt: string; stories: HeuteStory[] };
  focus: {
    title: string;
    status: string;
    repo: string;
    nextAction: string;
    due: string;
    goal: string;
    progress: number;
    commits: { message: string; ago: string }[];
    openIssues: number;
  };
  agents: HeuteAgent[];
}

function viennaParts(date: Date) {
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

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function isoWeek(iso: string): number {
  const d = new Date(`${iso}T12:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
}

function weekday(iso: string): string {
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

  return {
    dateLabel,
    week: isoWeek(today),
    greeting,
    nowMinutes: hour * 60 + minute,
    kpis: [
      { label: 'Offene Aufgaben', value: '19', hint: '3 heute fällig · 1 überfällig', trend: 'flat' },
      { label: 'Quartalsziele', value: '28 %', hint: '+5 Punkte seit letzter Woche', trend: 'up' },
      { label: 'Bewerbungen', value: '1 laufend', hint: '2 neue Treffer vom Jobfinder', trend: 'flat' },
    ],
    top3: [
      { text: 'Phase 1 von Cortex abnehmen', source: 'Cortex', done: false },
      { text: 'Präsentation Investition und Finanzierung vorbereiten', source: 'Uni', done: false },
      { text: '30 Minuten Sport', source: 'Daily', done: false },
    ],
    events: [
      { start: '09:00', end: '10:30', title: 'Vorlesung Investition und Finanzierung', place: 'Hörsaal 3', kind: 'uni' },
      { start: '12:30', end: '13:00', title: 'Wochenplanung Sauber getestet', kind: 'projekt' },
      { start: '14:00', end: '15:30', title: 'Lernrunde Statistik', place: 'Bibliothek', kind: 'uni' },
      { start: '18:30', end: '19:15', title: 'Laufen', place: 'Prater', kind: 'privat' },
    ],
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
          color: 'var(--type-daily)',
          place: 'Klimakonferenz',
          headline: 'Verhandlungen über das [Finanzierungsziel] gehen in die Verlängerung',
          source: 'Beispielquelle',
        },
        {
          category: 'Wirtschaft & Märkte',
          color: 'var(--type-goal)',
          place: 'Euroraum',
          headline: 'Notenbank lässt den [Leitzins] unverändert',
          source: 'Beispielquelle',
        },
        {
          category: 'KI & Technologie',
          color: 'var(--type-project)',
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
