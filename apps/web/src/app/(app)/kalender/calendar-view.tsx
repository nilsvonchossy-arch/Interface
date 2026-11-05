'use client';

import type { CalendarEvent, CalendarSourceInfo } from '@cortex/vault';
import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PageHeader, PageScroll } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { PillTabs } from '@/components/ui/pill-tabs';
import {
  addDays,
  categoryGroup,
  categoryLabel,
  dayLabel,
  eventDays,
  isoWeek,
  localTime,
  monthGrid,
  weekStart,
} from '@/lib/calendar';
import { brainHref, formatDay } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useVaultEvent } from '@/lib/vault-events';

export type CalendarMode = 'woche' | 'monat';

interface Data {
  events: CalendarEvent[];
  sources: CalendarSourceInfo[];
  from: string;
  to: string;
}

interface Props {
  initial: Data;
  initialDate: string;
  initialMode: CalendarMode;
  today: string;
  timeZone: string;
  isDemo: boolean;
}

const ALL = 'alle';

function rangeFor(mode: CalendarMode, date: string) {
  return mode === 'monat' ? monthGrid(date) : { from: weekStart(date), to: addDays(weekStart(date), 7) };
}

export function CalendarView({ initial, initialDate, initialMode, today, timeZone, isDemo }: Props) {
  const [date, setDate] = useState(initialDate);
  const [mode, setMode] = useState<CalendarMode>(initialMode);
  const [data, setData] = useState<Data>(initial);
  const [group, setGroup] = useState(ALL);
  const range = useMemo(() => rangeFor(mode, date), [mode, date]);
  const ctrl = useRef<AbortController | null>(null);

  const load = useCallback(async (from: string, to: string) => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    try {
      const res = await fetch(`/api/calendar?from=${from}&to=${to}`, { cache: 'no-store', signal: c.signal });
      if (res.ok) setData({ ...((await res.json()) as Omit<Data, 'from' | 'to'>), from, to });
    } catch {
      // abgebrochen
    }
  }, []);

  // Neuer Zeitraum: nachladen und Adresse anpassen (ohne Seitenwechsel).
  useEffect(() => {
    window.history.replaceState(null, '', `/kalender?datum=${date}${mode === 'monat' ? '&ansicht=monat' : ''}`);
    if (range.from === data.from && range.to === data.to) return;
    const t = setTimeout(() => void load(range.from, range.to), 0);
    return () => clearTimeout(t);
  }, [range, date, mode, data.from, data.to, load]);

  // Neue oder erledigte Aufgaben ändern die Fristen.
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useVaultEvent((e) => {
    if (e.kind === 'error') return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void load(range.from, range.to), 400);
  });

  const counts = useMemo(() => {
    const m = new Map<string, { label: string; color: string; count: number }>();
    for (const e of data.events) {
      const g = categoryGroup(e.category);
      const cur = m.get(g.id) ?? { label: g.label, color: g.color, count: 0 };
      cur.count++;
      m.set(g.id, cur);
    }
    return m;
  }, [data.events]);

  const byDay = useMemo(() => {
    const m = new Map<string, CalendarEvent[]>();
    for (const e of data.events) {
      if (group !== ALL && categoryGroup(e.category).id !== group) continue;
      for (const d of eventDays(e, timeZone)) m.set(d, [...(m.get(d) ?? []), e]);
    }
    for (const list of m.values()) list.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start.localeCompare(b.start));
    return m;
  }, [data.events, group, timeZone]);

  const move = (dir: -1 | 1) => {
    if (mode === 'woche') setDate(addDays(date, dir * 7));
    else {
      const [y, m] = date.split('-').map(Number) as [number, number];
      const next = new Date(Date.UTC(y, m - 1 + dir, 1));
      setDate(next.toISOString().slice(0, 10));
    }
  };

  const ws = weekStart(date);
  const subtitle =
    mode === 'woche'
      ? `KW ${isoWeek(ws)} · ${formatDay(ws, today)} – ${formatDay(addDays(ws, 6), today)}`
      : dayLabel(`${date.slice(0, 7)}-15`, { month: 'long', year: 'numeric' });
  const calendarSource = data.sources.find((s) => s.id === 'kalender');
  const deadlineSource = data.sources.find((s) => s.id === 'frist');

  return (
    <PageScroll className="max-w-[90rem] space-y-5">
      <PageHeader title="Kalender" subtitle={subtitle}>
        {isDemo && <Chip tone="warning">Demo-Vault</Chip>}
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={mode === 'woche' ? 'Vorige Woche' : 'Voriger Monat'}
            onClick={() => move(-1)}
          >
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setDate(today)}>
            Heute
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={mode === 'woche' ? 'Nächste Woche' : 'Nächster Monat'}
            onClick={() => move(1)}
          >
            <ChevronRight />
          </Button>
        </div>
        <PillTabs
          label="Ansicht"
          value={mode}
          onChange={(v) => setMode(v as CalendarMode)}
          options={[
            { value: 'woche', label: 'Woche' },
            { value: 'monat', label: 'Monat' },
          ]}
        />
      </PageHeader>

      <PillTabs
        label="Nach Kategorie filtern"
        value={group}
        onChange={setGroup}
        options={[
          { value: ALL, label: 'Alle', count: data.events.length },
          ...[...counts.entries()].map(([id, g]) => ({ value: id, label: g.label, count: g.count, dot: g.color })),
        ]}
      />

      {mode === 'woche' ? (
        <WeekGrid start={ws} today={today} byDay={byDay} timeZone={timeZone} />
      ) : (
        <MonthGrid
          date={date}
          today={today}
          byDay={byDay}
          timeZone={timeZone}
          onPick={(d) => {
            setDate(d);
            setMode('woche');
          }}
        />
      )}

      <p className="text-xs text-fg-3" data-testid="calendar-sources">
        {calendarSource ? (
          <>
            Kalender aus <code className="font-mono text-fg-2">{calendarSource.path}</code>
            {calendarSource.updated && ` · Stand ${formatDay(calendarSource.updated.slice(0, 10), today)}`}
          </>
        ) : (
          'Keine Kalenderdatei (.ics) im Vault gefunden'
        )}
        {deadlineSource && ` · ${deadlineSource.count} Fristen aus Aufgaben und Kursen`}
      </p>
    </PageScroll>
  );
}

