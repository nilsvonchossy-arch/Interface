'use client';

import type { ChatTurn, Proposal, ToolChip as ToolChipData, UiAction } from '@cortex/ai';
import { ArrowUp, Check, KeyRound, Presentation, SlidersHorizontal, Sparkles, Square, SquarePen, Wrench, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Tip } from '@/components/ui/tip';
import { decideProposal, loadChat, newConversation, sendChat, stopChat, useChat } from '@/lib/chat-client';
import { brainHref } from '@/lib/format';
import { showOnStage } from '@/lib/stage-store';
import { useUi } from '@/lib/ui-store';
import { cn } from '@/lib/utils';
import { loadVoiceController, registerVoiceSender, useVoice, voiceStore, type VoiceSender } from '@/lib/voice/store';
import { HandsFreeButton, MicButton, VoiceStatusText, useVoiceEscape } from '../voice/voice-controls';
import { ChatText } from './chat-text';
import { useNavigate } from './use-navigation';

// Stimm-Einstellungen erst beim Öffnen laden
const VoiceSettings = dynamic(() => import('../voice/voice-settings').then((m) => m.VoiceSettings), { ssr: false });

// KI-Dock (Phase 4): Chat mit Claude über den Vault. Antworten kommen Wort für Wort, Werkzeug-Aufrufe erscheinen
// als Chips, schreibende Aktionen als Vorschlag mit „Ausführen“ und „Nein“.
// Look nach der Design-Vorlage: rechte Spalte (~340 px) als schwebende weiße Karte, Radius 24.
// Geöffnet und geschlossen wird über die Sidebar (KI-Symbol) oder Strg/⌘ J.

const SUGGESTIONS = [
  'Was steht diese Woche an?',
  'Was habe ich vergessen?',
  'Welche Projekte sind aktiv?',
  'Fasse meinen Tag zusammen',
];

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
          <DockContent onClose={toggle} active={open} />
        </div>
      </div>
    </aside>
  );
}

/** Wo der Nutzer gerade ist, für die KI. Die Notiz steht im Brain in ?note=. */
function currentUi(pathname: string) {
  const params = new URLSearchParams(window.location.search);
  const note = pathname === '/brain' ? (params.get('note') ?? undefined) : undefined;
  return { route: pathname, ...(note ? { note } : {}) };
}

