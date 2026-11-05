'use client';

import type { CourseView, Question } from '@cortex/vault';
import { ArrowUpRight, CalendarClock, CircleDashed, GraduationCap } from 'lucide-react';
import Link from 'next/link';
import { Nachfragen } from '@/components/questions/nachfragen';
import { PageHeader, PageScroll } from '@/components/shell/page-header';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, Chip } from '@/components/ui/chip';
import { CountUp } from '@/components/ui/count-up';
import { EmptyState } from '@/components/ui/empty-state';
import { Stat } from '@/components/ui/stat';
import { brainHref, daysUntil, formatDay, relativeDay, todayIso } from '@/lib/format';
import { useVaultData } from '@/lib/use-vault-data';
import { cn } from '@/lib/utils';

const fmtNumber = new Intl.NumberFormat('de-AT', { maximumFractionDigits: 1 });

export function UniView({
  initialCourses,
  initialQuestions,
  isDemo,
}: {
  initialCourses: CourseView[];
  initialQuestions: Question[];
  isDemo: boolean;
}) {
  const { data } = useVaultData<{ courses: CourseView[] }>('/api/views/courses', { courses: initialCourses });
  const courses = data.courses;
  const today = todayIso();

  const upcoming = courses
    .flatMap((c) => c.dates.map((d) => ({ ...d, course: c })))
    .filter((d) => d.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const ects = courses.reduce((sum, c) => sum + (c.ects ?? 0), 0);
  const withoutEcts = courses.filter((c) => c.ects === null).length;
  const next = upcoming[0];

  return (
    <PageScroll className="space-y-5">
      <PageHeader
        title="Uni"
        subtitle={courses.length ? `${courses.length} Kurse · ${upcoming.length} anstehende Termine` : 'Kurse, Noten und Abgaben'}
      >
        {isDemo && <Chip tone="warning">Demo-Vault</Chip>}
      </PageHeader>

      <Nachfragen screen="/uni" initial={initialQuestions} />

      {courses.length === 0 ? (
        <Card index={0}>
          <EmptyState icon={<GraduationCap />} title="Noch keine Kurse">
            Notizen mit <code className="font-mono">typ: kurs</code>, <code className="font-mono">type: kursuebersicht</code> oder{' '}
            <code className="font-mono">type: course</code> erscheinen hier.
          </EmptyState>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 @2xl:grid-cols-3">
            <Stat
              index={0}
              icon={<GraduationCap />}
              label="Kurse"
              value={<CountUp value={courses.length} />}
              hint={courses[0]?.semester ?? undefined}
            />
            <Stat
              index={1}
              icon={<CircleDashed />}
              label="ECTS"
              value={<CountUp value={ects} />}
              hint={withoutEcts ? `${withoutEcts} ${withoutEcts === 1 ? 'Kurs' : 'Kurse'} ohne Angabe` : 'aus allen Kursen'}
            />
            <Stat
              index={2}
              icon={<CalendarClock />}
              label="Nächster Termin"
              value={next ? <span className="text-[2rem]">{formatDay(next.date, today)}</span> : '–'}
              hint={
                next ? `${next.label} · ${next.course.title.split(' – ')[0]} · ${relativeDay(next.date, today)}` : 'keine Termine'
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-5 @4xl:grid-cols-5">
            <div className="space-y-5 @4xl:col-span-3">
              {courses.map((c, i) => (
                <CourseCard key={c.path} course={c} today={today} index={3 + i} />
              ))}
            </div>
            <Card index={3 + courses.length} className="@4xl:col-span-2 @4xl:self-start">
              <CardHeader>
                <CardTitle>
                  <CalendarClock /> Anstehend
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-2 pb-5">
                {upcoming.length === 0 ? (
                  <p className="text-sm text-fg-3">Keine Termine mit Datum.</p>
                ) : (
                  <ol className="space-y-1" data-testid="uni-upcoming">
                    {upcoming.slice(0, 12).map((d) => {
                      const n = daysUntil(d.date, today);
                      return (
                        <li
                          key={`${d.course.path}:${d.key}:${d.date}`}
                          className="flex items-start gap-3 rounded-tile px-3 py-2 hover:bg-surface-2"
                        >
                          <span
                            className={cn(
                              'tabular w-14 shrink-0 text-xs leading-5 font-medium',
                              n <= 3 ? 'text-danger-fg' : n <= 7 ? 'text-warning-fg' : 'text-fg-2',
                            )}
                          >
                            {formatDay(d.date, today)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm leading-5">{d.label}</span>
                            <span className="block truncate text-xs text-fg-3">{d.course.title}</span>
                          </span>
                          <span className="shrink-0 text-xs leading-5 text-fg-3">{relativeDay(d.date, today)}</span>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </PageScroll>
  );
}

function CourseCard({ course: c, today, index }: { course: CourseView; today: string; index: number }) {
  const future = c.dates.filter((d) => d.date >= today);
  const past = c.dates.length - future.length;
  return (
    <Card index={index} aria-label={c.title} data-path={c.path}>
      <CardHeader className="items-start">
        <div className="min-w-0 flex-1">
          <CardTitle className="leading-snug">
            <Link href={brainHref(c.path)} className="hover:text-accent-fg">
              {c.title}
            </Link>
          </CardTitle>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-fg-3">
            {c.code && <span>LV {c.code}</span>}
            {c.semester && <span>{c.semester}</span>}
          </p>
        </div>
        <CardAction className="pt-0.5">
          {c.ects !== null && <Badge>{fmtNumber.format(c.ects)} ECTS</Badge>}
          {c.grade && <Chip tone="accent">Note {c.grade}</Chip>}
        </CardAction>
      </CardHeader>
      <CardContent className="pt-3 pb-5">
        {future.length === 0 ? (
          <p className="text-sm text-fg-3">
            {c.dates.length ? 'Alle Termine liegen hinter dir.' : 'Keine Termine im Frontmatter.'}
          </p>
        ) : (
          <ul className="grid gap-2 @lg:grid-cols-2">
            {future.slice(0, 6).map((d) => (
              <li key={`${d.key}:${d.date}`} className="rounded-tile bg-surface-2 px-4 py-2.5">
                <p className="text-sm">{d.label}</p>
                <p className="tabular text-xs text-fg-2">
                  {formatDay(d.date, today)} · {relativeDay(d.date, today)}
                </p>
              </li>
            ))}
          </ul>
        )}
        {c.results.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Ergebnisse" data-testid="course-results">
            {c.results.map((r) => (
              <li key={r.label}>
                <Chip tone="success">
                  {r.label} · {r.result}
                </Chip>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-3">
          {past > 0 && <span>{past} vergangene Termine</span>}
          {c.openTasks.length > 0 && <span>{c.openTasks.length} offene Aufgaben in der Notiz</span>}
          {c.issues.length > 0 && (
            <span className="flex items-center gap-1 text-warning-fg" title={c.issues.join('\n')}>
              <CircleDashed className="size-3" aria-hidden /> {c.issues.length} Felder fehlen
            </span>
          )}
          <Link href={brainHref(c.path)} className="ml-auto flex items-center gap-0.5 hover:text-accent-fg">
            Notiz öffnen <ArrowUpRight className="size-3" aria-hidden />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
