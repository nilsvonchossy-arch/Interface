'use client';

// Stufe 1 der Stimme (PLAN.md): Web Speech API des Browsers. Erkennung läuft je nach Browser über dessen Dienst
// (Chrome: Google, Edge: Microsoft, Safari: Apple) oder, wo der Browser es kann, auf dem Gerät. Vorlesen nutzt die
// Stimmen des Geräts; Online-Stimmen sind als solche markiert.

import type { SpeechToText, SttHandlers, SttOptions, TextToSpeech, TtsHandlers, VoiceErrorCode, VoiceInfo } from '@cortex/voice';
import { voiceErrorText } from '@cortex/voice';

// Minimale Typen: Die Web Speech API steht nicht vollständig in lib.dom.
interface RecognitionAlternative {
  transcript: string;
}
interface RecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: RecognitionAlternative;
}
interface RecognitionEvent {
  readonly resultIndex: number;
  readonly results: { readonly length: number; [index: number]: RecognitionResult };
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  processLocally?: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
interface RecognitionCtor {
  new (): Recognition;
  /** Neuere Browser: Erkennung auf dem Gerät verfügbar? */
  available?: (o: { langs: string[]; processLocally: boolean }) => Promise<string>;
}

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function sttSupported(): boolean {
  return typeof window !== 'undefined' && recognitionCtor() !== null;
}

export function ttsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

const ERROR: Record<string, VoiceErrorCode> = {
  'not-allowed': 'not-allowed',
  'service-not-allowed': 'not-allowed',
  'no-speech': 'no-speech',
  network: 'network',
  'audio-capture': 'audio',
  'language-not-supported': 'unsupported',
};

/** Erkennung über die Web Speech API. Prüft beim Start, ob der Browser auf dem Gerät erkennen kann. */
export async function createWebSpeechStt(lang: string): Promise<SpeechToText> {
  const Ctor = recognitionCtor();
  let onDevice: boolean | null = null;
  if (Ctor?.available) {
    try {
      onDevice = (await Ctor.available({ langs: [lang], processLocally: true })) === 'available';
    } catch {
      onDevice = null;
    }
  }
  let rec: Recognition | null = null;

  return {
    name: 'Web Speech (Browser)',
    get onDevice() {
      return onDevice;
    },
    start(options: SttOptions, h: SttHandlers) {
      if (!Ctor) {
        h.onError({ code: 'unsupported', message: voiceErrorText('unsupported') });
        h.onEnd();
        return;
      }
      if (!window.isSecureContext) {
        h.onError({ code: 'insecure', message: voiceErrorText('insecure') });
        h.onEnd();
        return;
      }
      rec?.abort();
      const r = new Ctor();
      rec = r;
      r.lang = options.lang;
      r.continuous = options.continuous;
      r.interimResults = true;
      r.maxAlternatives = 1;
      if (onDevice && 'processLocally' in r) r.processLocally = true;
      r.onresult = (e) => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i]!;
          const text = res[0]?.transcript ?? '';
          if (res.isFinal) {
            if (text.trim()) h.onFinal(text.trim());
          } else interim += text;
        }
        if (interim.trim()) h.onInterim(interim.trim());
      };
      r.onspeechstart = () => h.onSpeechStart?.();
      r.onspeechend = () => h.onSpeechEnd?.();
      r.onerror = (e) => {
        if (e.error === 'aborted') return;
        const code = ERROR[e.error] ?? 'other';
        h.onError({ code, message: voiceErrorText(code) });
      };
      r.onend = () => {
        if (rec === r) rec = null;
        h.onEnd();
      };
      try {
        r.start();
      } catch {
        h.onError({ code: 'other', message: voiceErrorText('other') });
        h.onEnd();
      }
    },
    stop() {
      rec?.stop();
    },
    abort() {
      const r = rec;
      rec = null;
      r?.abort();
    },
  };
}

function toInfo(v: SpeechSynthesisVoice): VoiceInfo {
  return { id: v.voiceURI, name: v.name, lang: v.lang, local: v.localService };
}

/** Deutsche Stimmen, die passendste zuerst: Gerätestimmen vor Online-Stimmen, de-AT vor de-DE. */
export function germanVoices(all: VoiceInfo[], lang: string): VoiceInfo[] {
  const rank = (v: VoiceInfo) => (v.local ? 0 : 10) + (v.lang === lang ? 0 : v.lang.startsWith('de-DE') ? 1 : 2);
  return all
    .filter((v) => v.lang.toLowerCase().startsWith('de'))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/** Vorlesen über speechSynthesis, Satz für Satz in der Warteschlange des Browsers. */
export function createWebSpeechTts(): TextToSpeech {
  const synth = window.speechSynthesis;
  // Laufende Sätze festhalten: Chrome verliert sonst Ereignisse, wenn der Satz vom Garbage Collector abgeräumt wird.
  const live = new Set<SpeechSynthesisUtterance>();
  let generation = 0;

  return {
    name: 'Web Speech (Gerät)',
    voices: () => synth.getVoices().map(toInfo),
    speak(sentence, opts, h: TtsHandlers = {}) {
      const gen = generation;
      const u = new SpeechSynthesisUtterance(sentence);
      const voices = synth.getVoices();
      const voice =
        voices.find((v) => v.voiceURI === opts.voiceId) ??
        voices.find((v) => v.voiceURI === germanVoices(voices.map(toInfo), opts.lang)[0]?.id);
      u.lang = voice?.lang ?? opts.lang;
      if (voice) u.voice = voice;
      u.rate = opts.rate;
      const done = () => {
        if (!live.delete(u)) return;
        if (gen === generation) h.onEnd?.(sentence);
      };
      u.onstart = () => {
        if (gen === generation) h.onStart?.(sentence);
      };
      u.onend = done;
      u.onerror = (e) => {
        if (e.error !== 'interrupted' && e.error !== 'canceled' && gen === generation)
          h.onError?.({ code: 'audio', message: 'Vorlesen gestört' });
        done();
      };
      live.add(u);
      synth.speak(u);
    },
    cancel() {
      generation++;
      live.clear();
      synth.cancel();
    },
    get speaking() {
      return live.size > 0;
    },
  };
}
