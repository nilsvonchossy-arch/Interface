'use client';

import { motion } from 'motion/react';
import Link from 'next/link';
import {
  ArrowRight,
  Bot,
  CalendarDays,
  Check,
  CornerDownRight,
  Flag,
  GitCommitHorizontal,
  ListChecks,
  Newspaper,
  Play,
  Sun,
  Target,
} from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Progress } from '@/components/ui/progress';
import { Stat } from '@/components/ui/stat';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { itemEnter, pageEnter } from '@/design/motion';
import { cn } from '@/lib/utils';
import type { HeuteData, HeuteEvent, HeuteTask } from '@/mocks/heute';

export function HeuteView({ data }: { data: HeuteData }) {
  const dueToday = data.tasks.filter((t) => t.bucket === 'heute' || t.bucket === 'ueberfaellig').length;
  return (
    <>
      <PageHeader title="Heute" icon={<Sun />}>
        <Chip tone="warning" title="Frei erfundene Daten bis Phase 2, 3 und 6">
          Beispieldaten
        </Chip>
      </PageHeader>
      <div className="@container flex-1 overflow-y-auto">
        <motion.div variants={pageEnter} className="mx-auto w-full max-w-5xl space-y-5 px-4 py-6 md:px-8 md:py-8">
          <motion.section variants={itemEnter} className="space-y-1.5">
            <p className="text-xs text-fg-3">
              {data.dateLabel} · KW {data.week}
            </p>
            <h2 className="text-3xl font-semibold tracking-tight">{data.greeting}</h2>
            <p className="text-sm text-fg-2">
              {data.events.length} Termine, {dueToday} Aufgaben fällig und {data.agents.length} neue Agentenergebnisse.
            </p>
          </motion.section>

          <motion.div
            variants={itemEnter}
            className="-mx-4 grid snap-x [scrollbar-width:none] auto-cols-[minmax(11rem,1fr)] grid-flow-col gap-3 overflow-x-auto px-4 md:mx-0 md:px-0"
          >
            {data.kpis.map((k) => (
              <Stat key={k.label} label={k.label} value={k.value} hint={k.hint} trend={k.trend} className="snap-start" />
            ))}
          </motion.div>

          <div className="grid gap-5 @3xl:grid-cols-5">
            <motion.div variants={itemEnter} className="space-y-5 @3xl:col-span-3">
              <Top3Card items={data.top3} />
              <TasksCard tasks={data.tasks} />
            </motion.div>
            <motion.div variants={itemEnter} className="@3xl:col-span-2">
              <AgendaCard events={data.events} nowMinutes={data.nowMinutes} />
            </motion.div>
          </div>

          <motion.div variants={itemEnter}>
            <BriefingCard briefing={data.briefing} />
          </motion.div>

          <div className="grid gap-5 @3xl:grid-cols-2">
            <motion.div variants={itemEnter}>
              <FocusCard focus={data.focus} />
            </motion.div>
            <motion.div variants={itemEnter}>
              <AgentsCard agents={data.agents} />
            </motion.div>
          </div>
        </motion.div>
      </div>
    </>
  );
}

