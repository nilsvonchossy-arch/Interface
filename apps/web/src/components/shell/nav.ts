// Die Screens aus dem Bauplan (neun) plus Lagebild (Phase 6). key = Taste nach „G“ (Linear-Stil: G dann H öffnet Heute).
import {
  Bot,
  BrainCircuit,
  CalendarDays,
  CandlestickChart,
  FolderKanban,
  Globe2,
  GraduationCap,
  ListChecks,
  Sun,
  Target,
  type LucideIcon,
} from 'lucide-react';

export interface Screen {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  key: string;
  /** Phase, in der der Screen echte Daten bekommt. */
  phase: number;
  description: string;
  /** Was der Screen zeigen wird (für die Platzhalter-Seiten). */
  plan: string[];
  /** Auf dem Handy direkt in der unteren Leiste. */
  mobile?: boolean;
}

export const SCREENS: Screen[] = [
  {
    id: 'heute',
    label: 'Heute',
    href: '/',
    icon: Sun,
    key: 'h',
    phase: 1,
    mobile: true,
    description: 'Tagesbriefing, Termine, Top 3, Fokusprojekt, neue Agentenergebnisse',
    plan: [],
  },
  {
    id: 'projekte',
    label: 'Projekte',
    href: '/projekte',
    icon: FolderKanban,
    key: 'p',
    phase: 2,
    description: 'Board und Liste aller Projekte mit Commits, Issues und zugehörigem Agenten',
    plan: [
      'Board nach Status (Idee, aktiv, pausiert, fertig) und Liste',
      'Nächster Schritt und Fälligkeit je Projekt',
      'Letzte Commits und offene Issues aus GitHub (Phase 3)',
      'Zugehöriger Agent mit letztem Lauf (Phase 6)',
    ],
  },
  {
    id: 'kalender',
    label: 'Kalender',
    href: '/kalender',
    icon: CalendarDays,
    key: 'k',
    phase: 3,
    description: 'Woche und Monat mit Terminen und Deadlines aus Aufgaben und Kursen',
    plan: ['Google Calendar (zuerst nur lesend)', 'Uni-Stundenplan als ICS', 'Deadlines aus Aufgaben und Kursen'],
  },
  {
    id: 'ziele',
    label: 'Ziele',
    href: '/ziele',
    icon: Target,
    key: 'z',
    phase: 2,
    description: 'Zielbaum mit Fortschritt, verknüpften Projekten und Todos',
    plan: ['Quartal, Jahr und Leben als Baum', 'Fortschritt je Ziel', 'Verknüpfte Projekte und Aufgaben'],
  },
  {
    id: 'todos',
    label: 'Todos',
    href: '/todos',
    icon: ListChecks,
    key: 't',
    phase: 2,
    mobile: true,
    description: 'Alle Aufgaben aus dem Vault mit Filtern und Schnelleingabe',
    plan: [
      'Alle Obsidian-Aufgaben aus allen Notizen',
      'Filter nach Fälligkeit, Priorität, Tag und Projekt',
      'Abhaken schreibt in die Markdown-Datei und erzeugt einen Git-Commit',
      'Schnelleingabe in die Inbox',
    ],
  },
  {
    id: 'lagebild',
    label: 'Lagebild',
    href: '/lagebild',
    icon: Globe2,
    key: 'l',
    phase: 6,
    description: 'Tägliches News-Update: Folge mit Globus und Stimmen, Meldungen mit Fakten, Quellen und Nachfragen',
    plan: [],
  },
  {
    id: 'agenten',
    label: 'Agenten',
    href: '/agenten',
    icon: Bot,
    key: 'a',
    phase: 6,
    description: 'Eine Karte je Agent mit Status, letztem Lauf, Start-Knopf und Ergebnissen',
    plan: ['Lagebild, Jobfinder und weitere Agenten', 'Start per Knopf (GitHub Actions)', 'Job-Board mit Spalten je Status'],
  },
  {
    id: 'uni',
    label: 'Uni',
    href: '/uni',
    icon: GraduationCap,
    key: 'u',
    phase: 2,
    description: 'Kurse, Noten und Abgaben',
    plan: ['Kurse des Semesters mit ECTS', 'Noten (nur nach Freigabe für die KI)', 'Abgaben und Prüfungstermine'],
  },
  {
    id: 'brain',
    label: 'Brain',
    href: '/brain',
    icon: BrainCircuit,
    key: 'b',
    phase: 0,
    mobile: true,
    description: 'Suche, Notizansicht und später Graph und Editor',
    plan: [],
  },
  {
    id: 'maerkte',
    label: 'Märkte',
    href: '/maerkte',
    icon: CandlestickChart,
    key: 'm',
    phase: 5,
    description: 'Watchlist, die die KI auf Zuruf erweitert',
    plan: ['DAX und eigene Werte als Watchlist', 'Charts zeichnen sich ein', '„Wie steht der DAX?“ fragt die KI'],
  },
];

export function screenForPath(pathname: string): Screen | undefined {
  if (pathname === '/') return SCREENS[0];
  return SCREENS.find((s) => s.href !== '/' && (pathname === s.href || pathname.startsWith(`${s.href}/`)));
}
