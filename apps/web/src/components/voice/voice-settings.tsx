'use client';

// Einstellungen der Stimme im KI-Dock: Stimme, Tempo, Latenz-Anzeige und ein ehrlicher Hinweis, wohin Aufnahme und
// Text gehen. Wird erst beim Öffnen geladen.

import { Play, X } from 'lucide-react';
import { useEffect, useId } from 'react';
import { Button } from '@/components/ui/button';
import { loadVoiceController, setVoiceSettings, useVoice } from '@/lib/voice/store';

const RATES = [
  { value: 0.9, label: 'Langsam' },
  { value: 1, label: 'Normal' },
  { value: 1.05, label: 'Etwas zügig (Standard)' },
  { value: 1.15, label: 'Zügig' },
  { value: 1.3, label: 'Schnell' },
];

const field =
  'h-8 w-full rounded-full bg-surface px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-lavender-ink/50';

export function VoiceSettings({ onClose }: { onClose: () => void }) {
  const voices = useVoice((s) => s.voices);
  const voiceId = useVoice((s) => s.voiceId);
  const rate = useVoice((s) => s.rate);
  const debug = useVoice((s) => s.debug);
  const onDevice = useVoice((s) => s.onDevice);
  const supported = useVoice((s) => s.supported);
  const id = useId();

  useEffect(() => {
    void loadVoiceController().then((c) => c.prepare());
  }, []);

  const chosen = voices.find((v) => v.id === voiceId) ?? voices[0];

  return (
    <section
      className="stage-in mx-4 mb-2 space-y-3 rounded-[1.25rem] bg-surface-2 p-4"
      aria-label="Stimme einstellen"
      data-testid="voice-settings"
    >
      <div className="flex items-center gap-2">
        <p className="text-sm font-semibold">Stimme</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Einstellungen schließen"
          className="ml-auto rounded-full p-1 text-fg-3 hover:bg-surface hover:text-fg"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="space-y-1">
        <label htmlFor={`${id}-voice`} className="text-xs font-medium text-fg-2">
          Vorlesestimme
        </label>
        <div className="flex gap-2">
          <select
            id={`${id}-voice`}
            className={field}
            value={voiceId ?? ''}
            onChange={(e) => setVoiceSettings({ voiceId: e.target.value || null })}
          >
            <option value="">Automatisch{voices[0] ? ` (${voices[0].name})` : ''}</option>
            {voices.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} · {v.lang}
                {v.local ? '' : ' · online'}
              </option>
            ))}
          </select>
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            aria-label="Probe hören"
            onClick={() => void loadVoiceController().then((c) => c.previewVoice())}
          >
            <Play />
          </Button>
        </div>
        {supported?.tts === false && <p className="text-xs text-danger-fg">Dieser Browser kann nicht vorlesen.</p>}
        {supported?.tts && voices.length === 0 && (
          <p className="text-xs text-fg-3">Keine deutsche Stimme gefunden; der Browser nimmt seine Standardstimme.</p>
        )}
      </div>

      <div className="space-y-1">
        <label htmlFor={`${id}-rate`} className="text-xs font-medium text-fg-2">
          Tempo
        </label>
        <select
          id={`${id}-rate`}
          className={field}
          value={rate}
          onChange={(e) => setVoiceSettings({ rate: Number(e.target.value) })}
        >
          {RATES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      <label className="flex items-center gap-2 text-xs text-fg-2">
        <input
          type="checkbox"
          checked={debug}
          onChange={(e) => setVoiceSettings({ debug: e.target.checked })}
          className="size-4 accent-(--lavender-ink)"
        />
        Latenz anzeigen (Zeit bis zur ersten Silbe)
      </label>

      <div className="space-y-1.5 text-xs leading-relaxed text-fg-3">
        <p>
          <span className="font-medium text-fg-2">Bedienen:</span> Mikrofon halten und sprechen, loslassen schickt ab. Antippen
          hört bis zur ersten Pause. Freisprechen hält das Gespräch offen; dazwischenreden oder Esc unterbricht.
        </p>
        <p>
          <span className="font-medium text-fg-2">Wohin geht was:</span>{' '}
          {onDevice
            ? 'Die Erkennung läuft auf diesem Gerät.'
            : 'Chrome und Edge schicken die Aufnahme zur Erkennung an ihren Dienst (Google bzw. Microsoft), Safari an Apple.'}{' '}
          Vorlesen nutzt die Stimmen des Geräts
          {chosen && !chosen.local ? '; die gewählte Online-Stimme schickt den Text an den Anbieter' : ''}.
        </p>
      </div>
    </section>
  );
}