function Top3Card({ items }: { items: HeuteData['top3'] }) {
  const [done, setDone] = useState(() => items.map((i) => i.done));
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Flag /> Top 3 für heute
        </CardTitle>
        <CardAction>
          <span className="tabular text-xs text-fg-3">
            {done.filter(Boolean).length}/{items.length}
          </span>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-1 pt-1">
        {items.map((item, i) => (
          <button
            key={item.text}
            type="button"
            onClick={() => setDone((d) => d.map((v, j) => (j === i ? !v : v)))}
            aria-pressed={done[i]}
            className="group flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-surface-2"
          >
            <span className="tabular w-4 text-lg font-semibold text-fg-3">{i + 1}</span>
            <span
              className={cn(
                'flex size-[18px] shrink-0 items-center justify-center rounded-full border border-line-strong transition-colors',
                done[i] && 'border-transparent bg-primary text-primary-fg',
              )}
            >
              {done[i] && <Check className="size-3" strokeWidth={3} />}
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

function TasksCard({ tasks }: { tasks: HeuteTask[] }) {
  const buckets = (['ueberfaellig', 'heute', 'morgen', 'spaeter'] as const)
    .map((b) => ({ bucket: b, items: tasks.filter((t) => t.bucket === b) }))
    .filter((g) => g.items.length > 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <ListChecks /> Fällige Aufgaben
        </CardTitle>
        <CardAction>
          <Button asChild variant="ghost" size="xs">
            <Link href="/todos">
              Alle <ArrowRight />
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3 pt-1">
        {buckets.map(({ bucket, items }) => (
          <div key={bucket}>
            <p className={cn('mb-1 px-2 text-2xs font-medium', bucket === 'ueberfaellig' ? 'text-danger' : 'text-fg-3')}>
              {BUCKET_LABEL[bucket]}
            </p>
            <ul>
              {items.map((t) => (
                <li key={t.text} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-surface-2">
                  <span className="size-[15px] shrink-0 rounded-[4px] border border-line-strong" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-ui">{t.text}</span>
                  {t.priority && (t.priority === 'high' || t.priority === 'highest') && (
                    <span className="text-2xs text-warning">{t.priority === 'highest' ? 'dringend' : 'hoch'}</span>
                  )}
                  <span className="hidden max-w-[11rem] truncate text-xs text-fg-3 @md:inline">{t.note}</span>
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

const KIND_COLOR: Record<HeuteEvent['kind'], string> = {
  uni: 'var(--type-course)',
  projekt: 'var(--type-project)',
  privat: 'var(--type-daily)',
};

function toMinutes(hhmm: string): number {
  const [h = '0', m = '0'] = hhmm.split(':');
  return Number(h) * 60 + Number(m);
}

function AgendaCard({ events, nowMinutes }: { events: HeuteEvent[]; nowMinutes: number }) {
  const nowIndex = events.findIndex((e) => toMinutes(e.end) > nowMinutes);
  const nowLabel = `${String(Math.floor(nowMinutes / 60)).padStart(2, '0')}:${String(nowMinutes % 60).padStart(2, '0')}`;
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>
          <CalendarDays /> Termine
        </CardTitle>
        <CardAction>
          <Button asChild variant="ghost" size="xs">
            <Link href="/kalender">
              Woche <ArrowRight />
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="pt-1">
        <ol className="relative space-y-1">
          {events.map((e, i) => {
            const past = toMinutes(e.end) <= nowMinutes;
            const running = toMinutes(e.start) <= nowMinutes && !past;
            return (
              <li key={e.title}>
                {i === nowIndex && !running && <NowLine label={nowLabel} />}
                <div className={cn('flex gap-3 rounded-lg px-2 py-2', running && 'bg-accent-soft')}>
                  <div className="tabular w-11 shrink-0 text-right text-xs leading-5">
                    <div className={past ? 'text-fg-3' : 'text-fg'}>{e.start}</div>
                    <div className="text-fg-3">{e.end}</div>
                  </div>
                  <span
                    className={cn('w-0.5 shrink-0 rounded-full', past && 'opacity-40')}
                    style={{ background: KIND_COLOR[e.kind] }}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className={cn('text-ui leading-5 font-medium', past && 'font-normal text-fg-2')}>
                      {e.title}
                      {past && <span className="sr-only"> (vorbei)</span>}
                    </p>
                    <p className="text-xs text-fg-3">
                      {running ? 'Läuft gerade' : (e.place ?? (e.kind === 'projekt' ? 'Projekt' : 'Privat'))}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
          {nowIndex === -1 && <NowLine label={nowLabel} />}
        </ol>
      </CardContent>
      <CardFooter>Google Calendar und Uni-Stundenplan folgen in Phase 3</CardFooter>
    </Card>
  );
}

function NowLine({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 px-2 py-1" aria-label={`Jetzt, ${label}`}>
      <span className="tabular w-11 text-right text-2xs font-medium text-accent-fg">{label}</span>
      <span className="size-1.5 rounded-full bg-primary" />
      <span className="h-px flex-1 bg-primary/50" />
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

function BriefingCard({ briefing }: { briefing: HeuteData['briefing'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Newspaper /> Tagesbriefing
        </CardTitle>
        <Chip className="hidden @md:inline-flex">Lagebild · Folge {briefing.episode}</Chip>
        <CardAction>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="secondary" size="sm" aria-label={`Folge ${briefing.episode} abspielen (ab Phase 6)`}>
                <Play className="size-3.5" /> {briefing.duration}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Abspielen kommt mit der Lagebild-Anbindung in Phase 6</TooltipContent>
          </Tooltip>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-3 @3xl:grid-cols-3">
        {briefing.stories.map((s) => (
          <article key={s.headline} className="flex flex-col gap-2 rounded-lg border bg-bg/40 p-3">
            <p className="flex items-center gap-1.5 text-2xs text-fg-3">
              <span className="size-1.5 rounded-full" style={{ background: s.color }} aria-hidden />
              {s.category}
            </p>
            <p className="text-ui leading-snug font-medium">
              <Headline text={s.headline} />
            </p>
            <p className="mt-auto text-xs text-fg-3">
              {s.place} · {s.source}
            </p>
          </article>
        ))}
      </CardContent>
      <CardFooter>Erschienen um {briefing.publishedAt} · Beispielmeldungen, echte kommen in Phase 6 aus dem Lagebild</CardFooter>
    </Card>
  );
}

function FocusCard({ focus }: { focus: HeuteData['focus'] }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>
          <Target /> Fokusprojekt
        </CardTitle>
        <CardAction>
          <Chip tone="success">{focus.status}</Chip>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4 pt-1">
        <div>
          <p className="text-lg font-semibold tracking-tight">{focus.title}</p>
          <p className="mt-1 flex items-center gap-1.5 text-ui text-fg-2">
            <CornerDownRight className="size-3.5 text-fg-3" aria-hidden />
            {focus.nextAction}
            <span className="text-fg-3">· fällig {focus.due}</span>
          </p>
        </div>
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-fg-3">Ziel: {focus.goal}</span>
            <span className="tabular text-fg-2">{focus.progress} %</span>
          </div>
          <Progress value={focus.progress} aria-label={`Fortschritt ${focus.progress} Prozent`} className="h-1.5" />
        </div>
        <ul className="space-y-1.5">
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
        <span className="truncate font-mono text-[11px]">{focus.repo}</span>
        <span className="ml-auto shrink-0">{focus.openIssues} offene Issues</span>
      </CardFooter>
    </Card>
  );
}

function AgentsCard({ agents }: { agents: HeuteData['agents'] }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>
          <Bot /> Neue Agentenergebnisse
        </CardTitle>
        <CardAction>
          <Button asChild variant="ghost" size="xs">
            <Link href="/agenten">
              Agenten <ArrowRight />
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4 pt-1">
        {agents.map((a) => (
          <div key={a.id} className="space-y-2">
            <div className="flex items-start gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border bg-surface-2 text-xs font-semibold text-fg-2">
                {a.name.charAt(0)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-ui font-medium">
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
              <ul className="ml-11 space-y-1">
                {a.items.map((item) => (
                  <li key={item.title} className="flex items-center gap-2 rounded-md border bg-bg/40 px-2.5 py-1.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-ui">{item.title}</p>
                      <p className="truncate text-xs text-fg-3">{item.meta}</p>
                    </div>
                    {item.score !== undefined && (
                      <Chip tone={item.score >= 8 ? 'success' : 'accent'} className="tabular">
                        {item.score}/10
                      </Chip>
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
