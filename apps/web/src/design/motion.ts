// Bewegungs-Tokens (Design-Vorlage, Abschnitt 4.4). CSS-Gegenstücke stehen in globals.css
// (--dur-*, --stagger*, --ease-out, --ease-expo); Seiten-Choreografie läuft über CSS-Klassen
// (.reveal, .reveal-surface, .reveal-in-card, .reveal-word, .grow-x/-y, .draw-ring).
export const ease = {
  out: [0.22, 1, 0.36, 1] as const,
  outExpo: [0.16, 1, 0.3, 1] as const,
};

// Sidebar-Indikator und Notch: CSS-Ersatz der Vorlage (translate, 420 ms, Expo-Kurve, kein Überschwingen),
// siehe .indicator-move in globals.css. Die Feder 420/38/0.9 aus der Vorlage ist damit gleichwertig ersetzt.

export const timing = {
  exit: 80,
  enter: 550,
  stagger: 60,
  staggerWord: 70,
  staggerBar: 50,
  cardContentDelay: 120,
  countUp: 1100,
  bar: 700,
  tooltip: 140,
  /**
   * Seitentakt in ms, gezählt ab dem Einfügen der neuen Seite. Bei Navigation steht die Seite (vorab geladen)
   * etwa 90 ms nach dem Klick im Browser; mit diesen Werten liegen Titel (~100 ms) und erste Flächen
   * (~120–230 ms) ab Klick gerechnet wie in Anhang E. Beim ersten Laden gilt der Intro-Takt (Anhang F).
   */
  base: { intro: 300, nav: 30 },
  titleDelay: { intro: 700, nav: 10 },
} as const;

/** Expo-Abbremsung für Count-ups (nähert cubic-bezier(0.16, 1, 0.3, 1) an). */
export function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}
