'use client';

import type { NoteSummary, SearchHit } from '@cortex/vault';
import { useTheme } from 'next-themes';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { AudioLines, FileText, Monitor, Moon, Sparkles, Sun, SwatchBook, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from '@/components/ui/command';
import { Kbd } from '@/components/ui/kbd';
import { useUi } from '@/lib/ui-store';
import { loadVoiceController, setVoiceSettings, voiceStore } from '@/lib/voice/store';
import { SCREENS } from './nav';
import { useOpenDock, useShowDock } from './use-open-dock';
import { useNavigate } from './use-navigation';

/** Teilwort-Suche: Treffer am Wortanfang zählen mehr. Unscharfe Suche findet zu viel Unpassendes. */
function paletteFilter(value: string, search: string, keywords?: string[]): number {
  const needle = search.trim().toLowerCase();
  if (!needle) return 1;
  const hay = [value, ...(keywords ?? [])].join(' ').toLowerCase();
  if (hay.split(/[\s/·-]+/).some((word) => word.startsWith(needle))) return 1;
  return hay.includes(needle) ? 0.5 : 0;
}

export function CommandPalette() {
  const open = useUi((s) => s.paletteOpen);
  const setOpen = useUi((s) => s.setPaletteOpen);
  const openDock = useOpenDock();
  const openDockIfClosed = useShowDock();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState<NoteSummary[]>([]);
  const [hits, setHits] = useState<SearchHit[]>([]);

  // Beim Öffnen die zuletzt geänderten Notizen holen.
  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    fetch('/api/notes', { signal: ctrl.signal, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { notes: NoteSummary[] } | null) => d && setRecent(d.notes.slice(0, 5)))
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [open]);

  // Volltextsuche im Vault ab zwei Zeichen.
  const q = query.trim();
  useEffect(() => {
    if (q.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/notes?q=${encodeURIComponent(q)}&limit=8`, { signal: ctrl.signal, cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { hits: SearchHit[] } | null) => d && setHits(d.hits))
        .catch(() => undefined);
    }, 120);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const notes: NoteSummary[] = q.length >= 2 ? hits : recent;

  const notesGroup = notes.length > 0 && (
    <CommandGroup heading={q.length >= 2 ? 'Notizen' : 'Zuletzt geändert'}>
      {notes.map((n) => (
        <CommandItem
          key={n.path}
          value={`notiz ${n.path}`}
          keywords={[n.title, q]}
          onSelect={() => run(() => navigate(`/brain?note=${encodeURIComponent(n.path)}`))}
        >
          <FileText />
          <span className="truncate">{n.title}</span>
          <span className="truncate text-xs text-fg-3">{n.folder}</span>
        </CommandItem>
      ))}
    </CommandGroup>
  );

  const run = (action: () => void) => {
    setOpen(false);
    setQuery('');
    action();
  };

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setQuery('');
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed top-[12vh] left-1/2 z-50 w-[min(40rem,calc(100vw-1.5rem))] -translate-x-1/2 outline-none"
        >
          {/* Keine Öffnungsanimation: Die Palette wird per Tastatur ständig benutzt (Emil Kowalski, „never animate keyboard-initiated actions“). */}
          <div className="overflow-hidden rounded-card bg-elevated shadow-[0_24px_64px_-24px_rgb(40_20_60/0.35)] dark:ring-1 dark:ring-line-strong">
            <DialogPrimitive.Title className="sr-only">Befehlspalette</DialogPrimitive.Title>
            <Command loop filter={paletteFilter}>
              <CommandInput value={query} onValueChange={setQuery} placeholder="Wohin, was tun, welche Notiz?" />
              <CommandList>
                <CommandEmpty>Nichts gefunden.</CommandEmpty>
                {q.length >= 2 && notesGroup}

                <CommandGroup heading="Gehe zu">
                  {SCREENS.map((s) => {
                    const Icon = s.icon;
                    return (
                      <CommandItem key={s.id} value={s.label} keywords={['gehe zu']} onSelect={() => run(() => navigate(s.href))}>
                        <Icon />
                        {s.label}
                        <CommandShortcut>
                          <Kbd keys={['G', s.key.toUpperCase()]} />
                        </CommandShortcut>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>

                {q.length < 2 && notesGroup}

                <CommandGroup heading="Aktionen">
                  <CommandItem value="ki dock fragen" onSelect={() => run(openDock)}>
                    <Sparkles />
                    KI-Dock öffnen oder schließen
                    <CommandShortcut>
                      <Kbd keys={['mod', 'J']} />
                    </CommandShortcut>
                  </CommandItem>
                  <CommandItem
                    value="stimme freisprechen sprechen mikrofon"
                    onSelect={() =>
                      run(() => {
                        openDockIfClosed();
                        void loadVoiceController().then((c) => c.setHandsFree(!voiceStore.getState().handsFree));
                      })
                    }
                  >
                    <AudioLines />
                    Freisprechen ein oder aus
                  </CommandItem>
                  <CommandItem
                    value="stimme latenz debug anzeige"
                    onSelect={() => run(() => setVoiceSettings({ debug: !voiceStore.getState().debug }))}
                  >
                    <Timer />
                    Stimme: Latenz-Anzeige ein oder aus
                  </CommandItem>
                  <CommandItem value="styleguide design system" onSelect={() => run(() => navigate('/design'))}>
                    <SwatchBook />
                    Styleguide öffnen
                  </CommandItem>
                </CommandGroup>

                <CommandGroup heading="Darstellung">
                  {(
                    [
                      ['dark', 'Dunkel', Moon],
                      ['light', 'Hell', Sun],
                      ['system', 'Wie das System', Monitor],
                    ] as const
                  ).map(([value, label, Icon]) => (
                    <CommandItem key={value} value={`darstellung ${label} theme`} onSelect={() => run(() => setTheme(value))}>
                      <Icon />
                      {label}
                      {theme === value && <CommandShortcut>aktiv</CommandShortcut>}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
              <div className="flex items-center gap-3 bg-surface-2 px-5 py-2.5 text-2xs text-fg-3">
                <span className="flex items-center gap-1">
                  <Kbd keys={['↑', '↓']} /> wählen
                </span>
                <span className="flex items-center gap-1">
                  <Kbd keys={['↵']} /> öffnen
                </span>
                <span className="ml-auto flex items-center gap-1">
                  <Kbd keys={['esc']} /> schließen
                </span>
              </div>
            </Command>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
