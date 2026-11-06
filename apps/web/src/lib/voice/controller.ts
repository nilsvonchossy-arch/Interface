'use client';

// Steuerung der Stimme (Phase 7), wird erst beim ersten Klick aufs Mikrofon geladen.
// Ablauf: zuhören → Frage an das KI-Dock → Antwort kommt als Strom → fertige Sätze sofort vorlesen.
// Halten = Push-to-talk (Loslassen schickt ab), Antippen = bis zur ersten Pause, Freisprechen = Gespräch ohne
// Klicks: Das Mikrofon bleibt an, Sprechen unterbricht die Antwort (Echo der eigenen Stimme wird ignoriert).

import type { ChatEvent } from '@cortex/ai';
import { LatencyTrace, SentenceStream, isBargeIn, voiceErrorText, type SpeechToText, type TextToSpeech } from '@cortex/voice';
import { chatStore, stopChat } from '../chat-client';
import { createFakeVoice, fakeVoiceWanted } from './fake';
import { currentVoiceSender, voiceStore } from './store';
import { createWebSpeechStt, createWebSpeechTts, germanVoices, sttSupported, ttsSupported } from './web-speech';

const LANG = 'de-AT';
/** Freisprechen: so lange nach dem letzten Satz warten, ob noch etwas kommt */
const HANDSFREE_PAUSE_MS = 500;
/** Kürzer gehalten gilt als Antippen */
export const HOLD_MS = 350;
const MAX_TRACES = 8;

const set = voiceStore.setState;
const get = voiceStore.getState;

interface Engines {
  stt: SpeechToText | null;
  tts: TextToSpeech | null;
}
let engines: Promise<Engines> | null = null;
let ready: Engines = { stt: null, tts: null };

/** Erkennung und Vorlesen vorbereiten (Testmodus oder Web Speech) */
export function prepare(): Promise<Engines> {
  engines ??= (async () => {
    if (fakeVoiceWanted()) {
      ready = createFakeVoice();
    } else {
      ready = {
        stt: sttSupported() ? await createWebSpeechStt(LANG) : null,
        tts: ttsSupported() ? createWebSpeechTts() : null,
      };
    }
    const refreshVoices = () => set({ voices: germanVoices(ready.tts?.voices() ?? [], LANG) });
    refreshVoices();
    if (!fakeVoiceWanted() && ttsSupported()) window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
    set({
      supported: { stt: ready.stt !== null, tts: ready.tts !== null },
      onDevice: ready.stt?.onDevice ?? null,
      sttName: ready.stt?.name ?? null,
    });
    return ready;
  })();
  return engines;
}

// --- Zustand einer gesprochenen Frage ---------------------------------------------------------------------------

interface Session {
  trace: LatencyTrace;
  stream: SentenceStream;
  /** Alles, was diese Antwort vorliest (für die Echo-Erkennung) */
  spoken: string;
  queued: number;
  streamDone: boolean;
  heard: boolean;
}

let session: Session | null = null;
let finals: string[] = [];
let speechEndAt: number | null = null;
let pauseTimer: ReturnType<typeof setTimeout> | null = null;
let restartTimer: ReturnType<typeof setTimeout> | null = null;
let listening = false;
/** Jede Erkennung bekommt eine Nummer; Ereignisse einer alten (abgebrochenen) Erkennung zählen nicht mehr. */
let token = 0;

/** Laufende Erkennung ohne Ergebnis beenden */
function abortStt(): void {
  token++;
  listening = false;
  ready.stt?.abort();
}

const clearTimers = () => {
  if (pauseTimer) clearTimeout(pauseTimer);
  if (restartTimer) clearTimeout(restartTimer);
  pauseTimer = restartTimer = null;
};

function record(s: Session): void {
  const summary = s.trace.summary();
  const rest = get().traces.filter((t) => t.id !== summary.id);
  set({ traces: [summary, ...rest].slice(0, MAX_TRACES) });
}

// --- Zuhören ----------------------------------------------------------------------------------------------------

export async function startListening(kind: 'tap' | 'hold' | 'handsfree'): Promise<void> {
  const { stt } = await prepare();
  if (session) interrupt({ keepListening: false });
  clearTimers();
  finals = [];
  speechEndAt = null;
  if (!stt) {
    set({ error: voiceErrorText('unsupported'), status: 'idle', listenKind: null, handsFree: false });
    return;
  }
  set({ status: 'listening', listenKind: kind, interim: '', error: null });
  begin(stt, kind === 'handsfree' ? 'handsfree' : 'ptt');
}

function begin(stt: SpeechToText, mode: 'ptt' | 'handsfree'): void {
  const my = ++token;
  listening = true;
  stt.start(
    { lang: LANG, continuous: true },
    {
      onInterim(text) {
        if (my !== token || (session && !takeOver(text))) return;
        if (pauseTimer) clearTimeout(pauseTimer);
        set({ interim: [...finals, text].join(' ') });
      },
      onFinal(text) {
        if (my !== token || (session && !takeOver(text))) return;
        finals.push(text);
        speechEndAt = performance.now();
        set({ interim: finals.join(' ') });
        const kind = get().listenKind;
        if (kind === 'tap') stt.stop();
        else if (kind === 'handsfree') {
          if (pauseTimer) clearTimeout(pauseTimer);
          pauseTimer = setTimeout(() => {
            pauseTimer = null;
            const question = finals.join(' ');
            finals = [];
            void submit(question);
          }, HANDSFREE_PAUSE_MS);
        }
      },
      onError(err) {
        if (my !== token || (err.code === 'no-speech' && mode === 'handsfree')) return;
        set({ error: err.message });
        if (err.code === 'not-allowed' || err.code === 'insecure' || err.code === 'unsupported') set({ handsFree: false });
      },
      onEnd() {
        if (my !== token) return;
        listening = false;
        if (mode === 'handsfree') {
          // Browser beenden die Erkennung nach längerer Stille: im Freisprech-Modus neu starten
          if (get().handsFree) {
            restartTimer = setTimeout(() => {
              restartTimer = null;
              if (get().handsFree && !listening) begin(stt, 'handsfree');
            }, 250);
          }
          return;
        }
        if (get().status !== 'listening') return;
        const question = finals.join(' ');
        finals = [];
        void submit(question);
      },
    },
  );
}

