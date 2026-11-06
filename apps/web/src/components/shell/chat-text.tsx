'use client';

// Antworttext der KI: Absätze, Listen, **fett** und Wikilinks. Wikilinks werden zu Links ins Brain.
// Kein HTML aus dem Modell: Alles wird als Text gesetzt, React maskiert ihn.

import { FileText } from 'lucide-react';
import Link from 'next/link';
import { Fragment } from 'react';
import { brainHref } from '@/lib/format';

const INLINE = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|\*\*([^*]+)\*\*/g;

/** Wikilink-Ziel als Vault-Pfad: ohne Endung bekommt es „.md“. */
export function notePathOf(target: string): string {
  const t = target.split('#')[0]!.trim();
  return /\.[a-z0-9]{1,5}$/i.test(t) ? t : `${t}.md`;
}

function Inline({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1]) {
      const path = notePathOf(m[1]);
      const label = m[2]?.trim() || path.replace(/\.md$/, '').split('/').pop();
      parts.push(
        <Link
          key={m.index}
          href={brainHref(path)}
          // inline statt inline-flex: lange Titel dürfen umbrechen, der Hintergrund läuft über beide Zeilen mit.
          className="rounded-md bg-accent-soft [box-decoration-break:clone] px-1 text-accent-fg underline decoration-accent-fg/30 underline-offset-2 transition-colors hover:decoration-accent-fg"
        >
          <FileText className="mr-0.5 inline size-3 -translate-y-px" aria-hidden />
          {label}
        </Link>,
      );
    } else {
      parts.push(
        <strong key={m.index} className="font-semibold text-fg">
          {m[3]}
        </strong>,
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

export function ChatText({ text }: { text: string }) {
  const blocks = text.trim().split(/\n{2,}/);
  return (
    <div className="space-y-2.5 text-ui leading-relaxed text-fg-2">
      {blocks.map((block, i) => {
        const lines = block.split('\n');
        const bullet = /^\s*[-*•]\s+/;
        const numbered = /^\s*\d+[.)]\s+/;
        // „Hintergrund:“ gefolgt von einer Liste: Zwischenüberschrift plus Liste
        if (lines.length > 1 && /:\s*$/.test(lines[0]!) && lines.slice(1).every((l) => bullet.test(l))) {
          return (
            <div key={i} className="space-y-1">
              <p className="font-medium text-fg">
                <Inline text={lines[0]!.replace(/^#{1,4}\s+/, '')} />
              </p>
              <ul className="list-disc space-y-1 pl-4 marker:text-fg-3">
                {lines.slice(1).map((l, j) => (
                  <li key={j}>
                    <Inline text={l.replace(bullet, '')} />
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        if (lines.every((l) => bullet.test(l))) {
          return (
            <ul key={i} className="list-disc space-y-1 pl-4 marker:text-fg-3">
              {lines.map((l, j) => (
                <li key={j}>
                  <Inline text={l.replace(bullet, '')} />
                </li>
              ))}
            </ul>
          );
        }
        if (lines.every((l) => numbered.test(l))) {
          return (
            <ol key={i} className="list-decimal space-y-1 pl-4 marker:text-fg-3">
              {lines.map((l, j) => (
                <li key={j}>
                  <Inline text={l.replace(numbered, '')} />
                </li>
              ))}
            </ol>
          );
        }
        return (
          <p key={i}>
            {lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                <Inline text={l.replace(/^#{1,4}\s+/, '')} />
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