function EventLine({ e, timeZone, compact = false }: { e: CalendarEvent; timeZone: string; compact?: boolean }) {
  const g = categoryGroup(e.category);
  const time = e.allDay ? null : `${localTime(e.start, timeZone)}–${localTime(e.end, timeZone)}`;
  const body = (
    <>
      <span className="w-1 shrink-0 self-stretch rounded-full" style={{ background: g.color }} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className={cn('block leading-snug', compact ? 'truncate text-xs' : 'text-ui font-medium')}>{e.title}</span>
        {!compact && (
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-fg-3">
            {time && <span className="text-fg-2 tabular-nums">{time}</span>}
            {e.location && (
              <span className="flex items-center gap-0.5 truncate">
                <MapPin className="size-3" aria-hidden />
                {e.location}
              </span>
            )}
            {categoryLabel(e.category) && <span>{categoryLabel(e.category)}</span>}
          </span>
        )}
      </span>
    </>
  );
  const cls = cn('flex gap-2 rounded-lg px-2 py-1.5', e.allDay && g.id === 'frist' && 'bg-pink-soft/60 dark:bg-danger/10');
  return e.source === 'frist' && e.path ? (
    <Link href={brainHref(e.path)} className={cn(cls, 'hover:bg-surface-2')} data-event={e.id}>
      {body}
    </Link>
  ) : (
    <div className={cls} data-event={e.id} title={e.description}>
      {body}
    </div>
  );
}