/** active: Dock ist offen. Erst dann wird das Gespräch geladen. */
export function DockContent({ onClose, active = true }: { onClose: () => void; active?: boolean }) {
  const [draft, setDraft] = useState('');
  const pathname = usePathname();
  const navigate = useNavigate();
  const loaded = useChat((s) => s.loaded);
  const ready = useChat((s) => s.ready);
  const mode = useChat((s) => s.mode);
  const turns = useChat((s) => s.turns);
  const streaming = useChat((s) => s.streaming);
  const notice = useChat((s) => s.notice);
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  // Eigene ID je Dock: Desktop-Spalte und Handy-Blatt können gleichzeitig im DOM sein.
  const inputId = useId();

  // Gespräch erst laden, wenn der Dock sichtbar ist, und erst im Leerlauf: Die Seitendaten gehen vor (Lighthouse).
  // Unter 1024 px ist die Spalte ausgeblendet (offsetParent null), dort lädt das Handy-Blatt beim Öffnen.
  useEffect(() => {
    if (loaded || !active || scroller.current?.offsetParent === null) return;
    const load = () => void loadChat();
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(load, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [loaded, active]);

  // Mitscrollen, solange man unten ist
  useEffect(() => {
    const el = scroller.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 160) el.scrollTop = el.scrollHeight;
  }, [turns]);

  const onUi = (action: UiAction) => navigate(action.kind === 'navigate' ? action.href : brainHref(action.path));

  // Frage von außen (z. B. „Nachfragen“ im Lagebild): ins Feld legen, Kontext merken bis zum Senden.
  const request = useChat((s) => s.request);
  const [seen, setSeen] = useState(0);
  const [context, setContext] = useState<{ label: string; ui: Record<string, unknown> } | null>(null);
  if (request && request.n !== seen) {
    setSeen(request.n);
    setDraft(request.text);
    setContext({ label: request.label, ui: request.context });
  }
  useEffect(() => {
    if (request) input.current?.focus();
  }, [request]);

  const submit = (text = draft) => {
    if (!text.trim() || streaming) return;
    setDraft('');
    void sendChat(text, { ...currentUi(pathname), ...(context?.ui ?? {}) }, onUi);
    setContext(null);
    input.current?.focus();
  };

  // Stimme (Phase 7): gesprochene Fragen gehen über dieses Dock, mit Seite und Bezug wie getippte.
  const voiceStatus = useVoice((s) => s.status);
  const interim = useVoice((s) => s.interim);
  const voiceError = useVoice((s) => s.error);
  const [voicePanel, setVoicePanel] = useState(false);
  const voiceSend = useRef<VoiceSender | null>(null);
  useEffect(() => {
    voiceSend.current = (text, observe) => {
      setDraft('');
      setContext(null);
      return sendChat(text, { ...currentUi(pathname), ...(context?.ui ?? {}), voice: true }, onUi, observe);
    };
  });
  useEffect(() => registerVoiceSender((text, observe) => voiceSend.current?.(text, observe) ?? Promise.resolve(false)), []);
  useVoiceEscape();
  const hearing = voiceStatus === 'listening' && interim !== '';
  const voiceBusy = voiceStatus === 'thinking' || voiceStatus === 'speaking';
  const stop = () => (voiceBusy ? void loadVoiceController().then((c) => c.interrupt()) : stopChat());

  return (
    <div className="relative flex h-full flex-col">
      <header className="flex shrink-0 items-center gap-2 px-6 pt-5 pb-2">
        <span className="flex size-8 items-center justify-center rounded-full bg-lavender-soft text-ink" aria-hidden>
          <Sparkles className="size-4" />
        </span>
        <span className="text-lg font-semibold tracking-[-0.01em] whitespace-nowrap">Cortex KI</span>
        {mode === 'mock' && <Chip className="ml-1 shrink-0">Test-KI</Chip>}
        <div className="ml-auto flex items-center gap-1">
          <Tip label="Stimme einstellen" side="bottom" align="end">
            <button
              type="button"
              onClick={() => setVoicePanel((v) => !v)}
              aria-label="Stimme einstellen"
              aria-expanded={voicePanel}
              className={cn(
                'flex size-8 items-center justify-center rounded-full text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg',
                voicePanel && 'bg-surface-2 text-fg',
              )}
            >
              <SlidersHorizontal className="size-4" />
            </button>
          </Tip>
          {turns.length > 0 && (
            <Tip label="Neues Gespräch" side="bottom" align="end">
              <button
                type="button"
                onClick={() => {
                  newConversation();
                  input.current?.focus();
                }}
                aria-label="Neues Gespräch"
                className="flex size-8 items-center justify-center rounded-full text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg"
              >
                <SquarePen className="size-4" />
              </button>
            </Tip>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="KI-Dock schließen"
            aria-expanded
            className="flex size-8 items-center justify-center rounded-full text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <X className="size-4" />
          </button>
        </div>
      </header>

      {voicePanel && <VoiceSettings onClose={() => setVoicePanel(false)} />}

      <div
        ref={scroller}
        role="log"
        aria-label="Gespräch mit Cortex"
        aria-live="polite"
        aria-busy={streaming}
        data-testid="chat-log"
        data-loaded={loaded}
        className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pt-3 pb-4"
      >
        {turns.length === 0 ? (
          <Welcome ready={ready} onPick={(s) => submit(s)} disabled={streaming || ready === false} />
        ) : (
          turns.map((turn, i) => <Turn key={`${turn.at}-${i}`} turn={turn} live={streaming && i === turns.length - 1} />)
        )}
      </div>

      <form
        className="shrink-0 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:pb-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {notice && (
          <p className="mb-2 rounded-2xl bg-pink-soft px-3.5 py-2 text-xs text-danger-fg dark:bg-danger/15" role="alert">
            {notice}
          </p>
        )}
        {voiceError && (
          <p
            className="mb-2 flex items-center gap-2 rounded-2xl bg-pink-soft px-3.5 py-2 text-xs text-danger-fg dark:bg-danger/15"
            role="alert"
            data-testid="voice-error"
          >
            <span className="min-w-0 flex-1">{voiceError}</span>
            <button
              type="button"
              onClick={() => voiceStore.setState({ error: null })}
              aria-label="Hinweis schließen"
              className="rounded-full p-0.5 hover:bg-surface"
            >
              <X className="size-3.5" />
            </button>
          </p>
        )}
        {context && (
          <p
            className="mb-2 flex items-center gap-2 rounded-2xl bg-accent-soft px-3.5 py-2 text-xs text-accent-fg"
            data-testid="chat-context"
          >
            <span className="min-w-0 flex-1 truncate">Zu: {context.label}</span>
            <button
              type="button"
              onClick={() => setContext(null)}
              aria-label="Bezug entfernen"
              className="rounded-full p-0.5 hover:bg-surface"
            >
              <X className="size-3.5" />
            </button>
          </p>
        )}
        <div className="rounded-[1.25rem] bg-surface-2 focus-within:ring-2 focus-within:ring-lavender-ink/40">
          <label htmlFor={inputId} className="sr-only">
            Frage an Cortex
          </label>
          <textarea
            ref={input}
            id={inputId}
            value={hearing ? interim : draft}
            readOnly={hearing}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            rows={2}
            maxLength={4000}
            placeholder={voiceStatus === 'listening' ? 'Sprich, ich höre zu …' : 'Frag Cortex …'}
            className="block w-full resize-none bg-transparent px-4 pt-3 text-ui outline-none placeholder:text-fg-3"
          />
          <div className="flex items-center gap-1 px-2 pb-2">
            <MicButton />
            <HandsFreeButton />
            <VoiceStatusText fallback={streaming ? 'antwortet …' : 'Enter senden'} />
            {streaming || voiceBusy ? (
              <Button type="button" size="icon-sm" aria-label={voiceBusy ? 'Unterbrechen' : 'Antwort stoppen'} onClick={stop}>
                <Square className="size-3 fill-current" />
              </Button>
            ) : (
              <Button type="submit" size="icon-sm" aria-label="Senden" disabled={!draft.trim() || ready === false}>
                <ArrowUp />
              </Button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}

function Welcome({ ready, onPick, disabled }: { ready: boolean | null; onPick: (s: string) => void; disabled: boolean }) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xl font-semibold tracking-[-0.02em]">Frag mich etwas über deinen Vault.</p>
        <p className="mt-1.5 text-ui leading-relaxed text-fg-3">
          Ich lese Notizen, Aufgaben und Termine und antworte mit Verweisen. Abhaken und neue Aufgaben bestätigst du mit einem
          Klick.
        </p>
      </div>
      {ready === false && <NoKey />}
      <div className="space-y-2">
        <p className="text-xs font-medium text-fg-3">Vorschläge</p>
        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              disabled={disabled}
              onClick={() => onPick(s)}
              className="rounded-full bg-surface-2 px-3.5 py-2 text-left text-ui text-fg-2 transition-[background-color,color,scale] duration-150 hover:bg-accent-soft hover:text-accent-fg active:scale-97 disabled:pointer-events-none disabled:opacity-45"
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function NoKey() {
  return (
    <div className="space-y-2 rounded-[1.25rem] bg-surface-2 p-4 text-ui text-fg-2" data-testid="chat-no-key">
      <p className="flex items-center gap-2 font-medium text-fg">
        <KeyRound className="size-4" aria-hidden /> Noch kein Claude-Schlüssel
      </p>
      <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed marker:text-fg-3">
        <li>Auf console.anthropic.com einen API-Schlüssel anlegen und ein Ausgabelimit setzen.</li>
        <li>
          In die Datei <code className="font-mono">.env</code> eintragen: <code className="font-mono">CORTEX_CLAUDE_KEY=…</code>
        </li>
        <li>Cortex neu starten.</li>
      </ol>
    </div>
  );
}

function Turn({ turn, live }: { turn: ChatTurn; live: boolean }) {
  if (turn.role === 'user') {
    return (
      <div className="ml-10 rounded-[1.25rem] rounded-br-md bg-ink px-4 py-2.5 text-ui break-words whitespace-pre-wrap text-ink-fg dark:bg-primary dark:text-primary-fg">
        {turn.text}
      </div>
    );
  }
  const waiting = live && !turn.text && !turn.error;
  return (
    <div className="space-y-3 rounded-[1.25rem] bg-surface-2 p-4" data-testid="chat-answer">
      {turn.tools && turn.tools.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {turn.tools.map((t) => (
            <ToolChip key={t.id} chip={t} />
          ))}
        </div>
      )}
      {waiting && (
        <p className="flex items-center gap-2 text-ui text-fg-3">
          <span className="size-1.5 animate-pulse rounded-full bg-lavender-ink" aria-hidden />
          denkt nach …
        </p>
      )}
      {turn.visuals && turn.visuals.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {turn.visuals.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => showOnStage(v)}
              className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-full bg-lavender-soft px-3 text-xs font-medium text-ink transition-colors hover:bg-lavender"
              data-testid="visual-chip"
            >
              <Presentation className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{v.title}</span>
              <span className="sr-only">auf der Bühne zeigen</span>
            </button>
          ))}
        </div>
      )}
      {turn.text && <ChatText text={turn.text} />}
      {turn.proposals?.map((id) => (
        <ProposalChip key={id} id={id} />
      ))}
      {turn.error && (
        <p className="text-xs text-danger-fg" role="alert">
          {turn.error}
        </p>
      )}
    </div>
  );
}

