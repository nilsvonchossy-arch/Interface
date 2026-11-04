// Tags nach Obsidian-Regeln: "#" am Wortanfang, danach Buchstaben, Ziffern, _, -, /.
// Ein Tag braucht mindestens ein Zeichen, das keine Ziffer ist ("#2026" ist kein Tag).

const INLINE_TAG = /(^|[\s(,;])#([\p{L}\p{N}_/-]+)/gu;

export function normalizeTag(tag: string): string {
  return tag.trim().replace(/^#+/, '').replace(/\/+$/, '');
}

function isValidTag(tag: string): boolean {
  return tag.length > 0 && /[^\p{N}]/u.test(tag) && !/^[-/]/.test(tag);
}

/** Findet Inline-Tags in einem Text, der bereits ohne Code-Blöcke ist. */
export function extractInlineTags(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(INLINE_TAG)) {
    const tag = normalizeTag(m[2] ?? '');
    if (isValidTag(tag)) out.push(tag);
  }
  return out;
}

/** Liest Tags aus dem Frontmatter: Liste, kommagetrennter Text oder einzelner Wert. */
export function frontmatterTags(value: unknown): string[] {
  if (value === null || value === undefined) return [];
  const items = Array.isArray(value) ? value : String(value).split(/[,\s]+/);
  return items
    .filter((v): v is string | number => typeof v === 'string' || typeof v === 'number')
    .map((v) => normalizeTag(String(v)))
    .filter(isValidTag);
}

/** Entfernt Duplikate ohne Rücksicht auf Groß-/Kleinschreibung, erste Schreibweise gewinnt. */
export function uniqueTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tags) {
    const key = t.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(t);
    }
  }
  return out;
}
