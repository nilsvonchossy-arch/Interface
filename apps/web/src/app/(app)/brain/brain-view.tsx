'use client';

import type { NoteSummary, SearchHit } from '@cortex/vault';
import { BrainCircuit, Search, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useIsFirstLoad } from '@/components/shell/app-shell';
import { PageHeader } from '@/components/shell/page-header';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { PillTabs, type PillOption } from '@/components/ui/pill-tabs';
import { isTyping } from '@/lib/platform';
import { cn } from '@/lib/utils';
import { useVaultEvent } from '@/lib/vault-events';
import { NO_TYPE, typeColor, typeLabel } from '@/lib/format';
import { NoteDetailPanel } from './note-detail';
import { NoteList } from './note-list';

// Graph erst laden, wenn er geöffnet wird (d3-force gehört nicht ins Start-Bundle).
const GraphView = dynamic(() => import('./graph-view').then((m) => m.GraphView), {
  ssr: false,
  loading: () => <p className="p-6 text-sm text-fg-3">Graph lädt …</p>,
});

const CLEANUP = '__aufraeumen__';
const ALL = '__alle__';

interface Props {
  initialNotes: NoteSummary[];
  initialSelected: string | null;
  initialView: 'list' | 'graph';
  isDemo: boolean;
}

export function BrainView({ initialNotes, initialSelected, initialView, isDemo }: Props) {
  const [view, setView] = useState<'list' | 'graph'>(initialView);
  const [notes, setNotes] = useState<NoteSummary[]>(initialNotes);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(initialSelected);
  const [flash, setFlash] = useState<Record<string, number>>({});
  const [revision, setRevision] = useState(0); // steigt bei jeder Änderung, lädt Suche und Detail neu
  const searchRef = useRef<HTMLInputElement>(null);

  const reloadAll = useCallback(async () => {
    const res = await fetch('/api/notes', { cache: 'no-store' });
    if (res.ok) setNotes(((await res.json()) as { notes: NoteSummary[] }).notes);
  }, []);

  // Live-Änderungen aus dem Vault (eine gemeinsame SSE-Verbindung der App).
  useVaultEvent((event) => {
    switch (event.kind) {
      case 'ready':
        // Nach einer Unterbrechung alles neu laden, falls Ereignisse verpasst wurden.
        if (event.reconnect) void reloadAll();
        break;
      case 'upsert':
        setNotes((prev) => [event.note, ...prev.filter((n) => n.path !== event.note.path)]);
        setFlash((prev) => ({ ...prev, [event.note.path]: Date.now() }));
        setRevision((r) => r + 1);
        break;
      case 'remove':
        setNotes((prev) => prev.filter((n) => n.path !== event.path));
        setSelected((cur) => (cur === event.path ? null : cur));
        setRevision((r) => r + 1);
        break;
      case 'rescan':
        void reloadAll();
        setRevision((r) => r + 1);
        break;
    }
  });

  // Nach einem Wechsel frisch laden: Die Seite kann aus dem Vorab-Laden der Sidebar stammen (bis 60 s alt).
  // Beim ersten Laden kommt sie direkt vom Server und ist aktuell.
  const firstLoad = useIsFirstLoad();
  useEffect(() => {
    if (firstLoad) return;
    const ctrl = new AbortController();
    fetch('/api/notes', { signal: ctrl.signal, cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<{ notes: NoteSummary[] }>) : null))
      .then((d) => d && setNotes(d.notes))
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [firstLoad]);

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
      const typing = isTyping(e.target);
      if (e.key === '/' && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) {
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

  const filterOptions: PillOption[] = [
    { value: ALL, label: 'Alle', count: notes.length },
    ...counts.types.map(([type, count]) => ({
      value: type,
      label: typeLabel(type === NO_TYPE ? null : type),
      count,
      dot: typeColor(type === NO_TYPE ? null : type),
    })),
    ...(counts.cleanup > 0 ? [{ value: CLEANUP, label: 'Aufräumen', count: counts.cleanup, dot: 'var(--warning)' }] : []),
  ];

  return (
    <div className="flex h-full min-h-0 flex-col px-4 pt-6 pb-28 md:px-6 md:pb-6 lg:pr-2">
      <PageHeader title="Brain" subtitle={`${notes.length} Notizen · ${counts.openTasks} offene Aufgaben`}>
        {isDemo && (
          <Chip tone="warning" title="Erfundene Beispieldaten. Eigenen Vault in .env unter VAULT_PATH eintragen.">
            Demo-Vault
          </Chip>
        )}
        <PillTabs
          label="Ansicht"
          value={view}
          onChange={(v) => setView(v as 'list' | 'graph')}
          options={[
            { value: 'list', label: 'Liste' },
            { value: 'graph', label: 'Graph' },
          ]}
        />
      </PageHeader>

      {view === 'graph' ? (
        <Card index={0} aria-label="Graph" className="min-h-0 flex-1 overflow-hidden">
          <GraphView
            onSelect={(path) => {
              setSelected(path);
              setView('list');
            }}
          />
        </Card>
      ) : (
      <div className="flex min-h-0 flex-1 gap-5">
        <Card
          index={0}
          aria-label="Notizen"
          className={cn(
            '@container min-h-0 w-full overflow-hidden md:w-[380px] md:shrink-0 xl:w-[420px]',
            selected && 'hidden md:flex',
          )}
        >
          <div className="reveal-in-card space-y-3 px-4 pt-4 pb-3" style={{ '--j': 0 } as React.CSSProperties}>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-fg-3" aria-hidden />
              <Input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Im Vault suchen …"
                aria-label="Im Vault suchen"
                className="pr-14 pl-10 text-ui"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-fg-3 hover:text-fg"
                  aria-label="Suche leeren"
                >
                  <X className="size-3.5" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 rounded-md border border-line-strong px-1.5 text-[10px] text-fg-3">
                  /
                </kbd>
              )}
            </div>
            <PillTabs
              label="Nach Typ filtern"
              options={filterOptions}
              value={filter ?? ALL}
              onChange={(v) => setFilter(v === ALL ? null : v)}
            />
          </div>
          <div className="reveal-in-card flex min-h-0 flex-1 flex-col" style={{ '--j': 1 } as React.CSSProperties}>
            <NoteList
              notes={visible}
              selected={selected}
              onSelect={setSelected}
              flash={flash}
              searching={searchHits !== null}
              emptyText={searchHits ? `Keine Treffer für „${query.trim()}“` : 'Keine Notizen in dieser Auswahl'}
            />
          </div>
        </Card>

        <Card
          index={1}
          aria-label="Notiz"
          className={cn('min-h-0 min-w-0 flex-1 overflow-hidden', !selected && 'hidden md:flex')}
        >
          <div className="reveal-in-card flex min-h-0 flex-1 flex-col" style={{ '--j': 0 } as React.CSSProperties}>
            {selected ? (
              <NoteDetailPanel path={selected} revision={revision} onOpen={setSelected} onClose={() => setSelected(null)} />
            ) : (
              <EmptyState icon={<BrainCircuit />} title="Wähle links eine Notiz" className="h-full">
                {notes.length} Notizen im Index{counts.cleanup ? `, ${counts.cleanup} davon unvollständig („Aufräumen“)` : ''}.
                Änderungen in Obsidian erscheinen hier ohne Neuladen.
              </EmptyState>
            )}
          </div>
        </Card>
      </div>
      )}
    </div>
  );
}
