import 'server-only';

// Heute-Screen mit echten Daten (Phase 3): Termine aus dem Kalender des Vaults, fällige Aufgaben, Fokusprojekt
// mit GitHub. Was noch fehlt (Top 3, Briefing, Agenten, Ziel-Kennzahlen), bleibt Beispiel aus mocks/heute.ts.

import type { CalendarEvent, TaskRow, Vault } from '@cortex/vault';
import { categoryGroup, categoryLabel, localDate, localTime } from '@/lib/calendar';
import { repoStatus } from '@/lib/github';
import { addDays, buildHeute, type HeuteData, type HeuteEvent, type HeuteTask, viennaParts, weekday } from '@/mocks/heute';

const OPEN = new Set(['open', 'in-progress']);

function kindOf(e: CalendarEvent): HeuteEvent['kind'] {
  const g = categoryGroup(e.category).id;
  return g === 'uni' ? 'uni' : g === 'sport' || g === 'weg' ? 'privat' : 'projekt';
}

function toHeuteEvent(e: CalendarEvent, timeZone: string): HeuteEvent {
  return {
    start: localTime(e.start, timeZone),
    end: localTime(e.end, timeZone),
    title: e.title,
    ...(e.location ? { place: e.location } : {}),
    ...(categoryLabel(e.category) ? { category: categoryLabel(e.category)! } : {}),
    kind: kindOf(e),
  };
}

function relativeAgo(iso: string, now: Date): string {
  const min = Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 60_000));
  if (min < 60) return `vor ${min} Min.`;
  if (min < 60 * 24) return `vor ${Math.round(min / 60)} Std.`;
  const days = Math.round(min / 1440);
  return days === 1 ? 'gestern' : `vor ${days} Tagen`;
}

export async function buildHeuteFromVault(vault: Vault, timeZone: string, now = new Date()): Promise<HeuteData> {
  const data = buildHeute(now);
  const { iso: today, hour, minute } = viennaParts(now);
  const nowMinutes = hour * 60 + minute;
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

  // --- Termine: Woche Montag bis Sonntag, heute und morgen für die Agenda -----------------------
  const dow = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
  const monday = addDays(today, -dow);
  const { events: weekEvents, sources } = await vault.calendar({ from: monday, to: addDays(monday, 8) });
  const timed = weekEvents.filter((e) => !e.allDay);
  if (sources.some((s) => s.id === 'kalender' && s.count > 0)) {
    const on = (day: string) => timed.filter((e) => localDate(e.start, timeZone) === day).map((e) => toHeuteEvent(e, timeZone));
    const todays = on(today);
    const tomorrow = on(addDays(today, 1));
    const upcoming = todays.find((e) => toMin(e.start) > nowMinutes);
    data.events = todays;
    data.nextEvent = upcoming
      ? { ...upcoming, inMinutes: toMin(upcoming.start) - nowMinutes, day: 'heute' }
      : tomorrow[0]
        ? { ...tomorrow[0], inMinutes: 24 * 60 - nowMinutes + toMin(tomorrow[0].start), day: 'morgen' }
        : null;
    const busy = new Set(weekEvents.map((e) => (e.allDay ? e.start : localDate(e.start, timeZone))));
    data.weekDays = data.weekDays.map((d, i) => ({ ...d, busy: busy.has(addDays(monday, i)) }));
    data.real.events = true;
  }

  // --- Aufgaben: überfällig, heute, morgen, nächste Tage ------------------------------------------
  const open = vault.tasks({ status: 'open', limit: 5000 }).filter((t) => OPEN.has(t.status));
  if (open.length) {
    const toTask = (t: TaskRow & { due: string }): HeuteTask => {
      const offset = Math.round((Date.parse(`${t.due}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
      const bucket = offset < 0 ? 'ueberfaellig' : offset === 0 ? 'heute' : offset === 1 ? 'morgen' : 'spaeter';
      const dueLabel = offset === -1 ? 'Gestern' : offset === 0 ? 'Heute' : offset === 1 ? 'Morgen' : weekday(t.due);
      return {
        text: t.text,
        note: t.area || t.noteTitle,
        due: t.due,
        bucket,
        dueLabel,
        tags: t.tags,
        ...(t.priority === 'highest' || t.priority === 'high' || t.priority === 'medium' ? { priority: t.priority } : {}),
      };
    };
    const dated = open.filter((t): t is TaskRow & { due: string } => !!t.due);
    const soon = dated.filter((t) => t.due <= addDays(today, 3)).sort((a, b) => a.due.localeCompare(b.due));
    data.tasks = soon.slice(0, 10).map(toTask);
    data.kpis.openTasks = {
      value: open.length,
      dueToday: dated.filter((t) => t.due === today).length,
      overdue: dated.filter((t) => t.due < today).length,
    };
    data.real.tasks = true;
  }

  // --- Fokusprojekt: aktives Projekt mit Repo, sonst das aktive mit der nächsten Frist ------------
  const projects = vault.projects().filter((p) => p.status === 'active' || p.status === 'idea');
  const focus =
    projects.find((p) => p.repo && p.status === 'active') ??
    projects.find((p) => p.repo) ??
    projects.filter((p) => p.status === 'active' && p.due).sort((a, b) => (a.due ?? '').localeCompare(b.due ?? ''))[0];
  if (focus) {
    let commits: { message: string; ago: string }[] = [];
    let openIssues: number | null = null;
    if (focus.repo) {
      try {
        const gh = await repoStatus(focus.repo);
        commits = gh.commits.slice(0, 3).map((c) => ({ message: c.message, ago: relativeAgo(c.date, now) }));
        openIssues = gh.openIssues;
      } catch {
        // ohne GitHub: Karte zeigt nur Vault-Daten
      }
    }
    const STATUS: Record<string, string> = { active: 'aktiv', idea: 'geplant', paused: 'pausiert', done: 'fertig' };
    data.focus = {
      title: focus.title.replace(/^P\d{3,}\s*[–—:-]\s*/, ''),
      status: focus.statusText ?? (focus.status ? STATUS[focus.status]! : '–'),
      repo: focus.repo,
      nextAction: focus.next?.text ?? null,
      due: focus.due
        ? new Date(`${focus.due}T12:00:00Z`).toLocaleDateString('de-AT', { day: 'numeric', month: 'short', timeZone: 'UTC' })
        : null,
      goal: null,
      progress: null,
      commits,
      openIssues,
      path: focus.path,
    };
    data.real.focus = true;
  }

  data.nowMinutes = nowMinutes;
  return data;
}
