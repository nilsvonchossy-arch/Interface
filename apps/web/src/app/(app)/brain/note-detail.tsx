'use client';

import type { NoteDetail, ResolvedLink, Task } from '@cortex/vault';
import { ArrowLeft, ArrowUpRight, CheckSquare, CircleDashed, Link2, Square, SquareMinus, SquareSlash } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatDate, kindLabel, todayIso, typeColor, typeLabel } from '@/lib/format';

interface Props {
  path: string;
  /** Steigt bei jeder Vault-Änderung: dann neu laden (auch Backlinks können sich ändern). */
  revision: number;
  onOpen: (path: string) => void;
  onClose: () => void;
}

export function NoteDetailPanel({ path, revision, onOpen, onClose }: Props) {
  const [note, setNote] = useState<NoteDetail | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    const url = `/api/notes/${path.split('/').map(encodeURIComponent).join('/')}`;
    fetch(url, { signal: ctrl.signal, cache: 'no-store' })
      .then(async (res) => {
        if (res.status === 404) {
          setMissing(true);
          return;
        }
        if (res.ok) {
          setMissing(false);
          setNote((await res.json()) as NoteDetail);
        }
      })
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [path, revision]);

  if (missing) return <p className="p-8 text-sm text-fg-2">Diese Notiz gibt es nicht mehr.</p>;
  if (!note || note.path !== path) return <div className="p-8 text-sm text-fg-3">Lädt …</div>;

  const fmEntries = Object.entries(note.frontmatter).filter(([k]) => k !== 'type' && k !== 'typ' && k !== 'title');
  const bodyLinks = note.outgoing.filter((l) => l.source === 'body');

  return (
    <article className="@container h-full overflow-y-auto" data-testid="note-detail">
      <div className="mx-auto max-w-3xl px-6 py-6 md:px-8">
        <Button variant="ghost" size="sm" className="mb-4 -ml-2 md:hidden" onClick={onClose}>
          <ArrowLeft /> Zurück
        </Button>

        <div className="flex items-center gap-2 text-xs text-fg-2">
          <span className="size-2 rounded-full" style={{ background: typeColor(note.type) }} />
          <span>
            {typeLabel(note.type)}
            {note.kind && <span className="text-fg-3"> · {kindLabel(note.kind)}</span>}
          </span>
          <span className="text-fg-3">·</span>
          <span className="truncate font-mono text-[11px]">{note.path}</span>
        </div>
        <h2 className="mt-2 text-[1.75rem] leading-tight font-semibold tracking-[-0.025em]">{note.title}</h2>
        <p className="mt-1 text-xs text-fg-3">
          {note.words} Wörter · geändert{' '}
          {new Date(note.mtime).toLocaleString('de-AT', { dateStyle: 'medium', timeStyle: 'short' })}
        </p>

        {note.issues.length > 0 && (
          <div className="mt-5 rounded-tile bg-warning/12 px-4 py-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-warning-fg">
              <CircleDashed className="size-3.5" /> Aufräumen
            </p>
            <ul className="mt-1.5 space-y-0.5 text-xs text-fg-2">
              {note.issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          </div>
        )}

        {fmEntries.length > 0 && (
          <Section title="Eigenschaften">
            <dl className="grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-4 gap-y-1.5 text-sm">
              {fmEntries.map(([key, value]) => (
                <div key={key} className="contents">
                  <dt className="font-mono text-xs leading-6 text-fg-3">{key}</dt>
                  <dd className="min-w-0 leading-6">
                    <Value value={value} links={note.outgoing} onOpen={onOpen} />
                  </dd>
                </div>
              ))}
            </dl>
          </Section>
        )}

        {note.tasks.length > 0 && (
          <Section title={`Aufgaben · ${note.openTasks} offen`}>
            <ul className="space-y-1">
              {note.tasks.map((task) => (
                <TaskRow key={task.line} task={task} />
              ))}
            </ul>
          </Section>
        )}

        {(bodyLinks.length > 0 || note.backlinks.length > 0) && (
          <div className="grid gap-6 @xl:grid-cols-2">
            {bodyLinks.length > 0 && (
              <Section title="Verlinkt">
                <LinkList links={bodyLinks} onOpen={onOpen} />
              </Section>
            )}
            {note.backlinks.length > 0 && (
              <Section title="Backlinks">
                <ul className="space-y-1">
                  {note.backlinks.map((b) => (
                    <li key={b.path}>
                      <button
                        type="button"
                        onClick={() => onOpen(b.path)}
                        className="flex items-start gap-1.5 text-left text-sm text-accent-fg hover:underline [&_svg]:mt-0.5 [&_svg]:shrink-0"
                      >
                        <ArrowUpRight className="size-3.5 rotate-180" /> {b.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </div>
        )}

        <Section title="Inhalt">
          {note.body.trim() ? (
            <pre className="font-sans text-sm leading-relaxed whitespace-pre-wrap text-fg/90">{note.body.trim()}</pre>
          ) : (
            <p className="text-sm text-fg-3">Kein Text.</p>
          )}
        </Section>
      </div>
    </article>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h3 className="mb-2.5 text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** Zeigt Frontmatter-Werte; [[Links]] werden anklickbar, wenn die Notiz existiert. */
function Value({ value, links, onOpen }: { value: unknown; links: ResolvedLink[]; onOpen: (p: string) => void }) {
  if (Array.isArray(value)) {
    return (
      <span className="flex flex-wrap gap-1.5">
        {value.map((v, i) => (
          <span key={i} className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs">
            <Value value={v} links={links} onOpen={onOpen} />
          </span>
        ))}
      </span>
    );
  }
  if (typeof value === 'string') {
    const m = /^\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]$/.exec(value.trim());
    if (m) {
      const target = (m[1] ?? '').trim();
      const resolved = links.find((l) => l.target === target)?.resolved;
      const label = m[2]?.trim() || target;
      return resolved ? (
        <button type="button" onClick={() => onOpen(resolved)} className="text-left text-accent-fg hover:underline">
          {label}
        </button>
      ) : (
        <span className="text-fg-2">{label}</span>
      );
    }
    if (/^https?:\/\//.test(value)) {
      return (
        <a href={value} target="_blank" rel="noreferrer" className="break-all text-accent-fg hover:underline">
          {value}
        </a>
      );
    }
    return <span className="break-words">{value}</span>;
  }
  if (value === null || value === undefined) return <span className="text-fg-3">leer</span>;
  if (typeof value === 'object') return <code className="font-mono text-xs">{JSON.stringify(value)}</code>;
  return <span className="tabular-nums">{String(value)}</span>;
}

const PRIORITY_LABEL: Record<NonNullable<Task['priority']>, string> = {
  highest: 'höchste',
  high: 'hoch',
  medium: 'mittel',
  low: 'niedrig',
  lowest: 'niedrigste',
};

function TaskRow({ task }: { task: Task }) {
  const today = todayIso();
  const done = task.status === 'done' || task.status === 'cancelled';
  const overdue = !done && task.due !== undefined && task.due < today;
  const Icon =
    task.status === 'done'
      ? CheckSquare
      : task.status === 'cancelled'
        ? SquareMinus
        : task.status === 'in-progress'
          ? SquareSlash
          : Square;
  return (
    <li className="flex items-start gap-2 text-sm">
      <Icon className={cn('mt-0.5 size-4 shrink-0', done ? 'text-success-fg' : 'text-fg-3')} />
      <span className={cn('min-w-0 flex-1', done && 'text-fg-2 line-through decoration-line-strong')}>{task.text}</span>
      <span className="flex shrink-0 items-center gap-2 text-xs">
        {task.priority && (task.priority === 'high' || task.priority === 'highest') && (
          <span className="text-warning-fg">{PRIORITY_LABEL[task.priority]}</span>
        )}
        {task.tags.map((t) => (
          <span key={t} className="text-fg-3">
            #{t}
          </span>
        ))}
        {task.due && (
          <span className={cn('tabular-nums', overdue ? 'text-danger-fg' : 'text-fg-2')} title={`fällig ${task.due}`}>
            {formatDate(task.due)}
          </span>
        )}
      </span>
    </li>
  );
}

function LinkList({ links, onOpen }: { links: ResolvedLink[]; onOpen: (p: string) => void }) {
  const unique = links.filter((l, i) => links.findIndex((o) => o.target === l.target) === i);
  return (
    <ul className="space-y-1">
      {unique.map((l) => (
        <li key={l.target}>
          {l.resolved ? (
            <button
              type="button"
              onClick={() => onOpen(l.resolved!)}
              className="flex items-start gap-1.5 text-left text-sm text-accent-fg hover:underline [&_svg]:mt-0.5 [&_svg]:shrink-0"
            >
              <Link2 className="size-3.5" /> {l.alias ?? l.target}
            </button>
          ) : (
            <span className="flex items-center gap-1.5 text-sm text-fg-3" title="Noch keine Notiz mit diesem Namen">
              <Link2 className="size-3.5" /> {l.target} <span className="text-[11px]">(fehlt)</span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
