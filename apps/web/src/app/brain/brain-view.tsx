'use client';

import type { NoteSummary, SearchHit, VaultEvent } from '@cortex/vault';
import { Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { NO_TYPE, typeColor, typeLabel } from './format';
import { NoteDetailPanel } from './note-detail';
import { NoteList } from './note-list';

type Connection = 'connecting' | 'live' | 'offline';
const CLEANUP = '__aufraeumen__';

interface Props {
  initialNotes: NoteSummary[];
  vaultName: string;
  isDemo: boolean;
}

export function BrainView({ initialNotes, vaultName, isDemo }: Props) {
  const [notes, setNotes] = useState<NoteSummary[]>(initialNotes);
  const [connection, setConnection] = useState<Connection>('connecting');
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [flash, setFlash] = useState<Record<string, number>>({});
  const [revision, setRevision] = useState(0); // steigt bei jeder Änderung, lädt Suche und Detail neu
  const searchRef = useRef<HTMLInputElement>(null);

  const reloadAll = useCallback(async () => {
    const res = await fetch('/api/notes', { cache: 'no-store' });
    if (res.ok) setNotes(((await res.json()) as { notes: NoteSummary[] }).notes);
  }, []);

  // Live-Verbindung: jede Änderung im Vault kommt per Server-Sent Events.
  useEffect(() => {
    const source = new EventSource('/api/events');
    let first = true;

    source.addEventListener('ready', () => {
      setConnection('live');
      // Nach einer Unterbrechung alles neu laden, falls Ereignisse verpasst wurden.
      if (!first) void reloadAll();
      first = false;
    });
    source.addEventListener('upsert', (msg) => {
      const event = JSON.parse((msg as MessageEvent<string>).data) as Extract<VaultEvent, { kind: 'upsert' }>;
      setNotes((prev) => [event.note, ...prev.filter((n) => n.path !== event.note.path)]);
      setFlash((prev) => ({ ...prev, [event.note.path]: Date.now() }));
      setRevision((r) => r + 1);
    });
    source.addEventListener('remove', (msg) => {
      const event = JSON.parse((msg as MessageEvent<string>).data) as Extract<VaultEvent, { kind: 'remove' }>;
      setNotes((prev) => prev.filter((n) => n.path !== event.path));
      setSelected((cur) => (cur === event.path ? null : cur));
      setRevision((r) => r + 1);
    });
    source.addEventListener('rescan', () => {
      void reloadAll();
      setRevision((r) => r + 1);
    });
    source.onerror = () => setConnection(source.readyState === EventSource.CLOSED ? 'offline' : 'connecting');

    return () => source.close();
  }, [reloadAll]);

  // Aufleuchten nach 2 s wieder entfernen.
  useEffect(() => {
    if (Object.keys(flash).length === 0) return;
    const t = setTimeout(() => {
      const cutoff = Date.now() - 1800;
      setFlash((prev) => Object.fromEntries(Object.entries(prev).filter(([, at]) => at > cutoff)));
    }, 2000);
    return () => clearTimeout(t);
  }, [flash]);

  // Volltextsuche im Index, leicht verzögert.
  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/notes?q=${encodeURIComponent(q)}`, { signal: ctrl.signal, cache: 'no-store' });
        if (res.ok) setHits(((await res.json()) as { hits: SearchHit[] }).hits);
      } catch {
        // abgebrochen
      }
    }, 140);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, revision]);

  // Tastatur: „/“ fokussiert die Suche, Esc schließt Detail bzw. leert die Suche.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (e.key === '/' && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'Escape') {
        if (typing && query) setQuery('');
        else setSelected(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [query]);

  // Ohne Suchbegriff gilt die normale Liste; alte Treffer bleiben bis zur nächsten Antwort stehen.
  const searchHits = query.trim() ? hits : null;

  const counts = useMemo(() => {
    const byType = new Map<string, number>();
    let cleanup = 0;
    let openTasks = 0;
    for (const n of notes) {
      const key = n.type ?? NO_TYPE;
      byType.set(key, (byType.get(key) ?? 0) + 1);
      if (n.issues.length) cleanup++;
      openTasks += n.openTasks;
    }
    const order = ['project', 'goal', 'daily', 'course', 'job', 'agent-report', 'note'];
    const types = [...byType.entries()].sort(
      (a, b) => (order.indexOf(a[0]) + 1 || 99) - (order.indexOf(b[0]) + 1 || 99) || a[0].localeCompare(b[0]),
    );
    return { types, cleanup, openTasks };
  }, [notes]);

  const visible = useMemo(() => {
    const base: (NoteSummary | SearchHit)[] = searchHits ?? notes;
    if (!filter) return base;
    if (filter === CLEANUP) return base.filter((n) => n.issues.length > 0);
    return base.filter((n) => (n.type ?? NO_TYPE) === filter);
  }, [searchHits, notes, filter]);

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b px-4">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-semibold tracking-tight">Cortex</span>
          <span className="text-subtle-foreground">/</span>
          <span className="text-muted-foreground">Brain</span>
        </div>
        {isDemo && (
          <span
            className="rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[11px] font-medium text-warning"
            title="Erfundene Beispieldaten. Eigenen Vault in .env unter VAULT_PATH eintragen."
          >
            Demo-Vault
          </span>
        )}
        <div className="ml-auto flex items-center gap-4 text-xs text-muted-foreground">
          <span className="hidden sm:inline" title="Vault">
            {vaultName}
          </span>
          <span className="hidden sm:inline">
            {notes.length} Notizen · {counts.openTasks} offene Aufgaben
          </span>
          <LiveBadge connection={connection} />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <section
          className={cn(
            'flex min-h-0 w-full flex-col border-r md:w-[420px] lg:w-[480px] md:shrink-0',
            selected && 'hidden md:flex',
          )}
          aria-label="Notizen"
        >
          <div className="space-y-3 border-b p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-subtle-foreground" />
              <Input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Im Vault suchen …"
                aria-label="Im Vault suchen"
                className="h-9 pr-14 pl-8"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-subtle-foreground hover:text-foreground"
                  aria-label="Suche leeren"
                >
                  <X className="size-3.5" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border px-1.5 font-mono text-[10px] text-subtle-foreground">
                  /
                </kbd>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Nach Typ filtern">
              <FilterChip active={filter === null} onClick={() => setFilter(null)} label="Alle" count={notes.length} />
              {counts.types.map(([type, count]) => (
                <FilterChip
                  key={type}
                  active={filter === type}
                  onClick={() => setFilter(filter === type ? null : type)}
                  label={typeLabel(type === NO_TYPE ? null : type)}
                  count={count}
                  color={typeColor(type === NO_TYPE ? null : type)}
                />
              ))}
              {counts.cleanup > 0 && (
                <FilterChip
                  active={filter === CLEANUP}
                  onClick={() => setFilter(filter === CLEANUP ? null : CLEANUP)}
                  label="Aufräumen"
                  count={counts.cleanup}
                  tone="warning"
                />
              )}
            </div>
          </div>
          <NoteList
            notes={visible}
            selected={selected}
            onSelect={setSelected}
            flash={flash}
            searching={searchHits !== null}
            emptyText={searchHits ? `Keine Treffer für „${query.trim()}“` : 'Keine Notizen in dieser Auswahl'}
          />
        </section>

        <section className={cn('min-h-0 min-w-0 flex-1', !selected && 'hidden md:block')} aria-label="Notiz">
          {selected ? (
            <NoteDetailPanel path={selected} revision={revision} onOpen={setSelected} onClose={() => setSelected(null)} />
          ) : (
            <EmptyDetail total={notes.length} cleanup={counts.cleanup} />
          )}
        </section>
      </div>
    </div>
  );
}

function LiveBadge({ connection }: { connection: Connection }) {
  const label = connection === 'live' ? 'Live' : connection === 'connecting' ? 'Verbinde …' : 'Offline';
  return (
    <span className="flex items-center gap-1.5" data-testid="live-status" data-state={connection}>
      <span
        className={cn(
          'size-1.5 rounded-full',
          connection === 'live' && 'cortex-pulse bg-success',
          connection === 'connecting' && 'bg-warning',
          connection === 'offline' && 'bg-destructive',
        )}
      />
      {label}
    </span>
  );
}

function FilterChip(props: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
  color?: string;
  tone?: 'warning';
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      aria-pressed={props.active}
      className={cn(
        'flex h-6 items-center gap-1.5 rounded-md border px-2 text-xs transition-colors',
        props.active ? 'border-primary/40 bg-accent text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
        props.tone === 'warning' && !props.active && 'text-warning',
      )}
    >
      {props.color && <span className="size-1.5 rounded-full" style={{ background: props.color }} />}
      {props.label}
      <span className="tabular-nums text-subtle-foreground">{props.count}</span>
    </button>
  );
}

function EmptyDetail({ total, cleanup }: { total: number; cleanup: number }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 px-8 text-center">
      <p className="text-sm text-muted-foreground">Wähle links eine Notiz.</p>
      <p className="max-w-sm text-xs leading-relaxed text-subtle-foreground">
        {total} Notizen im Index{cleanup ? `, ${cleanup} davon unvollständig („Aufräumen“)` : ''}. Änderungen in Obsidian erscheinen
        hier ohne Neuladen.
      </p>
    </div>
  );
}
