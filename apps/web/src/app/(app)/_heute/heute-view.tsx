'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Check,
  CornerDownRight,
  GitCommitHorizontal,
  ListChecks,
  Play,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { PageScroll } from '@/components/shell/page-header';
import { useOpenDock } from '@/components/shell/use-open-dock';
import { Bars } from '@/components/ui/bars';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, Chip } from '@/components/ui/chip';
import { CountUp } from '@/components/ui/count-up';
import { Donut } from '@/components/ui/donut';
import { Progress } from '@/components/ui/progress';
import { RevealWords } from '@/components/ui/reveal';
import { Stat } from '@/components/ui/stat';
import { WeekStrip } from '@/components/ui/week-strip';
import { cn } from '@/lib/utils';
import type { HeuteData, HeuteEvent, HeuteStory, HeuteTask } from '@/mocks/heute';

// Angepinnte Karten nur laden, wenn es welche gibt (Charts sind nicht im Start-Bundle).
const PinnedCards = dynamic(() => import('@/components/visuals/pinned').then((m) => m.PinnedCards), { ssr: false });

// Heute-Screen im Aufbau der Design-Vorlage (Anhang A): Banner oben, darunter Kennzahl-Karten,
// dann Top 3 und Aufgaben links, nächster Termin (dunkle Akzentkarte) und Woche rechts.
// Die Zahl an „index“ ist die Lesereihenfolge für das gestaffelte Einblenden.

export function HeuteView({ data, pinned = 0 }: { data: HeuteData; pinned?: number }) {
  const dueToday = data.tasks.filter((t) => t.bucket === 'heute' || t.bucket === 'ueberfaellig').length;
  const { openTasks, goals, applications } = data.kpis;
  return (
    <PageScroll className="space-y-5">
      <Banner data={data} dueToday={dueToday} />

      <div className="grid grid-cols-1 gap-5 @2xl:grid-cols-3">
        <Stat
          index={1}
          icon={<ListChecks />}
          label="Offene Aufgaben"
          value={<CountUp value={openTasks.value} />}
          hint={`${openTasks.dueToday} heute fällig · ${openTasks.overdue} überfällig`}
        />
        <Stat
          index={2}
          icon={<Target />}
          label="Quartalsziele"
          value={<CountUp value={Math.round(goals.average)} suffix=" %" />}
          hint={`Beispieldaten · +${goals.delta} Punkte seit letzter Woche`}
          trend="up"
        >
          <Bars
            label="Fortschritt der Ziele"
            height={72}
            items={goals.items.map((g) => ({
              label: g.label,
              value: g.value,
              highlight: g.quarter && g.value === 40,
              display: `${g.value} %`,
            }))}
          />
        </Stat>
        <Stat
          index={3}
          icon={<Users />}
          label="Bewerbungen"
          value={
            <>
              <CountUp value={applications.value} />
              <span className="ml-2 text-lg font-medium tracking-normal text-fg-3">laufend</span>
            </>
          }
          hint={`${data.real.applications ? '' : 'Beispieldaten · '}${applications.newMatches} neue Treffer vom Jobfinder`}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 @4xl:grid-cols-5">
        <div className="space-y-5 @4xl:col-span-3">
          <Top3Card items={data.top3} index={4} />
          <TasksCard tasks={data.tasks} index={6} />
        </div>
        <div className="space-y-5 @4xl:col-span-2">
          <NextEventCard event={data.nextEvent} index={5} />
          <AgendaCard data={data} index={7} />
        </div>
      </div>

      {pinned > 0 && <PinnedCards expected={pinned} />}

      <BriefingCard briefing={data.briefing} real={data.real.briefing} index={8} />

      <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-2">
        <FocusCard focus={data.focus} real={data.real.focus} index={9} />
        <AgentsCard agents={data.agents} real={data.real.agents} index={10} />
      </div>
    </PageScroll>
  );
}

