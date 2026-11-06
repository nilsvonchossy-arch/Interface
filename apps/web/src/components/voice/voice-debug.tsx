'use client';

// Debug-Overlay der Stimme (Phase 7): Zeit vom Ende der Frage bis zur ersten Silbe, aufgeteilt in Abschnitte.
// Ziel laut Plan: unter 1,5 Sekunden. Einschalten in den Stimm-Einstellungen oder über die Befehlspalette.

import { LATENCY_TARGET_MS } from '@cortex/voice';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { setVoiceSettings, useVoice } from '@/lib/voice/store';

const sec = (ms: number) => `${(ms / 1000).toLocaleString('de-AT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} s`;

const STATUS: Record<string, string> = { idle: 'bereit', listening: 'hört zu', thinking: 'denkt nach', speaking: 'spricht' };

export function VoiceDebug() {
  const traces = useVoice((s) => s.traces);
  const status = useVoice((s) => s.status);
  const sttName = useVoice((s) => s.sttName);
  const onDevice = useVoice((s) => s.onDevice);
  const voices = useVoice((s) => s.voices);
  const voiceId = useVoice((s) => s.voiceId);
  const voice = voices.find((v) => v.id === voiceId) ?? voices[0];

  return (
    <aside
      className="stage-in fixed bottom-24 left-4 z-50 w-[min(20rem,calc(100vw-2rem))] space-y-2 rounded-2xl bg-ink p-3 text-xs text-ink-fg shadow-card lg:bottom-6 lg:left-28"
      aria-label="Latenz der Stimme"
      data-testid="voice-debug"
    >
      <div className="flex items-center gap-2">
        <p className="font-semibold">Stimme · Latenz</p>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px]">{STATUS[status]}</span>
        <button
          type="button"
          onClick={() => setVoiceSettings({ debug: false })}
          aria-label="Latenz-Anzeige schließen"
          className="ml-auto rounded-full p-0.5 text-ink-fg/70 hover:bg-white/10 hover:text-ink-fg"
        >
          <X className="size-3.5" />
        </button>
      </div>
      <p className="text-[11px] text-ink-fg/75">
        Erkennung: {sttName ?? '–'}
        {onDevice === true ? ' · auf dem Gerät' : onDevice === false ? ' · über Browser-Dienst' : ''}
        <br />
        Stimme: {voice ? `${voice.name}${voice.local ? '' : ' (online)'}` : 'Standard'} · Ziel unter {sec(LATENCY_TARGET_MS)}
      </p>
      {traces.length === 0 ? (
        <p className="text-ink-fg/75">Noch keine gesprochene Frage.</p>
      ) : (
        <ol className="space-y-1.5">
          {traces.slice(0, 5).map((t) => (
            <li
              key={t.id}
              className="rounded-xl bg-white/8 px-2.5 py-1.5"
              data-testid="voice-trace"
              data-ok={t.ok === null ? '' : String(t.ok)}
            >
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate">{t.question}</span>
                <span
                  className={cn(
                    'tabular shrink-0 font-semibold',
                    t.ok === true && 'text-mint',
                    t.ok === false && 'text-pink',
                    t.ok === null && 'text-ink-fg/70',
                  )}
                >
                  {t.total !== null ? sec(t.total) : t.aborted ? 'abgebrochen' : '…'}
                </span>
              </div>
              {t.steps.length > 0 && (
                <p className="tabular mt-0.5 text-[11px] text-ink-fg/70">
                  {t.steps.map((s) => `${s.label} ${Math.round(s.ms)} ms`).join(' · ')}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
