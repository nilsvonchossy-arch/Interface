// Stimme (PLAN.md, Phase 7): Schnittstellen für Spracherkennung und Sprachausgabe. Stufe 1 setzt sie mit der Web
// Speech API um (im Browser), Stufe 2 später mit Streaming-Anbietern. Der Rest von Cortex kennt nur diese Typen.

export interface SttHandlers {
  /** Vorläufiger Text, solange gesprochen wird (ersetzt den vorigen) */
  onInterim(text: string): void;
  /** Fertiger Satz nach einer Pause (oder nach stop()) */
  onFinal(text: string): void;
  /** Stimme erkannt (Beginn) */
  onSpeechStart?(): void;
  /** Stimme verstummt (Ende der Frage, Startpunkt der Latenzmessung) */
  onSpeechEnd?(): void;
  /** Erkennung beendet (von selbst, nach stop() oder Fehler) */
  onEnd(): void;
  onError(error: VoiceError): void;
}

export interface SttOptions {
  /** BCP-47, z. B. „de-AT“ */
  lang: string;
  /** true: hört weiter nach Pausen (Freisprechen, Halten); false: endet nach der ersten Pause */
  continuous: boolean;
}

export interface SpeechToText {
  readonly name: string;
  /** Läuft die Erkennung auf dem Gerät (true) oder über einen Dienst des Browsers (false, null = unbekannt)? */
  readonly onDevice: boolean | null;
  start(options: SttOptions, handlers: SttHandlers): void;
  /** Zuhören beenden, Gesagtes noch auswerten (onFinal folgt) */
  stop(): void;
  /** Sofort beenden, ohne Ergebnis */
  abort(): void;
}

export interface VoiceInfo {
  id: string;
  name: string;
  lang: string;
  /** false: Stimme läuft über einen Online-Dienst (Text verlässt das Gerät) */
  local: boolean;
}

export interface TtsHandlers {
  /** Satz beginnt hörbar (erste Silbe) */
  onStart?(sentence: string): void;
  /** Satz fertig gesprochen */
  onEnd?(sentence: string): void;
  onError?(error: VoiceError): void;
}

export interface TextToSpeech {
  readonly name: string;
  voices(): VoiceInfo[];
  /** Satz in die Warteschlange; Sätze werden der Reihe nach gesprochen */
  speak(sentence: string, options: { lang: string; voiceId: string | null; rate: number }, handlers?: TtsHandlers): void;
  /** Alles verwerfen und sofort still sein (Unterbrechen) */
  cancel(): void;
  readonly speaking: boolean;
}

export type VoiceErrorCode = 'not-allowed' | 'no-speech' | 'network' | 'unsupported' | 'insecure' | 'audio' | 'other';

export interface VoiceError {
  code: VoiceErrorCode;
  message: string;
}

/** Verständliche Meldung je Fehler (Deutsch) */
export function voiceErrorText(code: VoiceErrorCode): string {
  switch (code) {
    case 'not-allowed':
      return 'Kein Zugriff aufs Mikrofon. Im Browser erlauben (Schloss-Symbol in der Adresszeile).';
    case 'no-speech':
      return 'Nichts gehört. Noch einmal versuchen.';
    case 'network':
      return 'Die Spracherkennung des Browsers ist nicht erreichbar (Netz).';
    case 'unsupported':
      return 'Dieser Browser kann keine Spracherkennung (Chrome, Edge oder Safari nutzen).';
    case 'insecure':
      return 'Spracheingabe braucht eine sichere Verbindung (localhost oder HTTPS).';
    case 'audio':
      return 'Kein Mikrofon gefunden.';
    default:
      return 'Spracheingabe gestört.';
  }
}
