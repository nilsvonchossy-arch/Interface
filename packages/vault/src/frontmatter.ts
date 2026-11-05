// Einzelne Frontmatter-Felder setzen, ohne den Rest der Datei anzufassen (kein Neuformatieren des YAML).
// Nur einzeilige Werte auf oberster Ebene; mehrzeilige Felder (Listen über mehrere Zeilen) werden abgelehnt.

import { z } from 'zod';

export const frontmatterValueSchema = z.union([z.string().max(500), z.number().finite(), z.boolean()]);
export const frontmatterSetSchema = z
  .record(z.string().regex(/^[A-Za-z_][\w-]{0,60}$/, 'Ungültiger Feldname'), frontmatterValueSchema)
  .refine((o) => Object.keys(o).length > 0 && Object.keys(o).length <= 10, '1 bis 10 Felder');
export type FrontmatterSet = z.infer<typeof frontmatterSetSchema>;

/** YAML-Wert für eine Zeile: einfache Wörter und Daten unverändert, alles andere in Anführungszeichen. */
export function yamlScalar(value: string | number | boolean): string {
  if (typeof value !== 'string') return String(value);
  if (/[\r\n]/.test(value)) throw new Error('Mehrzeilige Werte sind nicht erlaubt');
  const plain = /^[\p{L}\p{N}][\p{L}\p{N} _./-]*$/u.test(value) && !/^(true|false|null|yes|no|on|off|~)$/i.test(value);
  // Zahlen als Text („1516“) in Anführungszeichen, damit YAML sie nicht zur Zahl macht; Daten bleiben ohne.
  const numeric = /^[-+]?\d+(\.\d+)?$/.test(value);
  return plain && !numeric && !/ $/.test(value) ? value : JSON.stringify(value);
}

/** Setzt Felder im Frontmatter. Fehlt das Frontmatter, wird es angelegt. Zeilenenden bleiben erhalten. */
export function setFrontmatter(content: string, fields: FrontmatterSet): string {
  const bom = content.startsWith('﻿') ? '﻿' : '';
  const text = content.slice(bom.length);
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);

  let end = -1;
  if (lines[0]?.trim() === '---') {
    end = lines.findIndex((l, i) => i > 0 && l.trim() === '---');
  }
  if (end < 0) {
    const head = Object.entries(fields).map(([k, v]) => `${k}: ${yamlScalar(v)}`);
    return bom + ['---', ...head, '---', ...lines].join(eol);
  }

  const fm = lines.slice(1, end);
  for (const [key, value] of Object.entries(fields)) {
    const i = fm.findIndex((l) => new RegExp(`^${key}\\s*:`).test(l));
    const line = `${key}: ${yamlScalar(value)}`;
    if (i < 0) {
      fm.push(line);
      continue;
    }
    const next = fm[i + 1];
    const rest = (fm[i] ?? '').replace(new RegExp(`^${key}\\s*:`), '').trim();
    if ((next !== undefined && /^\s+\S|^\s*-\s/.test(next)) || rest === '|' || rest === '>') {
      throw new Error(`Feld „${key}“ ist mehrzeilig und kann so nicht geändert werden`);
    }
    fm[i] = line;
  }
  return bom + [lines[0], ...fm, ...lines.slice(end)].join(eol);
}
