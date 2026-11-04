'use client';

import { ArrowUp, Check, FileText, Mic, Sparkles, Wrench, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Tip } from '@/components/ui/tip';
import { useUi } from '@/lib/ui-store';
import { cn } from '@/lib/utils';

// KI-Dock als Platzhalter (Phase 1). Der KI-Kern kommt in Phase 4, die Stimme in Phase 7.
// Look nach der Design-Vorlage: rechte Spalte (~340 px) als schwebende weiße Karte, Radius 24.
// Geöffnet und geschlossen wird über die Sidebar (KI-Symbol) oder Strg/⌘ J.

const SUGGESTIONS = ['Was steht diese Woche an?', 'Wie steht der DAX?', 'Was habe ich vergessen?', 'Fasse meinen Tag zusammen'];

export function KiDock() {
  const open = useUi((s) => s.dockOpen);
  const toggle = useUi((s) => s.toggleDock);
  return (
    <aside
      aria-label="KI-Dock"
      data-testid="ki-dock"
      data-state={open ? 'open' : 'closed'}
      className={cn(
        'relative hidden h-full shrink-0 overflow-hidden transition-[width] duration-300 ease-(--ease-expo) lg:block',
        open ? 'w-[364px]' : 'w-0',
      )}
    >
      {/* Feste Breite innen: Beim Auf- und Zuklappen fließt der Inhalt nicht um */}
      <div className={cn('h-full w-[364px] py-6 pr-6 transition-opacity duration-200', !open && 'opacity-0')} inert={!open}>
        {/* Einmaliges Einblenden beim ersten Laden (Intro-Takt), danach bleibt der Dock stehen */}
        <div
          className="reveal-surface h-full overflow-hidden rounded-card bg-surface shadow-card dark:ring-1 dark:ring-line"
          style={{ '--i': 2, '--base': '300ms' } as React.CSSProperties}
        >
          <DockContent onClose={toggle} />
        </div>
      </div>
    </aside>
  );
}

export function DockContent({ onClose }: { onClose: () => void }) {
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState(false);

  const submit = () => {
    if (draft.trim()) setNotice(true);
  };

  return (
    <div className="relative flex h-full flex-col">
      <header className="flex shrink-0 items-center gap-2 px-6 pt-5 pb-2">
        <span className="flex size-8 items-center justify-center rounded-full bg-lavender-soft text-ink" aria-hidden>
          <Sparkles className="size-4" />
        </span>
        <span className="text-lg font-semibold tracking-[-0.01em]">Cortex KI</span>
        <Chip className="ml-1">Platzhalter</Chip>
        <button
          type="button"
          onClick={onClose}
          aria-label="KI-Dock schließen"
          aria-expanded
          className="ml-auto flex size-8 items-center justify-center rounded-full text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <X className="size-4" />
        </button>
      </header>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 pt-3 pb-4">
        <div>
          <p className="text-xl font-semibold tracking-[-0.02em]">Frag mich etwas über deinen Vault.</p>
          <p className="mt-1.5 text-ui leading-relaxed text-fg-3">
            Ab Phase 4 liest die KI Notizen, Aufgaben und Termine über Tools und antwortet mit Verweisen. Schreibende Aktionen
            bestätigst du mit einem Klick.
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-fg-3">Vorschläge</p>
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setDraft(s)}
                className="rounded-full bg-surface-2 px-3.5 py-2 text-left text-ui text-fg-2 transition-[background-color,color,scale] duration-150 hover:bg-accent-soft hover:text-accent-fg active:scale-97"
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <ConversationPreview />
      </div>

      <form
        className="shrink-0 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:pb-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {notice && (
          <p className="mb-2 rounded-2xl bg-accent-soft px-3.5 py-2 text-xs text-accent-fg" role="status">
            Der KI-Kern kommt in Phase 4. Bis dahin bleibt die Frage hier stehen.
          </p>
        )}
        <div className="rounded-[1.25rem] bg-surface-2 focus-within:ring-2 focus-within:ring-lavender-ink/40">
          <label htmlFor="ki-input" className="sr-only">
            Frage an Cortex
          </label>
          <textarea
            id="ki-input"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setNotice(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            rows={2}
            placeholder="Frag Cortex …"
            className="block w-full resize-none bg-transparent px-4 pt-3 text-ui outline-none placeholder:text-fg-3"
          />
          <div className="flex items-center gap-1 px-2 pb-2">
            <Tip label="Spracheingabe kommt in Phase 7">
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Spracheingabe (ab Phase 7)" disabled>
                <Mic />
              </Button>
            </Tip>
            <span className="ml-auto text-2xs text-fg-3">Enter senden</span>
            <Button type="submit" size="icon-sm" aria-label="Senden" disabled={!draft.trim()}>
              <ArrowUp />
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

/** Zeigt, wie Tool-Aufrufe und Bestätigungen ab Phase 4 aussehen. Keine echte Antwort. */
function ConversationPreview() {
  return (
    <div className="space-y-2.5">
      <p className="text-xs font-medium text-fg-3">Vorschau: So sieht eine Antwort ab Phase 4 aus</p>
      <div className="ml-10 rounded-[1.25rem] rounded-br-md bg-ink px-4 py-2.5 text-ui text-ink-fg dark:bg-primary dark:text-primary-fg">
        Was steht diese Woche an?
      </div>
      <div className="space-y-3 rounded-[1.25rem] bg-surface-2 p-4">
        <div className="flex flex-wrap gap-1.5">
          <ToolChip name="list_events" result="5 Termine" />
          <ToolChip name="list_tasks" result="7 fällig" />
        </div>
        <p className="text-ui leading-relaxed text-fg-2">
          Am Donnerstag ist die <NoteRef>Präsentation</NoteRef> in Investition und Finanzierung. Dafür sind noch zwei Aufgaben
          offen. Die Bewerbung bei der <NoteRef>Muster GmbH</NoteRef> ist seit gestern fällig.
        </p>
        <div className="flex items-center gap-2 rounded-full bg-surface py-1.5 pr-1.5 pl-4">
          <span className="min-w-0 flex-1 text-xs text-fg-2">„Folien üben“ für Mittwoch anlegen?</span>
          <button
            type="button"
            tabIndex={-1}
            className="flex items-center gap-1 rounded-full bg-ink px-3 py-1.5 text-2xs font-medium text-ink-fg dark:bg-primary dark:text-primary-fg"
          >
            <Check className="size-3" /> Ja
          </button>
          <button
            type="button"
            tabIndex={-1}
            className="flex items-center gap-1 rounded-full px-2.5 py-1.5 text-2xs text-fg-3 hover:text-fg"
          >
            Nein
          </button>
        </div>
      </div>
    </div>
  );
}

function ToolChip({ name, result }: { name: string; result: string }) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-surface px-2.5 text-[11px] text-fg-3">
      <Wrench className="size-3" aria-hidden />
      <span className="font-mono">{name}</span>
      <span className="text-fg-2">· {result}</span>
    </span>
  );
}

function NoteRef({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-baseline gap-0.5 rounded-md bg-accent-soft px-1 text-accent-fg">
      <FileText className="size-3 self-center" aria-hidden />
      {children}
    </span>
  );
}
