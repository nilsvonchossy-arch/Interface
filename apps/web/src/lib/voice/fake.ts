'use client';

// Gespielte Stimme für die Browser-Tests (localStorage „cortex-voice-provider“ = „fake“). Der Test spricht über
// window.__cortexVoice.say(…) und liest mit, was vorgelesen wurde. Jeder Satz „dauert“ ein paar Millisekunden je Wort.

import type { SpeechToText, SttHandlers, TextToSpeech, VoiceInfo } from '@cortex/voice';

export interface FakeVoice {
  /** Vorläufigen Text hören (wie während des Sprechens) */
  hear(text: string): void;
  /** Satz fertig gehört (nach einer Pause) */
  say(text: string): void;
  /** Gesprochene Sätze in Reihenfolge */
  spoken: string[];
  /** Sätze, die gerade laufen oder warten */
  queue: () => number;
  listening: () => boolean;
  /** Millisekunden je Wort beim Vorlesen */
  msPerWord: number;
}

declare global {
  interface Window {
    __cortexVoice?: FakeVoice;
  }
}

export function fakeVoiceWanted(): boolean {
  try {
    return localStorage.getItem('cortex-voice-provider') === 'fake';
  } catch {
    return false;
  }
}

export function createFakeVoice(): { stt: SpeechToText; tts: TextToSpeech } {
  let handlers: SttHandlers | null = null;
  let continuous = false;
  const queue: { sentence: string; h: { onStart?: (s: string) => void; onEnd?: (s: string) => void } }[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;

  const api: FakeVoice = {
    hear: (text) => handlers?.onInterim(text),
    say: (text) => {
      const h = handlers;
      if (!h) return;
      h.onFinal(text);
      h.onSpeechEnd?.();
      if (!continuous) {
        handlers = null;
        h.onEnd();
      }
    },
    spoken: [],
    queue: () => queue.length,
    listening: () => handlers !== null,
    msPerWord: 40,
  };
  window.__cortexVoice = api;

  const next = () => {
    const item = queue[0];
    if (!item || timer) return;
    api.spoken.push(item.sentence);
    item.h.onStart?.(item.sentence);
    timer = setTimeout(
      () => {
        timer = null;
        queue.shift();
        item.h.onEnd?.(item.sentence);
        next();
      },
      Math.max(60, item.sentence.split(/\s+/).length * api.msPerWord),
    );
  };

  const voices: VoiceInfo[] = [
    { id: 'test-de-at', name: 'Teststimme (Gerät)', lang: 'de-AT', local: true },
    { id: 'test-de-de-online', name: 'Teststimme Online', lang: 'de-DE', local: false },
  ];

  return {
    stt: {
      name: 'Teststimme',
      onDevice: true,
      start(options, h) {
        handlers = h;
        continuous = options.continuous;
      },
      stop() {
        const h = handlers;
        handlers = null;
        h?.onEnd();
      },
      abort() {
        const h = handlers;
        handlers = null;
        h?.onEnd();
      },
    },
    tts: {
      name: 'Teststimme',
      voices: () => voices,
      speak(sentence, _opts, h = {}) {
        queue.push({ sentence, h });
        next();
      },
      cancel() {
        if (timer) clearTimeout(timer);
        timer = null;
        queue.length = 0;
      },
      get speaking() {
        return queue.length > 0;
      },
    },
  };
}