function Banner({ data, dueToday }: { data: HeuteData; dueToday: number }) {
  const openDock = useOpenDock();
  return (
    <Card tone="banner" index={0} className="relative min-h-44 overflow-hidden px-7 py-6 @2xl:px-8">
      <Blob />
      <div className="relative max-w-[34rem]">
        <p className="reveal-in-card text-ui text-banner-fg/70" style={{ '--j': 0 } as React.CSSProperties}>
          {data.dateLabel} · KW {data.week}
          {!(data.real.events && data.real.tasks) && (
            <Chip className="ml-2 bg-white/55 text-banner-fg/80 dark:bg-white/10">Beispieldaten</Chip>
          )}
        </p>
        <RevealWords text={data.greeting} className="mt-2 text-title font-semibold" />
        <p className="reveal-in-card mt-2 text-sm text-banner-fg/75" style={{ '--j': 1 } as React.CSSProperties}>
          {data.events.length} {data.events.length === 1 ? 'Termin' : 'Termine'} heute, {dueToday}{' '}
          {dueToday === 1 ? 'Aufgabe' : 'Aufgaben'} fällig.
        </p>
        <div className="reveal-in-card mt-5" style={{ '--j': 2 } as React.CSSProperties}>
          <Button onClick={openDock}>
            <Sparkles /> KI fragen
          </Button>
        </div>
      </div>
    </Card>
  );
}

/** Ersatz für die 3D-Blüte der Vorlage: weiches Gebilde aus Verläufen in Lavendel und Rosa. */
function Blob() {
  return (
    <div aria-hidden className="pointer-events-none absolute -top-10 -right-10 hidden size-72 @xl:block">
      <div className="absolute inset-6 rounded-full bg-[radial-gradient(circle_at_35%_35%,#f7e3f3_0%,#e7b8e1_38%,transparent_70%)] opacity-90 dark:opacity-40" />
      <div className="absolute top-14 left-4 size-40 rounded-full bg-[radial-gradient(circle_at_40%_40%,#ffffff_0%,#cdbcf2_45%,transparent_72%)] opacity-80 dark:opacity-30" />
      <div className="absolute right-10 bottom-8 size-36 rounded-full bg-[radial-gradient(circle_at_50%_50%,#b8a6ea_0%,#d7c6f5_40%,transparent_70%)] opacity-90 dark:opacity-40" />
      <div className="absolute top-24 right-24 size-12 rounded-full bg-[radial-gradient(circle,#fff_0%,#fbe9f7_45%,transparent_75%)] dark:opacity-40" />
    </div>
  );
}

function Top3Card({ items, index }: { items: HeuteData['top3']; index: number }) {
  const [done, setDone] = useState(() => items.map((i) => i.done));
  const count = done.filter(Boolean).length;
  return (
    <Card index={index}>
      <CardHeader>
        <CardTitle>Top 3 für heute</CardTitle>
        <Chip className="hidden @md:inline-flex">Beispieldaten</Chip>
        <CardAction>
          <Donut value={(count / items.length) * 100} size={40} stroke={7} label={`${count} von ${items.length} erledigt`}>
            <span className="tabular text-[11px] font-semibold">
              {count}/{items.length}
            </span>
          </Donut>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-1 pt-2 pb-5">
        {items.map((item, i) => (
          <button
            key={item.text}
            type="button"
            onClick={() => setDone((d) => d.map((v, j) => (j === i ? !v : v)))}
            aria-pressed={done[i]}
            className="group flex w-full items-center gap-3 rounded-tile px-3 py-2.5 text-left transition-colors duration-150 hover:bg-surface-2"
          >
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full ring-1 ring-line-strong transition-colors duration-150 ring-inset',
                done[i] && 'bg-ink text-ink-fg ring-0 dark:bg-primary dark:text-primary-fg',
              )}
            >
              {done[i] ? (
                <Check className="size-3.5" strokeWidth={3} />
              ) : (
                <span className="tabular text-xs text-fg-3">{i + 1}</span>
              )}
            </span>
            <span className={cn('min-w-0 flex-1 text-sm', done[i] && 'text-fg-3 line-through')}>{item.text}</span>
            <Chip className="hidden @md:inline-flex">{item.source}</Chip>
          </button>
        ))}
      </CardContent>
    </Card>
  );
}

const BUCKET_LABEL: Record<HeuteTask['bucket'], string> = {
  ueberfaellig: 'Überfällig',
  heute: 'Heute',
  morgen: 'Morgen',
  spaeter: 'Demnächst',
};

