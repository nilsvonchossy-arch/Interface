'use client';

// Zustand der Stimme (Phase 7): klein und ohne Logik, damit er im Start-Bundle bleiben kann. Die eigentliche Arbeit
// (Erkennung, Vorlesen, Sätze, Messen) steckt in controller.ts und wird erst beim ersten Klick aufs Mikrofon geladen.

import type { ChatEvent } from '@cortex/ai';
import type { LatencySummary, VoiceInfo } from '@cortex/voice';
import { createStore, useStore } from 'zustand';

export type VoiceStatus = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface VoiceSettings {
  /** null = passendste deutsche Gerätestimme */
  voiceId: string | null;
  rate: number;
  /** Latenz-Anzeige (Debug-Overlay) */
  debug: boolean;
}

interface VoiceState extends VoiceSettings {
  status: VoiceStatus;
  /** Halten (Push-to-talk) oder Antippen; im Freisprech-Modus „handsfree“ */
  listenKind: 'tap' | 'hold' | 'handsfree' | null;
  handsFree: boolean;
  /** Was gerade gehört wird */
  interim: string;
  error: string | null;
  traces: LatencySummary[];
  voices: VoiceInfo[];
  /** Erkennung auf dem Gerät? null = unbekannt */
  onDevice: boolean | null;
  sttName: string | null;
  supported: { stt: boolean; tts: boolean } | null;
}

const KEY = 'cortex-voice';

const DEFAULTS: VoiceSettings = { voiceId: null, rate: 1.05, debug: false };

function loadSettings(): VoiceSettings {
  const base = DEFAULTS;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<VoiceSettings>;
    return {
      voiceId: typeof raw.voiceId === 'string' ? raw.voiceId : null,
      rate: typeof raw.rate === 'number' && raw.rate >= 0.7 && raw.rate <= 1.5 ? raw.rate : base.rate,
      debug: raw.debug === true,
    };
  } catch {
    return base;
  }
}

// Startwerte wie auf dem Server; gespeicherte Einstellungen erst nach dem ersten Rendern (sonst Hydration-Fehler)
export const voiceStore = createStore<VoiceState>()(() => ({
  ...DEFAULTS,
  status: 'idle',
  listenKind: null,
  handsFree: false,
  interim: '',
  error: null,
  traces: [],
  voices: [],
  onDevice: null,
  sttName: null,
  supported: null,
}));

export function useVoice<T>(selector: (s: VoiceState) => T): T {
  return useStore(voiceStore, selector);
}

let hydrated = false;
/** Gespeicherte Einstellungen übernehmen (einmal, nach dem ersten Rendern im Browser) */
export function hydrateVoiceSettings(): void {
  if (hydrated) return;
  hydrated = true;
  voiceStore.setState(loadSettings());
}

/** Einstellung ändern und auf diesem Gerät merken */
export function setVoiceSettings(patch: Partial<VoiceSettings>): void {
  voiceStore.setState(patch);
  const { voiceId, rate, debug } = voiceStore.getState();
  try {
    localStorage.setItem(KEY, JSON.stringify({ voiceId, rate, debug }));
  } catch {
    // privates Fenster: dann eben nur für diese Sitzung
  }
}

/**
 * Wer die Frage abschickt: das sichtbare KI-Dock (Desktop-Spalte oder Handy-Blatt). Das zuletzt geöffnete gewinnt.
 * observe bekommt die Ereignisse genau dieser Antwort; das Promise endet mit der Antwort (false: nicht gesendet).
 */
export type VoiceSender = (text: string, observe: (e: ChatEvent) => void) => Promise<boolean>;
const senders: VoiceSender[] = [];

export function registerVoiceSender(send: VoiceSender): () => void {
  senders.push(send);
  return () => {
    const i = senders.lastIndexOf(send);
    if (i >= 0) senders.splice(i, 1);
  };
}

export function currentVoiceSender(): VoiceSender | null {
  return senders.at(-1) ?? null;
}

/** Steuerung erst bei Bedarf laden (eigener Chunk) */
let controller: Promise<typeof import('./controller')> | null = null;
export function loadVoiceController(): Promise<typeof import('./controller')> {
  controller ??= import('./controller');
  return controller;
}
