// Unterbrechen im Freisprech-Modus: Das Mikrofon hört weiter, während Cortex spricht. Es hört dabei auch die eigene
// Stimme aus dem Lautsprecher. Als Unterbrechung zählt nur, was nicht nach dem gerade Gesprochenen klingt.

const STOP_WORDS = new Set(['stopp', 'stop', 'halt', 'warte', 'moment', 'ruhe', 'danke', 'pause']);

export function words(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .split(/[^\p{L}\d]+/u)
    .filter(Boolean);
}

/**
 * Ist das Gehörte eine Unterbrechung durch den Nutzer (und kein Echo der eigenen Stimme)?
 * Ein Stoppwort reicht; sonst mindestens zwei Wörter, von denen höchstens die Hälfte im Gesprochenen vorkommt.
 */
export function isBargeIn(heard: string, spoken: string): boolean {
  const h = words(heard);
  if (h.length === 0) return false;
  const said = new Set(words(spoken));
  if (h.some((w) => STOP_WORDS.has(w) && !said.has(w))) return true;
  if (h.length < 2) return false;
  const echo = h.filter((w) => said.has(w)).length / h.length;
  return echo <= 0.5;
}
