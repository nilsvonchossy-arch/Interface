// Liest Aufgaben im Format des Obsidian-Plugins „Tasks“ (Emoji) und im Dataview-Format.
// Beispiel: "- [ ] Präsentation vorbereiten 📅 2026-11-12 ⏫ #uni"

import type { Task, TaskPriority, TaskStatus } from './types';
import { extractInlineTags } from './tags';

const TASK_LINE = /^\s*(?:[-*+]|\d+[.)])\s+\[(.)\]\s+(.*)$/;

const DATE = String.raw`(\d{4}-\d{2}-\d{2})`;
const VS = '️?'; // optionaler Variation Selector hinter Emojis

const DATE_FIELDS: { emoji: string; key: keyof Task }[] = [
  { emoji: '📅', key: 'due' },
  { emoji: '⏳', key: 'scheduled' },
  { emoji: '⌛', key: 'scheduled' },
  { emoji: '🛫', key: 'start' },
  { emoji: '➕', key: 'created' },
  { emoji: '✅', key: 'doneDate' },
  { emoji: '❌', key: 'cancelledDate' },
];

const PRIORITIES: { emoji: string; value: TaskPriority }[] = [
  { emoji: '🔺', value: 'highest' },
  { emoji: '⏫', value: 'high' },
  { emoji: '🔼', value: 'medium' },
  { emoji: '🔽', value: 'low' },
  { emoji: '⏬', value: 'lowest' },
];

// Alles, was eine Wiederholung („🔁 every week“) beendet.
const SIGNIFIERS = '📅⏳⌛🛫➕✅❌🔺⏫🔼🔽⏬🆔⛔🏁🔁';

const DATAVIEW_KEYS: Record<string, keyof Task> = {
  due: 'due',
  scheduled: 'scheduled',
  start: 'start',
  created: 'created',
  completion: 'doneDate',
  cancelled: 'cancelledDate',
};

export function statusFromMarker(marker: string): TaskStatus {
  switch (marker) {
    case ' ':
      return 'open';
    case 'x':
    case 'X':
      return 'done';
    case '-':
      return 'cancelled';
    case '/':
      return 'in-progress';
    default:
      return 'other';
  }
}

/** Erkennt eine Aufgabenzeile. Gibt null zurück, wenn die Zeile keine Aufgabe ist. */
export function parseTaskLine(line: string, lineNumber: number): Task | null {
  const m = TASK_LINE.exec(line);
  if (!m) return null;
  const marker = m[1] ?? ' ';
  let rest = (m[2] ?? '').trim();
  if (!rest) return null;

  const task: Task = {
    line: lineNumber,
    marker,
    status: statusFromMarker(marker),
    text: '',
    raw: line.trim(),
    tags: extractInlineTags(rest),
  };

  for (const { emoji, key } of DATE_FIELDS) {
    const re = new RegExp(`${emoji}${VS}\\s*${DATE}`, 'u');
    const hit = re.exec(rest);
    if (hit) {
      if (task[key] === undefined) (task as unknown as Record<string, unknown>)[key] = hit[1];
      rest = rest.replace(hit[0], ' ');
    }
  }

  for (const { emoji, value } of PRIORITIES) {
    const re = new RegExp(`${emoji}${VS}`, 'u');
    if (re.test(rest)) {
      task.priority ??= value;
      rest = rest.replace(re, ' ');
    }
  }

  const rec = new RegExp(`🔁${VS}\\s*([^${SIGNIFIERS}#]+)`, 'u').exec(rest);
  if (rec) {
    task.recurrence = (rec[1] ?? '').trim();
    rest = rest.replace(rec[0], ' ');
  }

  // Übrige Tasks-Felder (ID, Abhängigkeiten, Aktion nach Erledigung) nur entfernen.
  rest = rest.replace(new RegExp(`(?:🆔|⛔|🏁)${VS}\\s*[\\w,-]+`, 'gu'), ' ');

  // Dataview-Format: [due:: 2026-11-12], [priority:: high]
  rest = rest.replace(/\[([a-z]+)::\s*([^\]]*)\]/gi, (all, rawKey: string, rawValue: string) => {
    const key = rawKey.toLowerCase();
    const value = rawValue.trim();
    const field = DATAVIEW_KEYS[key];
    if (field && /^\d{4}-\d{2}-\d{2}/.test(value)) {
      (task as unknown as Record<string, unknown>)[field] ??= value.slice(0, 10);
      return ' ';
    }
    if (key === 'priority') {
      const p = value.toLowerCase();
      if (['highest', 'high', 'medium', 'low', 'lowest'].includes(p)) task.priority ??= p as TaskPriority;
      return ' ';
    }
    if (key === 'repeat') {
      task.recurrence ??= value;
      return ' ';
    }
    return all;
  });

  // Tags bleiben als eigene Liste erhalten, im Text stören sie nur.
  rest = rest.replace(/(^|\s)#[\p{L}\p{N}_/-]+/gu, ' ');

  task.text = rest.replace(/\s+/g, ' ').trim();
  return task;
}
