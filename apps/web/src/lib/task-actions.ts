'use client';

import type { Task, TaskRow } from '@cortex/vault';

export interface ToggleResult {
  task: Task | null;
  commit: string;
  previousStatusText: string | null;
}

export class TaskActionError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}

/** Hakt eine Aufgabe ab bzw. öffnet sie wieder. Schreibt über den Server in die Markdown-Datei (mit Git-Commit). */
export async function toggleTask(task: TaskRow, done: boolean, statusText?: string): Promise<ToggleResult> {
  const res = await fetch('/api/tasks', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ path: task.path, line: task.line, expected: task.raw, done, ...(statusText ? { statusText } : {}) }),
  });
  const body = (await res.json().catch(() => ({}))) as Partial<ToggleResult> & { error?: string; code?: string };
  if (!res.ok) throw new TaskActionError(body.error ?? 'Speichern fehlgeschlagen', body.code ?? 'internal');
  return body as ToggleResult;
}

/** Eindeutiger Schlüssel einer Aufgabe in einer Liste. */
export const taskKey = (t: { path: string; line: number }) => `${t.path}:${t.line}`;
