'use client';

import type { NoteSummary, SearchHit } from '@cortex/vault';
import { motion } from 'motion/react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { FileText, Monitor, Moon, Palette, PanelLeft, Sparkles, Sun, SwatchBook } from 'lucide-react';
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
import { spring } from '@/design/motion';
import { ACCENT_LABEL, ACCENTS } from '@/lib/prefs';
import { useUi } from '@/lib/ui-store';
import { SCREENS } from './nav';
import { useOpenDock } from './use-open-dock';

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
  const setAccent = useUi((s) => s.setAccent);
  const accent = useUi((s) => s.accent);
  const toggleSidebar = useUi((s) => s.toggleSidebar);
  const openDock = useOpenDock();
  const router = useRouter();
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
          onSelect={() => run(() => router.push(`/brain?note=${encodeURIComponent(n.path)}`))}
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
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed top-[12vh] left-1/2 z-50 w-[min(40rem,calc(100vw-1.5rem))] -translate-x-1/2 outline-none"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={spring.snappy}
            className="overflow-hidden rounded-xl border border-line-strong bg-elevated shadow-2xl shadow-black/40"
          >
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
                      <CommandItem
                        key={s.id}
                        value={s.label}
                        keywords={['gehe zu']}
                        onSelect={() => run(() => router.push(s.href))}
                      >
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
                  <CommandItem value="sidebar einklappen ausklappen" onSelect={() => run(toggleSidebar)}>
                    <PanelLeft />
                    Sidebar ein- oder ausklappen
                    <CommandShortcut>
                      <Kbd keys={['[']} />
                    </CommandShortcut>
                  </CommandItem>
                  <CommandItem value="styleguide design system" onSelect={() => run(() => router.push('/design'))}>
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
                  {ACCENTS.map((a) => (
                    <CommandItem key={a} value={`akzentfarbe ${ACCENT_LABEL[a]}`} onSelect={() => run(() => setAccent(a))}>
                      <Palette />
                      Akzentfarbe {ACCENT_LABEL[a]}
                      {accent === a && <CommandShortcut>aktiv</CommandShortcut>}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
              <div className="flex items-center gap-3 border-t px-4 py-2 text-2xs text-fg-3">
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
          </motion.div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
