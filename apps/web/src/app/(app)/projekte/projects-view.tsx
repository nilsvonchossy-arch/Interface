'use client';

import type { ProjectStatus, ProjectView } from '@cortex/vault';
import { CircleDashed, CornerDownRight, FolderKanban, GitBranch } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { PageHeader, PageScroll } from '@/components/shell/page-header';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { PillTabs } from '@/components/ui/pill-tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { brainHref, daysUntil, formatDay, relativeDay, todayIso } from '@/lib/format';
import { useVaultData } from '@/lib/use-vault-data';
import { cn } from '@/lib/utils';

const COLUMNS: { status: ProjectStatus | null; label: string; dot: string }[] = [
  { status: 'active', label: 'Aktiv', dot: 'var(--type-daily)' },
  { status: 'idea', label: 'Idee', dot: 'var(--type-project)' },
  { status: 'paused', label: 'Pausiert', dot: 'var(--type-job)' },
  { status: 'done', label: 'Fertig', dot: 'var(--type-note)' },
  { status: null, label: 'Ohne Status', dot: 'var(--type-none)' },
];

type Mode = 'board' | 'liste';

export function ProjectsView({ initialProjects, isDemo }: { initialProjects: ProjectView[]; isDemo: boolean }) {
  const { data } = useVaultData<{ projects: ProjectView[] }>('/api/views/projects', { projects: initialProjects });
  const [mode, setMode] = useState<Mode>('board');
  const projects = data.projects;
  const active = projects.filter((p) => p.status === 'active').length;
  const columns = COLUMNS.map((c) => ({ ...c, items: projects.filter((p) => p.status === c.status) })).filter(
    (c) => c.items.length > 0 || c.status !== null,
  );

  return (
    <PageScroll>
      <PageHeader title="Projekte" subtitle={`${projects.length} Projekte · ${active} aktiv`}>
        {isDemo && <Chip tone="warning">Demo-Vault</Chip>}
        <PillTabs
          label="Ansicht"
          value={mode}
          onChange={(v) => setMode(v as Mode)}
          options={[
            { value: 'board', label: 'Board' },
            { value: 'liste', label: 'Liste' },
          ]}
        />
      </PageHeader>

      {projects.length === 0 ? (
        <Card index={0}>
          <EmptyState icon={<FolderKanban />} title="Noch keine Projekte">
            Notizen mit <code className="font-mono">typ: projekt</code> oder <code className="font-mono">type: project</code>{' '}
            erscheinen hier.
          </EmptyState>
        </Card>
      ) : mode === 'board' ? (
        <div className="grid grid-cols-1 gap-5 @2xl:grid-cols-2 @5xl:grid-cols-4" data-testid="project-board">
          {columns.map((col, i) => (
            <Card key={col.label} index={i} aria-label={col.label} className="min-h-40">
              <CardHeader>
                <CardTitle>
                  <span aria-hidden className="size-2 rounded-full" style={{ background: col.dot }} />
                  {col.label}
                </CardTitle>
                <CardAction>
                  <span className="tabular text-xs text-fg-3">{col.items.length}</span>
                </CardAction>
              </CardHeader>
              <CardContent className="space-y-2 pt-2 pb-5">
                {col.items.length === 0 ? (
                  <p className="rounded-tile bg-surface-2 px-4 py-3 text-xs text-fg-3">Keine Projekte</p>
                ) : (
                  col.items.map((p) => <ProjectTile key={p.path} project={p} />)
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card index={0}>
          <CardContent className="px-2 py-2">
            <ProjectTable projects={projects} />
          </CardContent>
        </Card>
      )}
    </PageScroll>
  );
}

function DueLabel({ due }: { due: string }) {
  const today = todayIso();
  const n = daysUntil(due, today);
  return (
    <span className={cn('tabular-nums', n < 0 ? 'text-danger-fg' : n <= 3 ? 'text-warning-fg' : 'text-fg-2')}>
      {formatDay(due, today)} · {relativeDay(due, today)}
    </span>
  );
}

/** „P0003 – AI lernen“ → „AI lernen“, wenn die ID ohnehin als Badge daneben steht. */
function shortTitle(p: ProjectView): string {
  if (!p.id) return p.title;
  const rest = p.title.replace(new RegExp(`^${p.id}\\s*[–—:-]\\s*`), '');
  return rest || p.title;
}

function ProjectTile({ project: p }: { project: ProjectView }) {
  return (
    <Link
      href={brainHref(p.path)}
      data-path={p.path}
      className="block rounded-tile bg-surface-2 px-4 py-3 transition-[background-color,scale] duration-150 hover:bg-line active:scale-[0.99]"
    >
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 text-sm leading-snug font-medium">{shortTitle(p)}</p>
        {p.id && <Badge className="shrink-0">{p.id}</Badge>}
      </div>
      {p.next ? (
        <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-fg-2">
          <CornerDownRight className="mt-0.5 size-3 shrink-0 text-fg-3" aria-hidden />
          <span className="line-clamp-2">{p.next.text}</span>
        </p>
      ) : (
        <p className="mt-2 text-xs text-fg-3">Kein nächster Schritt</p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-3">
        {p.due && <DueLabel due={p.due} />}
        {p.openTasks > 0 && (
          <span className="tabular-nums">
            {p.openTasks} {p.openTasks === 1 ? 'Aufgabe' : 'Aufgaben'}
          </span>
        )}
        {p.repo && (
          <span className="flex items-center gap-1">
            <GitBranch className="size-3" aria-hidden />
            {p.repo.split('/')[1]}
          </span>
        )}
        {p.issues.length > 0 && (
          <span className="flex items-center gap-1 text-warning-fg" title={p.issues.join('\n')}>
            <CircleDashed className="size-3" aria-hidden /> Aufräumen
          </span>
        )}
      </div>
    </Link>
  );
}

const STATUS_LABEL: Record<ProjectStatus, string> = { active: 'Aktiv', idea: 'Idee', paused: 'Pausiert', done: 'Fertig' };

function ProjectTable({ projects }: { projects: ProjectView[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Projekt</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="hidden @3xl:table-cell">Nächster Schritt</TableHead>
          <TableHead>Frist</TableHead>
          <TableHead className="text-right">Offen</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {projects.map((p) => (
          <TableRow key={p.path}>
            <TableCell className="max-w-[18rem]">
              <Link href={brainHref(p.path)} className="font-medium hover:text-accent-fg">
                {shortTitle(p)}
              </Link>
              {p.id && <span className="ml-2 font-mono text-[11px] text-fg-3">{p.id}</span>}
            </TableCell>
            <TableCell>
              <Chip title={p.statusText ?? undefined}>{p.status ? STATUS_LABEL[p.status] : (p.statusText ?? '–')}</Chip>
            </TableCell>
            <TableCell className="hidden max-w-[22rem] truncate text-fg-2 @3xl:table-cell">{p.next?.text ?? '–'}</TableCell>
            <TableCell className="text-xs whitespace-nowrap">{p.due ? <DueLabel due={p.due} /> : '–'}</TableCell>
            <TableCell className="tabular text-right">{p.openTasks}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
