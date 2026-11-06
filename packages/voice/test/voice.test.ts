// Stimme: Sätze aus dem Antwortstrom, vorlesbarer Text, Unterbrechen, Latenz. Erfundene Beispieltexte.

import { describe, expect, it } from 'vitest';
import { LatencyTrace, SentenceStream, isBargeIn, sentenceEnd, speakableLine, speakableText } from '../src';

/** Text in kleinen Stücken einspeisen, wie er aus dem Stream kommt */
function streamed(text: string, size = 3): { sentences: string[]; firstAt: number } {
  const s = new SentenceStream();
  const sentences: string[] = [];
  let firstAt = -1;
  for (let i = 0; i < text.length; i += size) {
    const out = s.push(text.slice(i, i + size));
    if (out.length && firstAt < 0) firstAt = i + size;
    sentences.push(...out);
  }
  sentences.push(...s.flush());
  return { sentences, firstAt };
}

describe('Sätze für die Sprachausgabe', () => {
  it('trennt an Satzenden, nicht nach Zahlen und Abkürzungen', () => {
    expect(sentenceEnd('Am 6. November ist Prüfung. Danach frei. ')).toBe('Am 6. November ist Prüfung.'.length);
    expect(sentenceEnd('Das ist z. B. so. Dann ')).toBe('Das ist z. B. so.'.length);
    expect(sentenceEnd('Rund 2,4 Mrd. Euro. Weiter ')).toBe('Rund 2,4 Mrd. Euro.'.length);
    expect(sentenceEnd('Noch kein Ende')).toBe(-1);
    expect(sentenceEnd('Fertig! Und ')).toBe('Fertig!'.length);
  });

  it('gibt den ersten Satz ab, sobald er fertig ist', () => {
    const text = 'Diese Woche stehen drei Termine an. Am Mittwoch ist die Prüfung in Statistik. Viel Erfolg!';
    const { sentences, firstAt } = streamed(text);
    expect(sentences).toEqual([
      'Diese Woche stehen drei Termine an.',
      'Am Mittwoch ist die Prüfung in Statistik.',
      'Viel Erfolg!',
    ]);
    // Der erste Satz kommt, bevor der Rest geschrieben ist
    expect(firstAt).toBeLessThan(45);
  });

  it('macht aus Markdown, Listen und Wikilinks vorlesbaren Text', () => {
    const text = [
      'Du hast **zwei** offene Aufgaben:',
      '',
      '- A0001 Quiz Statistik bearbeiten (fällig [[planung/aufgaben.md|heute]])',
      '- Gartenbericht schreiben, siehe [[projekte/Garten.md]]',
      '',
      '| Spalte | Wert |',
      '|---|---|',
      '```',
      'code()',
      '```',
      'Mehr unter https://example.com/info.',
    ].join('\n');
    expect(streamed(text, 5).sentences).toEqual([
      'Du hast zwei offene Aufgaben:',
      'A0001 Quiz Statistik bearbeiten (fällig heute)',
      'Gartenbericht schreiben, siehe Garten',
      'Mehr unter Link',
    ]);
    expect(speakableLine('## Überschrift mit [Link](https://x.y) und `code`')).toBe('Überschrift mit Link und code');
    expect(speakableText('Gut gemacht 🎉\n> Zitat')).toBe('Gut gemacht\nZitat');
  });

  it('schneidet nicht mitten in einem Link', () => {
    const s = new SentenceStream();
    expect(s.push('Siehe [[projekte/Gar')).toEqual([]);
    expect(s.push('ten.md|Garten]]. Und dann')).toEqual(['Siehe Garten.']);
    expect(s.flush()).toEqual(['Und dann']);
  });

  it('trennt sehr lange Sätze an einer Pause', () => {
    const long =
      'Wenn du heute noch die Folien für das Seminar fertig machst, den Bericht an die Gruppe schickst und danach eine Stunde lernst, bist du für Mittwoch gut vorbereitet';
    const { sentences } = streamed(long, 4);
    expect(sentences.length).toBeGreaterThan(1);
    expect(sentences[0]!.length).toBeLessThanOrEqual(90);
    expect(sentences.join(' ')).toBe(long);
  });
});

describe('Unterbrechen', () => {
  const spoken = 'Diese Woche stehen drei Termine an. Am Mittwoch ist die Prüfung.';
  it('erkennt den Nutzer, nicht das eigene Echo', () => {
    expect(isBargeIn('stehen drei Termine', spoken)).toBe(false);
    expect(isBargeIn('am Mittwoch ist', spoken)).toBe(false);
    expect(isBargeIn('was ist mit Freitag', spoken)).toBe(true);
    expect(isBargeIn('Stopp', spoken)).toBe(true);
    expect(isBargeIn('ähm', spoken)).toBe(false);
  });
});

describe('Latenz', () => {
  it('misst vom Ende der Frage bis zur ersten Silbe', () => {
    const t = new LatencyTrace(() => 0);
    t.mark('speechEnd', 1000);
    t.mark('sent', 1050);
    t.mark('firstText', 1600);
    t.mark('firstSentence', 1900);
    t.mark('firstAudio', 2100);
    t.mark('firstAudio', 9999); // zählt nur einmal
    const s = t.summary();
    expect(s.total).toBe(1100);
    expect(s.ok).toBe(true);
    expect(s.steps.map((x) => `${x.label}:${x.ms}`)).toEqual([
      'Erkennung fertig:50',
      'Erster Text:550',
      'Erster Satz:300',
      'Stimme startet:200',
    ]);
    const slow = new LatencyTrace(() => 0);
    slow.mark('speechEnd', 0);
    slow.mark('firstAudio', 2000);
    expect(slow.summary()).toMatchObject({ total: 2000, ok: false });
  });
});
