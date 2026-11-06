'use client';

// Mikrofon und Freisprechen im KI-Dock (Phase 7). Halten = Push-to-talk (Loslassen schickt ab), Antippen = zuhören
// bis zur ersten Pause, Freisprechen = Gespräch ohne Klicks. Esc unterbricht. Die Steuerung lädt erst bei Bedarf.

import { AudioLines, Mic } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Tip } from '@/components/ui/tip';
import { cn } from '@/lib/utils';
import { loadVoiceController, useVoice } from '@/lib/voice/store';

const HOLD_MS = 350;

/** Kann dieser Browser zuhören? (ohne die Steuerung zu laden) */
function canListen(): boolean {
  try {
    if (localStorage.getItem('cortex-voice-provider') === 'fake') return true;
  } catch {
    // ohne Speicher weiter prüfen
  }
  return 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;
}

export function useVoiceSupport(): boolean | null {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setOk(canListen()), 0);
    return () => clearTimeout(t);
  }, []);
  return ok;
}

const prefetch = () => void loadVoiceController().then((c) => c.prepare());

export function MicButton() {
  const status = useVoice((s) => s.status);
  const handsFree = useVoice((s) => s.handsFree);
  const supported = useVoiceSupport();
  const pressed = useRef<{ at: number; started: Promise<void> } | null>(null);
  const viaPointer = useRef(false);

  const listening = status === 'listening' && !handsFree;
  const busy = status === 'thinking' || status === 'speaking';

  const label =
    supported === false
      ? 'Spracheingabe geht in diesem Browser nicht'
      : listening
        ? 'Zuhören beenden und senden'
        : busy
          ? 'Unterbrechen und sprechen'
          : 'Sprechen (halten oder antippen)';

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || supported === false) return;
    viaPointer.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (handsFree) {
      if (busy) void loadVoiceController().then((c) => c.interrupt());
      return;
    }
    if (listening) {
      void loadVoiceController().then((c) => c.stopListening());
      return;
    }
    const started = loadVoiceController().then((c) => c.startListening('hold'));
    pressed.current = { at: performance.now(), started };
  };

  const onPointerUp = () => {
    const p = pressed.current;
    pressed.current = null;
    if (!p) return;
    const tap = performance.now() - p.at < HOLD_MS;
    void p.started.then(() => loadVoiceController()).then((c) => (tap ? c.releasedAsTap() : c.stopListening()));
  };

  // Tastatur (Enter/Leertaste): wie Antippen
  const onClick = () => {
    if (viaPointer.current) {
      viaPointer.current = false;
      return;
    }
    void loadVoiceController().then((c) => {
      if (handsFree) return busy ? c.interrupt() : undefined;
      if (listening) return c.stopListening();
      return c.startListening('tap');
    });
  };

  return (
    <Tip label={label} align="start" hidden={listening}>
      <Button
        type="button"
        variant={listening ? 'default' : 'ghost'}
        size="icon-sm"
        aria-label={label}
        aria-pressed={listening}
        disabled={supported === false}
        data-testid="voice-mic"
        data-status={status}
        onPointerEnter={prefetch}
        onFocus={prefetch}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={onClick}
        onContextMenu={(e) => e.preventDefault()}
        className={cn('relative touch-none select-none', listening && 'voice-listening')}
      >
        <Mic />
      </Button>
    </Tip>
  );
}

export function HandsFreeButton() {
  const handsFree = useVoice((s) => s.handsFree);
  const supported = useVoiceSupport();
  if (supported === false) return null;
  return (
    <Tip label={handsFree ? 'Freisprechen beenden' : 'Freisprechen: Gespräch ohne Klicks'} align="start">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Freisprechen"
        aria-pressed={handsFree}
        data-testid="voice-handsfree"
        onPointerEnter={prefetch}
        onFocus={prefetch}
        onClick={() => void loadVoiceController().then((c) => c.setHandsFree(!handsFree))}
        className={cn(handsFree && 'bg-lavender-soft text-ink hover:bg-lavender dark:bg-lavender-soft dark:text-ink')}
      >
        <AudioLines />
      </Button>
    </Tip>
  );
}

/** Statuszeile neben dem Senden-Knopf, solange die Stimme arbeitet */
export function VoiceStatusText({ fallback }: { fallback: string }) {
  const status = useVoice((s) => s.status);
  const handsFree = useVoice((s) => s.handsFree);
  if (status === 'idle') return <span className="ml-auto text-2xs text-fg-3">{fallback}</span>;
  const text =
    status === 'listening'
      ? handsFree
        ? 'Freisprechen · hört zu'
        : 'hört zu …'
      : status === 'thinking'
        ? 'denkt nach …'
        : 'spricht …';
  return (
    <span
      className="ml-auto flex items-center gap-1.5 text-2xs text-fg-2"
      role="status"
      data-testid="voice-status"
      data-status={status}
    >
      {(status === 'listening' || status === 'speaking') && (
        <span className={cn('voice-bars', status === 'speaking' && 'voice-bars-speak')} aria-hidden>
          <span />
          <span />
          <span />
        </span>
      )}
      {text}
    </span>
  );
}

/** Esc unterbricht Vorlesen und Antwort; hört Cortex nur zu, endet das Zuhören. */
export function useVoiceEscape(): void {
  const status = useVoice((s) => s.status);
  useEffect(() => {
    if (status === 'idle') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      void loadVoiceController().then((c) => {
        if (status === 'listening') void c.setHandsFree(false).then(() => c.interrupt({ keepListening: false }));
        else c.interrupt();
      });
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [status]);
}
