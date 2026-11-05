// Links im Obsidian-Stil: [[Ziel]], [[Ordner/Ziel#Überschrift|Alias]], ![[Einbettung]]
// sowie Markdown-Links auf lokale Notizen: [Text](Ordner/Ziel.md)

import type { Link } from './types';

const WIKILINK = /(!?)\[\[([^[\]\n]+?)\]\]/g;
const MDLINK = /(!?)\[([^\]\n]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

function splitTarget(inner: string): { target: string; heading?: string; alias?: string } {
  let rest = inner;
  let alias: string | undefined;
  const pipe = rest.indexOf('|');
  if (pipe >= 0) {
    alias = rest.slice(pipe + 1).trim() || undefined;
    rest = rest.slice(0, pipe);
  }
  let heading: string | undefined;
  const hash = rest.search(/[#^]/);
  if (hash >= 0) {
    heading =
      rest
        .slice(hash + 1)
        .replace(/^[#^]+/, '')
        .trim() || undefined;
    rest = rest.slice(0, hash);
  }
  const target = rest.trim().replace(/\.md$/i, '');
  return { target, ...(heading ? { heading } : {}), ...(alias ? { alias } : {}) };
}

/** Findet Wikilinks und lokale Markdown-Links. Erwartet Text ohne Code-Blöcke. */
export function extractLinks(text: string, source: Link['source'] = 'body'): Link[] {
  const links: Link[] = [];

  for (const m of text.matchAll(WIKILINK)) {
    const parts = splitTarget(m[2] ?? '');
    if (!parts.target) continue; // [[#Überschrift]] zeigt auf dieselbe Notiz
    links.push({ ...parts, embed: m[1] === '!', source });
  }

  for (const m of text.matchAll(MDLINK)) {
    const url = m[3] ?? '';
    if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('#')) continue; // http:, mailto:, Anker
    let decoded = url;
    try {
      decoded = decodeURIComponent(url);
    } catch {
      // kaputte Kodierung: Link so nehmen, wie er ist
    }
    const [pathPart = '', headingPart] = decoded.split('#');
    // Nur Notizen: .md oder ohne Endung. Bilder und PDFs sind keine Notiz-Links.
    if (/\.[a-z0-9]+$/i.test(pathPart) && !/\.md$/i.test(pathPart)) continue;
    const target = pathPart.replace(/^\.\//, '').replace(/\.md$/i, '').trim();
    if (!target) continue;
    const alias = (m[2] ?? '').trim();
    links.push({
      target,
      ...(headingPart ? { heading: headingPart.trim() } : {}),
      ...(alias ? { alias } : {}),
      embed: m[1] === '!',
      source,
    });
  }

  return links;
}

/** Sucht Wikilinks in allen Textwerten des Frontmatters, z. B. projects: ["[[Cortex]]"]. */
export function frontmatterLinks(value: unknown): Link[] {
  const out: Link[] = [];
  const visit = (v: unknown) => {
    if (typeof v === 'string') {
      for (const link of extractLinks(v, 'frontmatter')) {
        if (v.includes('[[')) out.push(link);
      }
    } else if (Array.isArray(v)) {
      v.forEach(visit);
    } else if (v && typeof v === 'object') {
      Object.values(v).forEach(visit);
    }
  };
  visit(value);
  return out;
}

/** Schlüssel für die Link-Auflösung: Dateiname ohne Ordner und Endung, klein geschrieben. */
export function linkKey(target: string): string {
  const last = target.split('/').pop() ?? target;
  return last.replace(/\.md$/i, '').normalize('NFC').toLowerCase().trim();
}
