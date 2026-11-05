// Zerlegt eine Markdown-Notiz in Frontmatter, Titel, Tags, Links und Aufgaben.
// Reine Funktion ohne Dateizugriff, damit sie leicht zu testen ist.

import matter from 'gray-matter';
import { extractLinks, frontmatterLinks } from './links';
import { parseTableTasks } from './table-tasks';
import { extractInlineTags, frontmatterTags, uniqueTags } from './tags';
import { parseTaskLine } from './tasks';
import { resolveType } from './typemap';
import type { Frontmatter, ParsedNote, Task } from './types';

/** Bei geänderter Parser-Logik erhöhen: Der Index liest dann alle Notizen neu ein. */
export const PARSER_VERSION = 3;

/** `bereich: [studium, global_business]` zählt wie Tags; Leerzeichen werden zu Unterstrichen. */
function areaTags(value: unknown): string[] {
  const items = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  return frontmatterTags(
    items.filter((v): v is string => typeof v === 'string').map((v) => v.trim().replace(/\s+/g, '_')),
  );
}

const FENCE = /^\s*(```|~~~)/;
// Frontmatter zählt nur mit öffnender und schließender Linie, wie in Obsidian.
const FM_BLOCK = /^---[ \t]*\n(?:[\s\S]*?\n)?---[ \t]*(?:\n|$)/;

/** Wandelt YAML-Werte in JSON-taugliche Werte um (Datum → "JJJJ-MM-TT" bzw. ISO-Zeit). */
export function toJsonValue(value: unknown): unknown {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    const iso = value.toISOString();
    return iso.endsWith('T00:00:00.000Z') ? iso.slice(0, 10) : iso;
  }
  if (Array.isArray(value)) return value.map(toJsonValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toJsonValue(v)]));
  }
  if (typeof value === 'number' && !Number.isFinite(value)) return null;
  return value;
}

/** Trennt Frontmatter und Text. Kaputtes YAML wird gemeldet, die Notiz bleibt lesbar. */
function splitFrontmatter(content: string): { data: Frontmatter; body: string; error?: string } {
  const block = FM_BLOCK.exec(content);
  if (!block) return { data: {}, body: content };
  try {
    // Leeres Options-Objekt schaltet den globalen Cache von gray-matter ab.
    const parsed = matter(content, {});
    const data = toJsonValue(parsed.data ?? {}) as Frontmatter;
    return { data: data && typeof data === 'object' && !Array.isArray(data) ? data : {}, body: parsed.content };
  } catch (err) {
    const body = content.slice(block[0].length);
    const message = err instanceof Error ? err.message.split('\n')[0] : String(err);
    return { data: {}, body, error: message ?? 'Frontmatter nicht lesbar' };
  }
}

function basename(path: string): string {
  return (path.split('/').pop() ?? path).replace(/\.md$/i, '');
}

export function parseNote(path: string, rawContent: string): ParsedNote {
  const content = rawContent.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const { data, body, error } = splitFrontmatter(content);

  // Zeilen-Versatz, damit Aufgaben die Zeilennummer der Datei tragen.
  const offset = content.endsWith(body) ? content.slice(0, content.length - body.length).split('\n').length - 1 : 0;

  const tasks: Task[] = [];
  const proseLines: string[] = [];
  const bodyLines = body.split('\n');
  const fenced: boolean[] = [];
  let inFence = false;
  let h1: string | undefined;

  bodyLines.forEach((line, i) => {
    if (FENCE.test(line)) {
      inFence = !inFence;
      fenced[i] = true;
      return;
    }
    fenced[i] = inFence;
    if (inFence) return;
    const task = parseTaskLine(line, offset + i + 1);
    if (task) tasks.push(task);
    if (!h1) {
      const heading = /^#\s+(.+?)\s*#*\s*$/.exec(line);
      if (heading?.[1]) h1 = heading[1].trim();
    }
    // Inline-Code entfernen, damit `#nicht-getaggt` und `[[kein Link]]` nicht zählen.
    proseLines.push(line.replace(/`[^`\n]*`/g, ' '));
  });

  tasks.push(...parseTableTasks(bodyLines, offset, (i) => fenced[i] === true));
  tasks.sort((a, b) => a.line - b.line);

  const prose = proseLines.join('\n');
  const { type, kind } = resolveType(data);
  const fmTitle = typeof data.title === 'string' && data.title.trim() ? data.title.trim() : undefined;

  const tags = uniqueTags([
    ...frontmatterTags(data.tags ?? data.tag),
    ...areaTags(data.bereich),
    ...extractInlineTags(prose),
  ]);
  const links = [...frontmatterLinks(data), ...extractLinks(prose, 'body')];
  const words = (body.match(/[\p{L}\p{N}]+(?:[-'][\p{L}\p{N}]+)*/gu) ?? []).length;

  // Agentenberichte heißen oft nur nach dem Datum: „Jobfinder · 2026-11-04“ ist lesbarer.
  const agent = type === 'agent-report' && typeof data.agent === 'string' ? data.agent.trim() : '';
  const fallback = agent ? `${agent.charAt(0).toUpperCase()}${agent.slice(1)} · ${basename(path)}` : basename(path);

  return {
    path,
    title: fmTitle ?? h1 ?? fallback,
    type,
    kind,
    frontmatter: data,
    ...(error ? { frontmatterError: error } : {}),
    tags,
    links,
    tasks,
    body,
    words,
  };
}