function ToolChip({ chip }: { chip: ToolChipData }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-full bg-surface px-2.5 text-[11px] text-fg-3',
        chip.status === 'error' && 'text-danger-fg',
      )}
      data-testid="tool-chip"
      data-status={chip.status}
    >
      {chip.status === 'running' ? (
        <span className="size-1.5 animate-pulse rounded-full bg-lavender-ink" aria-hidden />
      ) : (
        <Wrench className="size-3" aria-hidden />
      )}
      <span>{chip.label}</span>
      {chip.summary && <span className="max-w-32 truncate text-fg-2">· {chip.summary}</span>}
    </span>
  );
}

function ProposalChip({ id }: { id: string }) {
  const p: Proposal | undefined = useChat((s) => s.proposals[id]);
  if (!p) return null;
  const busy = p.status === 'pending' && p.result === 'läuft';
  return (
    <div className="space-y-2 rounded-2xl bg-surface p-3" data-testid="proposal" data-status={p.status}>
      <div className="min-w-0">
        <p className="text-xs font-medium break-words text-fg">{p.title}</p>
        <p className="mt-0.5 text-2xs break-words text-fg-3">{p.detail}</p>
      </div>
      {p.status === 'pending' ? (
        <div className="flex items-center gap-1.5">
          <Button size="xs" disabled={busy} onClick={() => void decideProposal(id, 'confirm')}>
            <Check /> {busy ? 'Läuft …' : 'Ausführen'}
          </Button>
          <Button size="xs" variant="ghost" disabled={busy} onClick={() => void decideProposal(id, 'reject')}>
            Nein
          </Button>
        </div>
      ) : (
        <Chip tone={p.status === 'done' ? 'success' : p.status === 'rejected' ? 'neutral' : 'danger'} className="max-w-full">
          {p.status === 'done' && <Check aria-hidden />}
          <span className="truncate">{p.status === 'rejected' ? 'Abgelehnt' : p.result}</span>
        </Chip>
      )}
    </div>
  );
}