/**
 * Während eine Antwort läuft (Freisprechen): Spricht der Nutzer dazwischen, endet die Antwort und das Gehörte
 * zählt als neue Frage. Echo der eigenen Stimme wird ignoriert.
 */
function takeOver(heard: string): boolean {
  if (!session || !isBargeIn(heard, session.spoken)) return false;
  interrupt({ keepListening: true });
  return true;
}

/** Loslassen (Push-to-talk) oder zweites Antippen: Gesagtes abschicken */
export function stopListening(): void {
  if (get().status !== 'listening' || get().listenKind === 'handsfree') return;
  speechEndAt = performance.now();
  if (ready.stt && listening) ready.stt.stop();
}

/** Kurz gedrückt statt gehalten: bis zur ersten Pause zuhören */
export function releasedAsTap(): void {
  if (get().status === 'listening' && get().listenKind === 'hold') set({ listenKind: 'tap' });
}

// --- Frage stellen und Antwort vorlesen -------------------------------------------------------------------------

async function submit(text: string): Promise<void> {
  const question = text.trim();
  const idle = () =>
    set({ status: get().handsFree ? 'listening' : 'idle', interim: '', listenKind: get().handsFree ? 'handsfree' : null });
  if (!question) {
    if (!get().handsFree) set({ error: voiceErrorText('no-speech') });
    idle();
    return;
  }
  const send = currentVoiceSender();
  if (!send) {
    set({ error: 'Das KI-Dock ist nicht offen.' });
    idle();
    return;
  }
  const trace = new LatencyTrace();
  trace.question = question;
  trace.mark('speechEnd', speechEndAt ?? performance.now());
  speechEndAt = null;
  const s: Session = { trace, stream: new SentenceStream(), spoken: '', queued: 0, streamDone: false, heard: false };
  session = s;
  set({ status: 'thinking', interim: '', listenKind: get().handsFree ? 'handsfree' : null });
  trace.mark('sent');
  record(s);
  const sent = await send(question, (e) => onEvent(s, e));
  if (session !== s) return;
  if (!sent) {
    finish(s);
    return;
  }
  for (const sentence of s.stream.flush()) speak(s, sentence);
  s.streamDone = true;
  if (s.queued === 0) finish(s);
}

function onEvent(s: Session, e: ChatEvent): void {
  if (session !== s || e.type !== 'text') return;
  s.trace.mark('firstText');
  for (const sentence of s.stream.push(e.delta)) speak(s, sentence);
}

function speak(s: Session, sentence: string): void {
  const tts = ready.tts;
  if (!tts) return;
  s.trace.mark('firstSentence');
  s.queued++;
  s.spoken += ` ${sentence}`;
  const { voiceId, rate } = get();
  tts.speak(
    sentence,
    { lang: LANG, voiceId, rate },
    {
      onStart() {
        if (session !== s) return;
        if (!s.heard) {
          s.heard = true;
          s.trace.mark('firstAudio');
          record(s);
        }
        set({ status: 'speaking' });
      },
      onEnd() {
        if (session !== s) return;
        s.queued--;
        if (s.streamDone && s.queued === 0) finish(s);
      },
      onError(err) {
        set({ error: err.message });
      },
    },
  );
}

function finish(s: Session): void {
  if (session !== s) return;
  session = null;
  record(s);
  const hf = get().handsFree;
  set({ status: hf ? 'listening' : 'idle', listenKind: hf ? 'handsfree' : null });
}

/**
 * Unterbrechen (Stopp-Knopf, Escape, Dazwischensprechen): Vorlesen und Anfrage sofort beenden.
 * Im Freisprech-Modus hört Cortex danach weiter zu.
 */
export function interrupt({ keepListening = true }: { keepListening?: boolean } = {}): void {
  if (pauseTimer) clearTimeout(pauseTimer);
  pauseTimer = null;
  const s = session;
  session = null;
  ready.tts?.cancel();
  if (s) {
    s.trace.aborted = !s.heard || s.queued > 0 || !s.streamDone;
    record(s);
    if (chatStore.getState().streaming) stopChat();
  }
  if (keepListening && get().handsFree) {
    set({ status: 'listening', listenKind: 'handsfree', interim: '' });
    return;
  }
  if (get().status === 'listening' && !get().handsFree) {
    finals = [];
    abortStt();
  }
  set({ status: 'idle', listenKind: get().handsFree ? 'handsfree' : null, interim: '' });
}

/** Freisprech-Modus an/aus */
export async function setHandsFree(on: boolean): Promise<void> {
  if (on) {
    set({ handsFree: true });
    await startListening('handsfree');
    return;
  }
  set({ handsFree: false });
  clearTimers();
  finals = [];
  abortStt();
  set({ status: session ? (session.heard ? 'speaking' : 'thinking') : 'idle', listenKind: null, interim: '' });
}

/** Vorlesen einer Stimme testen (Einstellungen) */
export async function previewVoice(): Promise<void> {
  const { tts } = await prepare();
  if (!tts) return;
  tts.cancel();
  const { voiceId, rate } = get();
  tts.speak('Hallo Nils, so klinge ich.', { lang: LANG, voiceId, rate });
}
