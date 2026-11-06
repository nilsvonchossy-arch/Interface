// Latenz bis zur ersten Silbe (Gate Phase 7: unter 1,5 Sekunden nach dem Ende der Frage). Jede gesprochene Frage
// bekommt eine Messung mit Zeitpunkten; das Debug-Overlay zeigt die Abschnitte.

export const LATENCY_TARGET_MS = 1500;

export const MARKS = ['speechEnd', 'sent', 'firstText', 'firstSentence', 'firstAudio'] as const;
export type Mark = (typeof MARKS)[number];

const STEP_LABEL: Record<Exclude<Mark, 'speechEnd'>, string> = {
  sent: 'Erkennung fertig',
  firstText: 'Erster Text',
  firstSentence: 'Erster Satz',
  firstAudio: 'Stimme startet',
};

export interface LatencySummary {
  id: number;
  question: string;
  /** Ende der Frage bis erste Silbe, null solange nicht gesprochen */
  total: number | null;
  ok: boolean | null;
  steps: { mark: Exclude<Mark, 'speechEnd'>; label: string; ms: number }[];
  /** Antwort ohne Sprachausgabe beendet (z. B. unterbrochen) */
  aborted: boolean;
}

let nextId = 1;

export class LatencyTrace {
  readonly id = nextId++;
  readonly marks: Partial<Record<Mark, number>> = {};
  aborted = false;
  question = '';

  constructor(private readonly now: () => number = () => performance.now()) {}

  /** Zeitpunkt setzen; zählt nur das erste Mal */
  mark(m: Mark, at = this.now()): void {
    if (this.marks[m] === undefined) this.marks[m] = at;
  }

  summary(): LatencySummary {
    const start = this.marks.speechEnd;
    const steps: LatencySummary['steps'] = [];
    let prev = start;
    for (const m of MARKS.slice(1) as Exclude<Mark, 'speechEnd'>[]) {
      const t = this.marks[m];
      if (t === undefined || prev === undefined) continue;
      steps.push({ mark: m, label: STEP_LABEL[m], ms: Math.max(0, Math.round(t - prev)) });
      prev = t;
    }
    const audio = this.marks.firstAudio;
    const total = start !== undefined && audio !== undefined ? Math.max(0, Math.round(audio - start)) : null;
    return {
      id: this.id,
      question: this.question,
      total,
      ok: total === null ? null : total <= LATENCY_TARGET_MS,
      steps,
      aborted: this.aborted,
    };
  }
}
