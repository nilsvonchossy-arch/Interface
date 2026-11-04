'use client';

import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp, Check, FileText, Mic, PanelRightClose, Sparkles, Wrench, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Kbd } from '@/components/ui/kbd';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { spring } from '@/design/motion';
import { useUi } from '@/lib/ui-store';
import { cn } from '@/lib/utils';

// KI-Dock als Platzhalter (Phase 1). Der KI-Kern kommt in Phase 4, die Stimme in Phase 7.

const SUGGESTIONS = ['Was steht diese Woche an?', 'Wie steht der DAX?', 'Was habe ich vergessen?', 'Fasse meinen Tag zusammen'];

export function KiDock() {
  const open = useUi((s) => s.dockOpen);
  const toggle = useUi((s) => s.toggleDock);
  return (
    <motion.aside
      aria-label="KI-Dock"
      data-testid="ki-dock"
      data-state={open ? 'open' : 'closed'}
      initial={false}
      animate={{ width: open ? 360 : 48 }}
      transition={spring.gentle}
      className="relative hidden h-full shrink-0 overflow-hidden border-l bg-bg-sidebar lg:flex"
    >
      <AnimatePresence initial={false} mode="popLayout">
        {open ? (
          <motion.div
            key="open"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="h-full w-[360px] shrink-0"
          >
            <DockContent onClose={toggle} />
          </motion.div>
        ) : (
          <motion.div
            key="rail"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex w-12 flex-col items-center py-2.5"
          >
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={toggle}
                  aria-label="KI-Dock öffnen"
                  aria-expanded={false}
                  className="rounded-md p-2 text-fg-3 transition-colors hover:bg-surface-2 hover:text-accent-fg"
                >
                  <Sparkles className="size-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="left">
                KI-Dock öffnen <Kbd keys={['mod', 'J']} className="ml-1" />
              </TooltipContent>
            </Tooltip>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.aside>
  );
}

export function DockContent({ onClose }: { onClose: () => void }) {
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState(false);

  const submit = () => {
    if (draft.trim()) setNotice(true);
  };

  return (
    <div className="glass relative flex h-full flex-col bg-[radial-gradient(120%_50%_at_100%_0%,var(--accent-soft),transparent_70%)]">
      <header className="flex h-12 shrink-0 items-center gap-2 px-4">
        <Sparkles className="size-4 text-accent-fg" aria-hidden />
        <span className="text-ui font-medium">Cortex KI</span>
        <Chip className="h-5 text-2xs">Platzhalter</Chip>
        <button
          type="button"
          onClick={onClose}
          aria-label="KI-Dock schließen"
          aria-expanded
          className="ml-auto rounded-md p-1.5 text-fg-3 hover:bg-surface-2 hover:text-fg"
        >
          <PanelRightClose className="size-4" />
        </button>
      </header>

      <div className="flex-1 space-y-6 overflow-y-auto px-4 pt-2 pb-4">
        <div>
          <p className="text-lg font-semibold tracking-tight">Frag mich etwas über deinen Vault.</p>
          <p className="mt-1.5 text-xs leading-relaxed text-fg-2">
            Ab Phase 4 liest die KI Notizen, Aufgaben und Termine über Tools und antwortet mit Verweisen. Schreibende Aktionen
            bestätigst du mit einem Klick.
          </p>
        </div>

        <div className="space-y-1.5">
          <p className="text-2xs font-medium text-fg-3">Vorschläge</p>
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setDraft(s)}
              className="flex w-full items-center gap-2 rounded-lg border bg-surface/60 px-3 py-2 text-left text-ui text-fg-2 transition-colors hover:border-line-strong hover:text-fg"
            >
              <Sparkles className="size-3.5 shrink-0 text-fg-3" aria-hidden />
              {s}
            </button>
          ))}
        </div>

        <ConversationPreview />
      </div>

      <form
        className="shrink-0 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <AnimatePresence>
          {notice && (
            <motion.p
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={spring.snappy}
              className="mb-2 rounded-md bg-accent-soft px-2.5 py-1.5 text-xs text-accent-fg"
              role="status"
            >
              Der KI-Kern kommt in Phase 4. Bis dahin bleibt die Frage hier stehen.
            </motion.p>
          )}
        </AnimatePresence>
        <div className="rounded-xl border border-line-strong bg-surface focus-within:border-primary/60">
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
            className="block w-full resize-none bg-transparent px-3 pt-2.5 text-ui outline-none placeholder:text-fg-3"
          />
          <div className="flex items-center gap-1 px-2 pb-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="button" variant="ghost" size="icon-sm" aria-label="Spracheingabe (ab Phase 7)" disabled>
                  <Mic />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Spracheingabe kommt in Phase 7</TooltipContent>
            </Tooltip>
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
      <p className="text-2xs font-medium text-fg-3">Vorschau: So sieht eine Antwort ab Phase 4 aus</p>
      <div className="ml-8 rounded-xl rounded-br-sm bg-surface-2 px-3 py-2 text-ui">Was steht diese Woche an?</div>
      <div className="space-y-2 rounded-xl border bg-surface/70 p-3">
        <div className="flex flex-wrap gap-1.5">
          <ToolChip name="list_events" result="5 Termine" />
          <ToolChip name="list_tasks" result="7 fällig" />
        </div>
        <p className="text-ui leading-relaxed text-fg-2">
          Am Donnerstag ist die <NoteRef>Präsentation</NoteRef> in Investition und Finanzierung. Dafür sind noch zwei Aufgaben
          offen. Die Bewerbung bei der <NoteRef>Muster GmbH</NoteRef> ist seit gestern fällig.
        </p>
        <div className="flex items-center gap-2 rounded-lg border border-dashed border-line-strong px-2.5 py-2">
          <span className="min-w-0 flex-1 text-xs text-fg-2">Aufgabe „Folien üben“ für Mittwoch anlegen?</span>
          <button
            type="button"
            tabIndex={-1}
            className="flex items-center gap-1 rounded-md bg-primary px-2 py-1 text-2xs font-medium text-primary-fg"
          >
            <Check className="size-3" /> Ja
          </button>
          <button
            type="button"
            tabIndex={-1}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-2xs text-fg-3 hover:text-fg"
          >
            <X className="size-3" /> Nein
          </button>
        </div>
      </div>
    </div>
  );
}

function ToolChip({ name, result }: { name: string; result: string }) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-md border bg-bg/50 px-2 font-mono text-[11px] text-fg-3">
      <Wrench className="size-3" aria-hidden />
      {name}
      <span className={cn('font-sans text-fg-2')}>· {result}</span>
    </span>
  );
}

function NoteRef({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-baseline gap-0.5 rounded-sm bg-accent-soft px-1 text-accent-fg">
      <FileText className="size-3 self-center" aria-hidden />
      {children}
    </span>
  );
}
