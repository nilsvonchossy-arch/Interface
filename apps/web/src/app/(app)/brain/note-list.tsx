'use client';

import type { NoteSummary, SearchHit } from '@cortex/vault';
import { CircleDashed } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { cn } from '@/lib/utils';
import { relativeTime, snippetParts, typeColor, typeLabel } from '@/lib/format';

interface Props {
  notes: (NoteSummary | SearchHit)[];
  selected: string | null;
  onSelect: (path: string) => void;
  flash: Record<string, number>;
  searching: boolean;
  emptyText: string;
}

// Uhr für „vor 5 Minuten“. Auf dem Server null, damit Server- und Browser-HTML übereinstimmen.
let clock = Date.now();
function subscribeClock(onChange: () => void) {
  const t = setInterval(() => {
    clock = Date.now();
    onChange();
  }, 30_000);
  return () => clearInterval(t);
}
function useNow(): number | null {
  return useSyncExternalStore(
    subscribeClock,
    () => clock,
    () => null,
  );
}

// Große Vaults: erst 60 Einträge, weitere beim Scrollen (je 120). Spart beim Laden Rechenzeit (Lighthouse TBT).
const FIRST = 60;
const STEP = 120;

export function NoteList({ notes, selected, onSelect, flash, searching, emptyText }: Props) {
  const now = useNow();
  const [limit, setLimit] = useState(FIRST);
  const sentinel = useRef<HTMLLIElement>(null);
  // Die ausgewählte Notiz bleibt sichtbar, auch wenn sie weit unten steht.
  const selectedIndex = selected ? notes.findIndex((n) => n.path === selected) : -1;
  const shown = notes.slice(0, Math.max(limit, selectedIndex + 1));
  const more = shown.length < notes.length;

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !more) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setLimit((l) => l + STEP);
      },
      { rootMargin: '400px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [more, shown.length]);

  if (notes.length === 0) {
    return <p className="px-4 py-10 text-center text-sm text-fg-3">{emptyText}</p>;
  }

  return (
    <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-3" data-testid="note-list">
      {shown.map((note) => {
        const snippet = 'snippet' in note ? note.snippet : null;
        return (
          <li key={note.path}>
            <button
              type="button"
              onClick={() => onSelect(note.path)}
              data-path={note.path}
              aria-current={selected === note.path ? 'true' : undefined}
              className={cn(
                'block w-full rounded-tile px-3 py-2.5 text-left transition-colors duration-150 hover:bg-surface-2',
                selected === note.path && 'bg-accent-soft hover:bg-accent-soft',
                flash[note.path] && 'cortex-flash',
              )}
            >
              <div className="flex items-center gap-2">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: typeColor(note.type) }}
                  title={typeLabel(note.type)}
                />
                <span className="truncate text-sm font-medium">{note.title}</span>
                {note.issues.length > 0 && (
                  <span
                    className="ml-auto flex shrink-0 items-center gap-1 text-[11px] text-warning-fg"
                    title={note.issues.join('\n')}
                  >
                    <CircleDashed className="size-3" />
                    Aufräumen
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-2 pl-4 text-xs text-fg-2">
                <span className="truncate">{note.folder || 'Vault'}</span>
                {now !== null && (
                  <>
                    <span className="text-fg-3">·</span>
                    <span className="shrink-0">{relativeTime(note.mtime, now)}</span>
                  </>
                )}
                {note.openTasks > 0 && (
                  <>
                    <span className="text-fg-3">·</span>
                    <span className="shrink-0 tabular-nums">
                      {note.openTasks} {note.openTasks === 1 ? 'Aufgabe' : 'Aufgaben'}
                    </span>
                  </>
                )}
                {note.tags.length > 0 && (
                  <span className="ml-auto hidden shrink-0 gap-1.5 truncate text-fg-3 sm:flex">
                    {note.tags.slice(0, 2).map((t) => (
                      <span key={t}>#{t}</span>
                    ))}
                  </span>
                )}
              </div>
              {searching && snippet && (
                <p className="mt-1.5 line-clamp-2 pl-4 text-xs leading-relaxed text-fg-2">
                  {snippetParts(snippet).map((part, i) =>
                    part.hit ? (
                      <mark key={i} className="rounded-sm bg-accent-soft px-0.5 text-fg">
                        {part.text}
                      </mark>
                    ) : (
                      <span key={i}>{part.text}</span>
                    ),
                  )}
                </p>
              )}
            </button>
          </li>
        );
      })}
      {more && (
        <li ref={sentinel} className="px-3 py-3 text-center text-xs text-fg-3">
          {notes.length - shown.length} weitere …
        </li>
      )}
    </ul>
  );
}
