'use client';

import type { GoalNoteView, GoalSection, GoalsFile, Question } from '@cortex/vault';
import { ArrowUpRight, FileText, Target } from 'lucide-react';
import Link from 'next/link';
import { Nachfragen } from '@/components/questions/nachfragen';
import { PageHeader, PageScroll } from '@/components/shell/page-header';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Progress } from '@/components/ui/progress';
import { brainHref } from '@/lib/format';
import { useVaultData } from '@/lib/use-vault-data';

type Data = { file: GoalsFile | null; notes: GoalNoteView[] };

const HORIZON_LABEL: Record<string, string> = { quarter: 'Quartal', year: 'Jahr', life: 'Leben' };
// Reihenfolge: das Nächstliegende zuerst, die Vision am Ende.
const SECTION_ORDER: (GoalSection['horizon'] | 'other')[] = ['quarter', 'semester', 'year', 'years', 'vision', 'other'];

export function GoalsView({
  initial,
  initialQuestions,
  goalsPath,
  isDemo,
}: {
  initial: Data;
  initialQuestions: Question[];
  goalsPath: string;
  isDemo: boolean;
}) {
  const { data } = useVaultData<Data>('/api/views/goals', initial);
  const { file, notes } = data;
  const sections = file
    ? [...file.sections].sort((a, b) => SECTION_ORDER.indexOf(a.horizon ?? 'other') - SECTION_ORDER.indexOf(b.horizon ?? 'other'))
    : [];
  const filled = (file?.filled ?? 0) + notes.length;
  let index = 0;

  return (
    <PageScroll className="space-y-5">
      <PageHeader
        title="Ziele"
        subtitle={filled ? `${filled} Ziele` : 'Zielbaum mit Fortschritt, verknüpften Projekten und Todos'}
      >
        {isDemo && <Chip tone="warning">Demo-Vault</Chip>}
      </PageHeader>

      <Nachfragen screen="/ziele" initial={initialQuestions} />

      {file && file.filled === 0 && (
        <Card index={index++}>
          <EmptyState icon={<FileText />} title="Deine Ziele-Datei ist noch leer">
            <p>
              Cortex liest <code className="font-mono text-fg-2">{file.path}</code>. Dort stehen schon die Abschnitte{' '}
              {file.sections.map((s) => s.heading).join(', ')}. Füll sie in Obsidian aus, dann erscheinen deine Ziele hier ohne
              Neuladen.
            </p>
            <Link href={brainHref(file.path)} className="mt-3 inline-flex items-center gap-1 text-accent-fg hover:underline">
              Ziele-Datei öffnen <ArrowUpRight className="size-3" />
            </Link>
          </EmptyState>
        </Card>
      )}

      {!file && notes.length === 0 && (
        <Card index={index++}>
          <EmptyState icon={<Target />} title="Noch keine Ziele">
            Lege <code className="font-mono">{goalsPath}</code> mit Abschnitten wie „Dieses Quartal“ an oder Notizen mit{' '}
            <code className="font-mono">type: goal</code>.
          </EmptyState>
        </Card>
      )}

      {file && file.filled > 0 && (
        <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-2">
          {sections
            .filter((s) => s.items.length > 0)
            .map((s) => (
              <Card key={s.heading} index={index++} aria-label={s.heading}>
                <CardHeader>
                  <CardTitle>{s.heading}</CardTitle>
                  <CardAction>
                    <span className="tabular text-xs text-fg-3">{s.items.length}</span>
                  </CardAction>
                </CardHeader>
                <CardContent className="space-y-2 pt-2 pb-5">
                  {s.items.map((item) => (
                    <div key={item.text} className="rounded-tile bg-surface-2 px-4 py-3">
                      <p className="text-sm">{item.text}</p>
                      {item.details && (
                        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
                          {Object.entries(item.details).map(([k, v]) => (
                            <div key={k} className="contents">
                              <dt className="text-fg-3">{k}</dt>
                              <dd className="text-fg-2">{v}</dd>
                            </div>
                          ))}
                        </dl>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          <Card index={index++} className="justify-center">
            <CardContent className="py-5 text-xs text-fg-3">
              Aus{' '}
              <Link href={brainHref(file.path)} className="text-accent-fg underline underline-offset-2">
                {file.path}
              </Link>
              . Änderungen in Obsidian erscheinen hier ohne Neuladen.
            </CardContent>
          </Card>
        </div>
      )}

      {notes.length > 0 && (
        <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-2" data-testid="goal-notes">
          {notes.map((g) => (
            <Card key={g.path} index={index++} aria-label={g.title}>
              <CardHeader>
                <CardTitle className="leading-snug">
                  <Link href={brainHref(g.path)} className="hover:text-accent-fg">
                    {g.title}
                  </Link>
                </CardTitle>
                <CardAction>{g.horizon && <Chip>{HORIZON_LABEL[g.horizon] ?? g.horizon}</Chip>}</CardAction>
              </CardHeader>
              <CardContent className="space-y-3 pt-2 pb-5">
                {g.progress !== null ? (
                  <div className="flex items-center gap-3">
                    <Progress value={g.progress} aria-label={`Fortschritt ${g.title}`} />
                    <span className="tabular w-10 shrink-0 text-right text-sm font-medium">{g.progress} %</span>
                  </div>
                ) : (
                  <p className="text-xs text-fg-3">Kein Fortschritt angegeben</p>
                )}
                {g.projects.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {g.projects.map((p) => (
                      <Chip key={p}>{p}</Chip>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageScroll>
  );
}
