// Satzweise in die Sprachausgabe (PLAN.md, Phase 7): Der Antworttext kommt Stück für Stück. Sobald ein Satz fertig
// ist, geht er an die TTS, damit die Stimme schon spricht, während der Rest noch geschrieben wird.

import { speakableInline, speakableLine } from './speech-text';

/** Abkürzungen, nach denen kein Satz endet (klein geschrieben, ohne Punkt) */
const ABBR = new Set([
  'bzw',
  'ca',
  'nr',
  'dr',
  'prof',
  'st',
  'usw',
  'etc',
  'vgl',
  'inkl',
  'ggf',
  'evtl',
  'mio',
  'mrd',
  'std',
  'min',
  'tel',
  'abs',
  'jh',
  'sog',
  'bspw',
  'zb',
  'dh',
  'ua',
  'uvm',
  'allg',
  'betr',
  'ehem',
  'eigtl',
  'mind',
  'max',
  'tsd',
]);

/**
 * Ende des ersten Satzes in s (Index direkt nach dem Satzzeichen), sonst -1. Ein Satz endet an . ! ? … mit Leerraum
 * danach, aber nicht nach Zahlen („6. November“), einzelnen Buchstaben („z. B.“) oder Abkürzungen, und nicht, wenn
 * danach klein weitergeschrieben wird.
 */
export function sentenceEnd(s: string, from = 0): number {
  const re = /([.!?…]+)(["'»«“”„)\]]*)(\s+)/g;
  re.lastIndex = from;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    const end = m.index + m[1]!.length + m[2]!.length;
    if (m[1] === '.') {
      const word = /([\p{L}\d]+)$/u.exec(s.slice(0, m.index))?.[1] ?? '';
      if (/^\d+$/.test(word) || word.length === 1 || ABBR.has(word.toLowerCase())) continue;
    }
    const next = s[m.index + m[0].length];
    if (next && /\p{Ll}/u.test(next)) continue;
    return end;
  }
  return -1;
}

/** Sind Klammern, Links und Hervorhebungen im Text geschlossen? Nur dann darf mitten in der Zeile geschnitten werden. */
function balanced(s: string): boolean {
  const count = (re: RegExp) => (s.match(re) ?? []).length;
  return (
    count(/\[/g) === count(/\]/g) &&
    count(/\(/g) === count(/\)/g) &&
    count(/\*\*/g) % 2 === 0 &&
    count(/`/g) % 2 === 0 &&
    count(/~~/g) % 2 === 0
  );
}

export interface SentenceStreamOptions {
  /** Erster Satz: spätestens nach so vielen Zeichen an einem Komma trennen (schnelle erste Silbe) */
  firstMax?: number;
  /** Weitere Sätze: spätestens nach so vielen Zeichen */
  max?: number;
}

export class SentenceStream {
  /** Rest der aktuellen Zeile, roh (Markdown) */
  private raw = '';
  /** Bereinigter Text ohne Satzende */
  private ready = '';
  private inCode = false;
  /** Die rohe Zeile wurde schon vorn abgeschnitten: keine Regeln für den Zeilenanfang mehr */
  private midLine = false;
  private count = 0;
  private readonly firstMax: number;
  private readonly max: number;

  constructor(options: SentenceStreamOptions = {}) {
    this.firstMax = options.firstMax ?? 90;
    this.max = options.max ?? 180;
  }

  /** Neues Textstück; liefert die Sätze, die jetzt fertig sind. */
  push(delta: string): string[] {
    const out: string[] = [];
    this.raw += delta;
    for (let nl = this.raw.indexOf('\n'); nl >= 0; nl = this.raw.indexOf('\n')) {
      const line = this.raw.slice(0, nl);
      this.raw = this.raw.slice(nl + 1);
      this.addLine(line, true, out);
    }
    // Angefangene Zeile: fertige Sätze vorn schon abgeben, wenn nichts offen ist
    if (!this.inCode && !/^\s*(```|\|)/.test(this.raw)) {
      let cut = -1;
      for (let e = sentenceEnd(this.raw); e >= 0; e = sentenceEnd(this.raw, e)) {
        if (balanced(this.raw.slice(0, e))) cut = e;
      }
      if (cut > 0) {
        const head = this.raw.slice(0, cut);
        this.raw = this.raw.slice(cut);
        this.addLine(head, false, out);
      }
    }
    return out;
  }

  /** Ende des Textes: alles Übrige als letzte Sätze */
  flush(): string[] {
    const out: string[] = [];
    if (this.raw) {
      const line = this.raw;
      this.raw = '';
      this.addLine(line, true, out);
    }
    this.emit(this.ready, out);
    this.ready = '';
    return out;
  }

  private addLine(text: string, lineEnd: boolean, out: string[]): void {
    if (lineEnd && !this.midLine && /^\s*```/.test(text)) {
      this.inCode = !this.inCode;
      return;
    }
    if (this.inCode) {
      if (lineEnd) this.midLine = false;
      return;
    }
    const clean = this.midLine ? speakableInline(text) : speakableLine(text);
    this.midLine = !lineEnd;
    if (clean) this.ready = this.ready ? `${this.ready} ${clean}` : clean;
    this.split(out);
    // Zeilenende beendet den Satz (Listenpunkte haben oft keinen Punkt)
    if (lineEnd && this.ready) {
      this.emit(this.ready, out);
      this.ready = '';
    }
  }

  private split(out: string[]): void {
    for (;;) {
      const e = sentenceEnd(`${this.ready} `);
      if (e > 0) {
        this.emit(this.ready.slice(0, e), out);
        this.ready = this.ready.slice(e).trimStart();
        continue;
      }
      const limit = this.count === 0 ? this.firstMax : this.max;
      if (this.ready.length <= limit) return;
      // Zu lang ohne Satzende: an der letzten Pause (Komma, Doppelpunkt, Gedankenstrich) vor der Grenze trennen
      const head = this.ready.slice(0, limit);
      const pause = Math.max(head.lastIndexOf(', '), head.lastIndexOf('; '), head.lastIndexOf(': '), head.lastIndexOf(' – '));
      const at = pause > 20 ? pause + 1 : head.lastIndexOf(' ');
      if (at <= 0) return;
      this.emit(this.ready.slice(0, at), out);
      this.ready = this.ready.slice(at).trimStart();
    }
  }

  private emit(sentence: string, out: string[]): void {
    const s = sentence.trim();
    // Reine Satzzeichen oder Symbole nicht vorlesen
    if (!/[\p{L}\d]/u.test(s)) return;
    out.push(s);
    this.count++;
  }
}
