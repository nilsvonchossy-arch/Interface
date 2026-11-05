'use client';

import type { Question, TaskRow } from '@cortex/vault';
import { ArrowUpRight, CircleCheck, Hourglass, ListChecks, TriangleAlert, Undo2, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Nachfragen } from '@/components/questions/nachfragen';
import { PageHeader, PageScroll } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckButton } from '@/components/ui/check-button';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { PillTabs } from '@/components/ui/pill-tabs';
import { brainHref, daysUntil, formatDay, plainLinks, relativeDay, todayIso } from '@/lib/format';
import { taskKey, toggleTask } from '@/lib/task-actions';
import { useVaultData } from '@/lib/use-vault-data';
import { cn } from '@/lib/utils';

type Tab = 'open' | 'done';
type Source = 'all' | 'table' | 'checkbox';
type Notice = { kind: 'done'; task: TaskRow; before: TaskRow; done: boolean } | { kind: 'error'; message: string };

const OPEN = new Set(['open', 'in-progress']);
const GROUP_LIMIT = 25;

interface Group {
  id: string;
  title: string;
  tone?: 'danger';
  items: TaskRow[];
}

function groupOpen(tasks: TaskRow[], today: string): Group[] {
  const groups: Group[] = [
    { id: 'ueberfaellig', title: 'Überfällig', tone: 'danger', items: [] },
    { id: 'heute', title: 'Heute', items: [] },
    { id: 'woche', title: 'Nächste 7 Tage', items: [] },
    { id: 'spaeter', title: 'Später', items: [] },
    { id: 'ohne', title: 'Ohne Frist', items: [] },
  ];
  const [overdue, now, week, later, none] = groups as [Group, Group, Group, Group, Group];
  for (const t of tasks) {
    if (!t.due) none.items.push(t);
    else {
      const n = daysUntil(t.due, today);
      (n < 0 ? overdue : n === 0 ? now : n <= 7 ? week : later).items.push(t);
    }
  }
  return groups.filter((g) => g.items.length > 0);
}

