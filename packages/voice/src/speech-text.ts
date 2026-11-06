// Antworttext für die Sprachausgabe: Markdown, Wikilinks und Links werden zu lesbarem Text. Was man nicht vorlesen
// kann (Codeblöcke, Tabellen, Adressen), fällt weg oder wird kurz benannt.

const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu;

/** Text eines Wikilinks: Alias, sonst Dateiname ohne Ordner und Endung */
function wikiLabel(inner: string): string {
  const [target, alias] = inner.split('|');
  if (alias?.trim()) return alias.trim();
  const name = (target ?? '').split('#')[0]!.split('/').pop() ?? '';
  return name.replace(/\.md$/i, '').trim();
}

/** Inline-Markdown → vorlesbarer Text (Links, Hervorhebungen, Adressen, Emojis) */
export function speakableInline(text: string): string {
  let s = text;
  s = s.replace(/!\[[^\]]*\]\([^)]*\)/g, ''); // Bild
  s = s.replace(/\[\[([^\]]+)\]\]/g, (_, inner: string) => wikiLabel(inner));
  s = s.replace(/\[([^\]]+)\]\((?:[^)]+)\)/g, '$1'); // Link → Text
  s = s.replace(/https?:\/\/\S+/g, 'Link');
  s = s.replace(/`([^`]*)`/g, '$1');
  s = s.replace(/(\*\*|__)(.+?)\1/g, '$2');
  s = s.replace(/(^|[^\w*])[*_]([^*_\n]+)[*_](?=[^\w*]|$)/g, '$1$2');
  s = s.replace(/~~(.+?)~~/g, '$1');
  s = s.replace(EMOJI, '');
  return s.replace(/\s+/g, ' ').trim();
}

/** Eine ganze Zeile Markdown → vorlesbarer Text. Tabellenzeilen fallen weg. */
export function speakableLine(line: string): string {
  if (/^\s*\|.*\|\s*$/.test(line)) return '';
  let s = line;
  s = s.replace(/^\s{0,3}#{1,6}\s+/, ''); // Überschrift
  s = s.replace(/^\s*>\s?/, ''); // Zitat
  s = s.replace(/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, ''); // Listenpunkt, Checkbox
  if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(s)) return ''; // Trennlinie
  return speakableInline(s);
}

/** Ganzer Text → vorlesbare Zeilen. Codeblöcke fallen weg. */
export function speakableText(markdown: string): string {
  const out: string[] = [];
  let inCode = false;
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const s = speakableLine(line);
    if (s) out.push(s);
  }
  return out.join('\n');
}