function TasksCard({ tasks, index }: { tasks: HeuteTask[]; index: number }) {
  const buckets = (['ueberfaellig', 'heute', 'morgen', 'spaeter'] as const)
    .map((b) => ({ bucket: b, items: tasks.filter((t) => t.bucket === b) }))
    .filter((g) => g.items.length > 0);
  return (
    <Card index={index}>
      <CardHeader>
        <CardTitle>Fällige Aufgaben</CardTitle>
        <CardAction>
          <Button asChild variant="ghost" size="xs">
            <Link href="/todos">
              Alle <ArrowRight />
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4 pt-2 pb-5">
        {buckets.map(({ bucket, items }) => (
          <div key={bucket}>
            <p className={cn('mb-1 px-3 text-xs font-medium', bucket === 'ueberfaellig' ? 'text-danger-fg' : 'text-fg-3')}>
              {BUCKET_LABEL[bucket]}
            </p>
            <ul>
              {items.map((t) => (
                <li key={t.text} className="flex items-center gap-3 rounded-tile px-3 py-2 hover:bg-surface-2">
                  <span className="size-[18px] shrink-0 rounded-full ring-1 ring-line-strong ring-inset" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-sm">{t.text}</span>
                  {t.priority && (t.priority === 'high' || t.priority === 'highest') && (
                    <Chip tone="warning">{t.priority === 'highest' ? 'dringend' : 'hoch'}</Chip>
                  )}
                  <span className="hidden max-w-[11rem] truncate text-xs text-fg-3 @lg:inline">{t.note}</span>
                  {bucket === 'spaeter' && <span className="text-xs text-fg-3">{t.dueLabel}</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function formatIn(minutes: number): string {
  if (minutes < 60) return `in ${minutes} Min.`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `in ${h} Std. ${m} Min.` : `in ${h} Std.`;
}

/** Dunkle Akzentkarte (Vorlage A): Ink-Karte mit weißer Pill-Zeile. */
function NextEventCard({ event, index }: { event: HeuteData['nextEvent']; index: number }) {
  return (
    <Card tone="ink" index={index} className="p-3">
      <p className="reveal-in-card px-3 pt-2 pb-3 text-ui text-white/70" style={{ '--j': 0 } as React.CSSProperties}>
        {!event
          ? 'Keine Termine'
          : event.day === 'heute'
            ? `Nächster Termin · ${formatIn(event.inMinutes)}`
            : `Heute keine Termine mehr · morgen um ${event.start}`}
      </p>
      {event && (
        <div
          className="reveal-in-card flex items-center gap-3 rounded-full bg-white py-2 pr-2 pl-2 text-[#17131a]"
          style={{ '--j': 1 } as React.CSSProperties}
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#cdc6ec]" aria-hidden>
            <CalendarClock className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{event.title}</p>
            <p className="truncate text-xs text-[#6b6471]">
              {event.start}–{event.end}
              {event.place ? ` · ${event.place}` : ''}
            </p>
          </div>
          <Link
            href="/kalender"
            aria-label="Kalender öffnen"
            className="flex size-10 shrink-0 items-center justify-center rounded-full ring-1 ring-[#ddd5e0] transition-colors hover:bg-[#f6f2f7]"
          >
            <ArrowUpRight className="size-4" />
          </Link>
        </div>
      )}
    </Card>
  );
}

const KIND_COLOR: Record<HeuteEvent['kind'], string> = {
  uni: 'var(--type-course)',
  projekt: 'var(--type-project)',
  privat: 'var(--type-daily)',
};

function toMinutes(hhmm: string): number {
  const [h = '0', m = '0'] = hhmm.split(':');
  return Number(h) * 60 + Number(m);
}

function AgendaCard({ data, index }: { data: HeuteData; index: number }) {
  const { events, nowMinutes } = data;
  const nowIndex = events.findIndex((e) => toMinutes(e.end) > nowMinutes);
  const nowLabel = `${String(Math.floor(nowMinutes / 60)).padStart(2, '0')}:${String(nowMinutes % 60).padStart(2, '0')}`;
  return (
    <Card index={index}>
      <CardHeader>
        <CardTitle>Termine</CardTitle>
        <CardAction>
          <span className="text-xs text-fg-3">KW {data.week}</span>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4 pb-5">
        <WeekStrip days={data.weekDays} />
        <ol className="space-y-1">
          {events.map((e, i) => {
            const past = toMinutes(e.end) <= nowMinutes;
            const running = toMinutes(e.start) <= nowMinutes && !past;
            return (
              <li key={e.title}>
                {i === nowIndex && !running && <NowLine label={nowLabel} />}
                <div className={cn('flex gap-3 rounded-tile px-2 py-2', running && 'bg-accent-soft')}>
                  <div className="tabular w-11 shrink-0 text-right text-xs leading-5">
                    <div className={past ? 'text-fg-3' : 'text-fg'}>{e.start}</div>
                    <div className="text-fg-3">{e.end}</div>
                  </div>
                  <span
                    className={cn('w-1 shrink-0 rounded-full', past && 'opacity-40')}
                    style={{ background: KIND_COLOR[e.kind] }}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className={cn('text-ui leading-5 font-medium', past && 'font-normal text-fg-2')}>
                      {e.title}
                      {past && <span className="sr-only"> (vorbei)</span>}
                    </p>
                    <p className="text-xs text-fg-3">
                      {running
                        ? 'Läuft gerade'
                        : (e.place ?? e.category ?? (e.kind === 'projekt' ? 'Projekt' : e.kind === 'uni' ? 'Uni' : 'Privat'))}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
          {nowIndex === -1 && (
            <li>
              <NowLine label={nowLabel} />
            </li>
          )}
        </ol>
      </CardContent>
      <CardFooter>
        {data.real.events ? (
          <Link href="/kalender" className="hover:text-accent-fg">
            Aus dem Kalender deines Vaults · Woche und Monat im Kalender
          </Link>
        ) : (
          'Beispieldaten · echte Termine aus dem Kalender des Vaults'
        )}
      </CardFooter>
    </Card>
  );
}

function NowLine({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 px-2 py-1" aria-label={`Jetzt, ${label}`}>
      <span className="tabular w-11 text-right text-2xs font-semibold text-accent-fg">{label}</span>
      <span className="size-1.5 rounded-full bg-lavender-ink" />
      <span className="h-px flex-1 bg-lavender" />
    </div>
  );
}

function Headline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\[[^\]]+\])/).map((part, i) =>
        part.startsWith('[') ? (
          <span key={i} className="text-accent-fg">
            {part.slice(1, -1)}
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

const TILE: Record<HeuteStory['color'], string> = {
  lavender: 'bg-tile-lavender',
  pink: 'bg-tile-pink',
  mint: 'bg-tile-mint',
  sky: 'bg-tile-sky',
};

const SHORT_CATEGORY: Record<string, string> = {
  'Wissenschaft & Klima': 'Klima',
  'Wirtschaft & Märkte': 'Wirtschaft',
  'KI & Technologie': 'KI',
};

function BriefingCard({ briefing, real, index }: { briefing: HeuteData['briefing']; real: boolean; index: number }) {
  return (
    <Card index={index}>
      <CardHeader>
        <CardTitle>Tagesbriefing</CardTitle>
        <Chip className="hidden @md:inline-flex">Lagebild · Folge {briefing.episode}</Chip>
        <CardAction>
          <Button variant="secondary" size="sm" asChild>
            <Link href="/lagebild" aria-label={`Lagebild Folge ${briefing.episode} öffnen`}>
              <Play className="size-3.5" /> {briefing.duration}
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-4 @3xl:grid-cols-3">
        {briefing.stories.map((s) => (
          <article key={s.headline} className={cn('flex min-h-36 flex-col gap-3 rounded-tile p-4', TILE[s.color])}>
            <Badge className="self-start">{SHORT_CATEGORY[s.category] ?? s.category}</Badge>
            <p className="text-sm leading-snug font-semibold">
              <Headline text={s.headline} />
            </p>
            <p className="mt-auto text-xs text-fg-2">
              {s.place} · {s.source}
            </p>
          </article>
        ))}
      </CardContent>
      <CardFooter>
        {real
          ? `${briefing.origin ?? 'Lagebild'}${briefing.publishedAt ? ` · erstellt um ${briefing.publishedAt}` : ''} · Nachfragen im Tab Lagebild`
          : `Erschienen um ${briefing.publishedAt} · Beispielmeldungen, Lagebild gerade nicht erreichbar`}
      </CardFooter>
    </Card>
  );
}

function FocusCard({ focus, real, index }: { focus: HeuteData['focus']; real: boolean; index: number }) {
  if (!focus) {
    return (
      <Card index={index} className="h-full">
        <CardHeader>
          <CardTitle>Fokusprojekt</CardTitle>
        </CardHeader>
        <CardContent className="pb-6 text-sm text-fg-3">Kein aktives Projekt gefunden.</CardContent>
      </Card>
    );
  }
  return (
    <Card index={index} className="h-full">
      <CardHeader>
        <CardTitle>Fokusprojekt</CardTitle>
        {!real && <Chip className="hidden @md:inline-flex">Beispieldaten</Chip>}
        <CardAction>
          <Chip tone="success" dot="var(--success)">
            {focus.status}
          </Chip>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-5">
        <div>
          <p className="text-2xl font-semibold tracking-[-0.02em]">
            {focus.path ? (
              <Link href={`/brain?note=${encodeURIComponent(focus.path)}`} className="hover:text-accent-fg">
                {focus.title}
              </Link>
            ) : (
              focus.title
            )}
          </p>
          {focus.nextAction && (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-fg-2">
              <CornerDownRight className="size-3.5 shrink-0 text-fg-3" aria-hidden />
              <span className="line-clamp-2">{focus.nextAction}</span>
              {focus.due && <span className="shrink-0 text-fg-3">· fällig {focus.due}</span>}
            </p>
          )}
        </div>
        {focus.goal && focus.progress !== null && (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-fg-3">Ziel: {focus.goal}</span>
              <CountUp value={focus.progress} suffix=" %" className="text-sm font-semibold" />
            </div>
            <Progress value={focus.progress} aria-label={`Fortschritt ${focus.progress} Prozent`} />
          </div>
        )}
        {focus.repo && focus.commits.length === 0 && (
          <p className="text-xs text-fg-3">Keine Commits geladen (GitHub nicht erreichbar?)</p>
        )}
        <ul className="space-y-2">
          {focus.commits.map((c) => (
            <li key={c.message} className="flex items-center gap-2 text-xs">
              <GitCommitHorizontal className="size-3.5 shrink-0 text-fg-3" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-fg-2">{c.message}</span>
              <span className="shrink-0 text-fg-3">{c.ago}</span>
            </li>
          ))}
        </ul>
      </CardContent>
      <CardFooter>
        <span className="truncate">{focus.repo ?? 'Kein Repo verknüpft'}</span>
        {focus.openIssues !== null && (
          <span className="ml-auto shrink-0">
            {focus.openIssues} {focus.openIssues === 1 ? 'offenes Issue' : 'offene Issues'}
          </span>
        )}
      </CardFooter>
    </Card>
  );
}

function AgentsCard({ agents, real, index }: { agents: HeuteData['agents']; real: boolean; index: number }) {
  return (
    <Card index={index} className="h-full">
      <CardHeader>
        <CardTitle>Neue Agentenergebnisse</CardTitle>
        {!real && <Chip className="hidden @md:inline-flex">Beispieldaten</Chip>}
        <CardAction>
          <Button asChild variant="ghost" size="xs">
            <Link href="/agenten">
              Agenten <ArrowRight />
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3 pb-5">
        {agents.map((a) => (
          <div key={a.id} className="rounded-tile bg-surface-2 p-3">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lavender-soft text-sm font-semibold text-ink">
                {a.name.charAt(0)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  {a.name}
                  <span className="flex items-center gap-1 text-xs font-normal text-fg-3">
                    <span className={cn('size-1.5 rounded-full', a.status === 'ok' ? 'bg-success' : 'bg-warning')} aria-hidden />
                    {a.ranAt}
                  </span>
                </p>
                <p className="text-xs text-fg-2">{a.summary}</p>
              </div>
            </div>
            {a.items && (
              <ul className="mt-3 space-y-1.5">
                {a.items.map((item) => (
                  <li key={item.title} className="flex items-center gap-2 rounded-full bg-surface py-1.5 pr-1.5 pl-4">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-ui font-medium">{item.title}</p>
                      <p className="truncate text-xs text-fg-3">{item.meta}</p>
                    </div>
                    {item.score !== undefined && (
                      <span className="tabular flex h-7 items-center rounded-full bg-ink px-2.5 text-xs font-semibold text-ink-fg dark:bg-primary dark:text-primary-fg">
                        {item.score}/10
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