export function TodosView({
  initialTasks,
  initialQuestions,
  isDemo,
}: {
  initialTasks: TaskRow[];
  initialQuestions: Question[];
  isDemo: boolean;
}) {
  const { data, reload, setData } = useVaultData<{ tasks: TaskRow[] }>('/api/tasks?status=all', { tasks: initialTasks });
  const [tab, setTab] = useState<Tab>('open');
  const [source, setSource] = useState<Source>('all');
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  // Lange Gruppen zuerst gekürzt (spart Rechenzeit beim Laden großer Aufgabenlisten).
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const today = todayIso();

  // Hinweis nach 8 s ausblenden
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), notice.kind === 'error' ? 10_000 : 8_000);
    return () => clearTimeout(t);
  }, [notice]);

  const bySource = useMemo(
    () => data.tasks.filter((t) => source === 'all' || (t.source ?? 'checkbox') === source),
    [data.tasks, source],
  );
  const open = useMemo(() => bySource.filter((t) => OPEN.has(t.status)), [bySource]);
  const done = useMemo(() => bySource.filter((t) => t.status === 'done' || t.status === 'cancelled').reverse(), [bySource]);
  const overdue = open.filter((t) => t.due && t.due < today).length;
  const dueToday = open.filter((t) => t.due === today).length;
  const hasTable = data.tasks.some((t) => t.source === 'table');

  const replace = (before: TaskRow, after: Partial<TaskRow>) =>
    setData({ tasks: data.tasks.map((x) => (taskKey(x) === taskKey(before) ? { ...x, ...after } : x)) });

  async function onToggle(task: TaskRow) {
    const makeDone = task.status !== 'done';
    const key = taskKey(task);
    setPending((p) => ({ ...p, [key]: true }));
    try {
      const res = await toggleTask(task, makeDone);
      const after = { ...task, ...(res.task ?? {}) };
      replace(task, after);
      setNotice({ kind: 'done', task: after, before: task, done: makeDone });
    } catch (err) {
      setNotice({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
      void reload();
    } finally {
      setPending((p) => ({ ...p, [key]: false }));
    }
  }

  async function onUndo(n: Extract<Notice, { kind: 'done' }>) {
    setNotice(null);
    try {
      const res = await toggleTask(n.task, !n.done, n.before.statusText);
      replace(n.task, { ...n.task, ...(res.task ?? {}) });
    } catch (err) {
      setNotice({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
      void reload();
    }
  }

  const groups = tab === 'open' ? groupOpen(open, today) : [{ id: 'erledigt', title: 'Erledigt', items: done.slice(0, 200) }];

  return (
    <PageScroll className="max-w-[60rem]">
      <PageHeader
        title="Todos"
        subtitle={
          <>
            {open.length} offen
            {overdue > 0 && <span className="text-danger-fg"> · {overdue} überfällig</span>}
            {dueToday > 0 && <> · {dueToday} heute fällig</>}
          </>
        }
      >
        {isDemo && <Chip tone="warning">Demo-Vault</Chip>}
        <PillTabs
          label="Offen oder erledigt"
          value={tab}
          onChange={(v) => setTab(v as Tab)}
          options={[
            { value: 'open', label: 'Offen', count: open.length },
            { value: 'done', label: 'Erledigt', count: done.length },
          ]}
        />
      </PageHeader>

      <div className="mb-5">
        <Nachfragen screen="/todos" initial={initialQuestions} />
      </div>

      {hasTable && (
        <div className="mb-5">
          <PillTabs
            label="Herkunft"
            value={source}
            onChange={(v) => setSource(v as Source)}
            options={[
              { value: 'all', label: 'Alle' },
              { value: 'table', label: 'Aufgabenliste' },
              { value: 'checkbox', label: 'In Notizen' },
            ]}
          />
        </div>
      )}

      {notice && <NoticeBar notice={notice} onUndo={onUndo} onClose={() => setNotice(null)} />}

      {groups.length === 0 ? (
        <Card index={0}>
          <EmptyState icon={<ListChecks />} title={tab === 'open' ? 'Nichts offen' : 'Noch nichts erledigt'}>
            {tab === 'open' ? 'Alle Aufgaben aus dem Vault sind erledigt.' : 'Abgehakte Aufgaben erscheinen hier.'}
          </EmptyState>
        </Card>
      ) : (
        <div className="space-y-5">
          {groups.map((g, i) => (
            <Card key={g.id} index={i} aria-label={g.title}>
              <CardHeader>
                <CardTitle className={cn(g.tone === 'danger' && 'text-danger-fg')}>
                  {g.tone === 'danger' && <TriangleAlert className="text-danger-fg!" />}
                  {g.title}
                </CardTitle>
                <CardAction>
                  <span className="tabular text-xs text-fg-3">{g.items.length}</span>
                </CardAction>
              </CardHeader>
              <CardContent className="pt-1 pb-4">
                <ul className="-mx-3 space-y-0.5" data-testid={`todo-group-${g.id}`}>
                  {(expanded[g.id] ? g.items : g.items.slice(0, GROUP_LIMIT)).map((t) => (
                    <TodoItem key={taskKey(t)} task={t} today={today} pending={!!pending[taskKey(t)]} onToggle={onToggle} />
                  ))}
                </ul>
                {!expanded[g.id] && g.items.length > GROUP_LIMIT && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-1 -ml-3"
                    onClick={() => setExpanded((e) => ({ ...e, [g.id]: true }))}
                  >
                    Alle {g.items.length} anzeigen
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageScroll>
  );
}

function TodoItem({
  task,
  today,
  pending,
  onToggle,
}: {
  task: TaskRow;
  today: string;
  pending: boolean;
  onToggle: (t: TaskRow) => void;
}) {
  const done = task.status === 'done';
  const cancelled = task.status === 'cancelled';
  const overdue = !done && !!task.due && task.due < today;
  return (
    <li
      className="flex items-start gap-3 rounded-tile px-3 py-2.5 transition-colors duration-150 hover:bg-surface-2"
      data-task={taskKey(task)}
    >
      <CheckButton
        checked={done}
        partial={task.status === 'in-progress'}
        pending={pending}
        disabled={cancelled}
        label={`${plainLinks(task.text)} ${done ? 'wieder öffnen' : 'erledigt'}`}
        onClick={() => onToggle(task)}
        className="mt-px"
      />
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm leading-6', (done || cancelled) && 'text-fg-3 line-through decoration-line-strong')}>
          {plainLinks(task.text)}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-2">
          {task.id && <span className="font-mono text-[11px] text-fg-3">{task.id}</span>}
          {task.status === 'in-progress' && (
            <span className="text-accent-fg" title={task.statusText}>
              in Arbeit
            </span>
          )}
          {task.due ? (
            <span className={cn('tabular-nums', overdue ? 'text-danger-fg' : 'text-fg-2')} title={task.dueText ?? task.due}>
              {formatDay(task.due, today)} · {relativeDay(task.due, today)}
            </span>
          ) : (
            task.dueText && <span className="text-fg-3">{task.dueText}</span>
          )}
          {task.area && <span className="truncate text-fg-3">{task.area}</span>}
          {task.waitingFor && (
            <span className="flex items-center gap-1 text-fg-3">
              <Hourglass className="size-3" aria-hidden /> wartet auf {task.waitingFor}
            </span>
          )}
          {/* Tabellen-Aufgaben stehen alle in derselben Liste: dort nur ein kleiner Link statt des Titels. */}
          <Link
            href={brainHref(task.path)}
            className="flex items-center gap-0.5 text-fg-3 hover:text-accent-fg"
            {...(task.source === 'table' ? { 'aria-label': `In ${task.noteTitle} öffnen`, title: task.noteTitle } : {})}
          >
            {task.source !== 'table' && task.noteTitle}
            <ArrowUpRight className="size-3" aria-hidden />
          </Link>
        </div>
      </div>
    </li>
  );
}

function NoticeBar({
  notice,
  onUndo,
  onClose,
}: {
  notice: Notice;
  onUndo: (n: Extract<Notice, { kind: 'done' }>) => void;
  onClose: () => void;
}) {
  return (
    <div
      role="status"
      className={cn(
        'mb-5 flex items-center gap-3 rounded-full py-1.5 pr-1.5 pl-4 text-sm',
        notice.kind === 'error'
          ? 'bg-pink-soft text-danger-fg dark:bg-danger/15'
          : 'bg-ink text-ink-fg dark:bg-surface-2 dark:text-fg',
      )}
    >
      {notice.kind === 'error' ? (
        <>
          <TriangleAlert className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">{notice.message}</span>
        </>
      ) : (
        <>
          <CircleCheck className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">
            „{plainLinks(notice.task.text)}“ {notice.done ? 'erledigt' : 'wieder offen'} · in der Notiz gespeichert
          </span>
          <Button size="xs" variant="secondary" onClick={() => onUndo(notice)}>
            <Undo2 /> Rückgängig
          </Button>
        </>
      )}
      <Button
        size="icon-xs"
        variant="ghost"
        onClick={onClose}
        aria-label="Hinweis schließen"
        className="text-current hover:bg-white/10"
      >
        <X />
      </Button>
    </div>
  );
}