function WeekGrid({
  start,
  today,
  byDay,
  timeZone,
}: {
  start: string;
  today: string;
  byDay: Map<string, CalendarEvent[]>;
  timeZone: string;
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-2 @5xl:grid-cols-7" data-testid="calendar-week">
      {days.map((d, i) => {
        const events = byDay.get(d) ?? [];
        const isToday = d === today;
        return (
          <Card
            key={d}
            index={i}
            aria-label={dayLabel(d, { weekday: 'long', day: 'numeric', month: 'long' })}
            className={cn('min-h-32 p-2', isToday && 'ring-2 ring-lavender')}
          >
            <div
              className="reveal-in-card flex items-baseline gap-2 px-2 pt-1.5 pb-2"
              style={{ '--j': 0 } as React.CSSProperties}
            >
              <span className="text-xs text-fg-3">{dayLabel(d, { weekday: 'short' })}</span>
              <span className={cn('tabular text-lg font-semibold', isToday && 'text-accent-fg')}>{Number(d.slice(8))}</span>
              {isToday && (
                <Chip tone="accent" className="ml-auto">
                  Heute
                </Chip>
              )}
            </div>
            <div className="reveal-in-card space-y-0.5" style={{ '--j': 1 } as React.CSSProperties}>
              {events.length === 0 ? (
                <p className="px-2 py-1 text-xs text-fg-3">Frei</p>
              ) : (
                events.map((e) => <EventLine key={`${e.id}:${d}`} e={e} timeZone={timeZone} />)
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

function MonthGrid({
  date,
  today,
  byDay,
  timeZone,
  onPick,
}: {
  date: string;
  today: string;
  byDay: Map<string, CalendarEvent[]>;
  timeZone: string;
  onPick: (day: string) => void;
}) {
  const { from, month } = monthGrid(date);
  const days = Array.from({ length: 42 }, (_, i) => addDays(from, i));
  const head = Array.from({ length: 7 }, (_, i) => dayLabel(addDays(from, i), { weekday: 'short' }));
  return (
    <Card index={0} className="p-3" aria-label="Monatsansicht">
      <div
        className="reveal-in-card grid grid-cols-7 gap-1"
        style={{ '--j': 0 } as React.CSSProperties}
        data-testid="calendar-month"
      >
        {head.map((h) => (
          <div key={h} className="px-2 pb-1 text-xs text-fg-3">
            {h}
          </div>
        ))}
        {days.map((d) => {
          const events = byDay.get(d) ?? [];
          const inMonth = d.startsWith(month);
          const isToday = d === today;
          return (
            <button
              key={d}
              type="button"
              onClick={() => onPick(d)}
              className={cn(
                'flex min-h-16 flex-col gap-0.5 rounded-tile p-1.5 text-left transition-colors duration-150 hover:bg-surface-2 @3xl:min-h-24',
                // Tage außerhalb des Monats: getönte Fläche statt Deckkraft (Kontrast bleibt 4,5:1)
                !inMonth && 'bg-surface-2/60 text-fg-2',
              )}
            >
              {/* Name für Screenreader; die sichtbaren Teile sind nur Vorschau */}
              <span className="sr-only">{`${dayLabel(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${events.length} Einträge`}</span>
              <span
                aria-hidden
                className={cn(
                  'tabular flex size-6 items-center justify-center rounded-full text-xs',
                  isToday && 'bg-ink font-semibold text-ink-fg dark:bg-primary dark:text-primary-fg',
                )}
              >
                {Number(d.slice(8))}
              </span>
              {/* Handy: nur Punkte, ab mittlerer Breite Titel */}
              <span aria-hidden className="flex flex-wrap gap-0.5 @3xl:hidden">
                {events.slice(0, 6).map((e) => (
                  <span key={e.id} className="size-1.5 rounded-full" style={{ background: categoryGroup(e.category).color }} />
                ))}
              </span>
              <span aria-hidden className="hidden w-full space-y-0.5 @3xl:block">
                {events.slice(0, 3).map((e) => (
                  <span key={e.id} className="flex items-center gap-1 text-2xs leading-4">
                    <span className="size-1.5 shrink-0 rounded-full" style={{ background: categoryGroup(e.category).color }} />
                    {!e.allDay && <span className="tabular shrink-0 text-fg-3">{localTime(e.start, timeZone)}</span>}
                    <span className="truncate">{e.title}</span>
                  </span>
                ))}
                {events.length > 3 && <span className="block text-2xs text-fg-3">+{events.length - 3} weitere</span>}
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
