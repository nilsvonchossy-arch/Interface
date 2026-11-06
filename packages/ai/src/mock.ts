// Gespielte KI für Tests und Demos (CORTEX_AI=mock): erkennt ein paar Fragen an Stichwörtern und ruft dieselben
// Werkzeuge auf wie Claude. So laufen Werkzeuge, Vorschläge, Chips und Streaming ohne Schlüssel und ohne Kosten.

import type { BetaRunnableTool } from '@anthropic-ai/sdk/lib/tools/BetaRunnableTool';
import type { BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { type ChatResult, withChips } from './chat';
import { TOOL_LABELS } from './tools';
import type { ChatEvent, UiState } from './types';

export const MOCK_MODEL = 'mock';

/** Stichwörter für Kurs-Fragen */
const MARKET_WORDS: Record<string, string> = {
  dax: '^GDAXI',
  's&p': '^GSPC',
  'msci world': 'EUNL.DE',
  bitcoin: 'BTC-EUR',
  gold: 'GC=F',
  'euro/dollar': 'EURUSD=X',
};

interface MockOptions {
  history: BetaMessageParam[];
  userText: string;
  tools: BetaRunnableTool[];
  emit: (event: ChatEvent) => void;
  today: string;
  /** Wo der Nutzer ist, z. B. die Lagebild-Meldung, zu der er nachfragt */
  ui?: UiState | undefined;
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const DAY = new Intl.DateTimeFormat('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'UTC' });
const noteName = (p: string) => p.replace(/\.md$/, '').split('/').pop() ?? p;
const dayLabel = (iso: string) => DAY.format(new Date(`${iso.slice(0, 10)}T12:00:00Z`));

export async function runMockChat(opts: MockOptions): Promise<ChatResult> {
  const { emit, today } = opts;
  const done = new Set<string>();
  const tools = new Map(withChips(opts.tools, emit, done).map((t) => [t.name, t]));
  let n = 0;

  const call = async (name: string, input: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const tool = tools.get(name);
    if (!tool) throw new Error(`Werkzeug ${name} fehlt`);
    const id = `mock-${++n}`;
    emit({ type: 'tool', id, name, label: TOOL_LABELS[name] ?? name, status: 'running' });
    const toolUse = { id, name, input, type: 'tool_use' as const, caller: { type: 'direct' as const } };
    const out = await tool.run(tool.parse(input), { toolUse, toolUseBlock: toolUse } as never);
    return JSON.parse(typeof out === 'string' ? out : '{}') as Record<string, unknown>;
  };

  const q = opts.userText.toLowerCase();
  let text: string;

  const taskId = /\b(A\d{3,})\b/i.exec(opts.userText)?.[1]?.toUpperCase();
  const market = Object.entries(MARKET_WORDS).find(([word]) => q.includes(word))?.[1];
  if (opts.ui?.lagebild || /lagebild|nachrichten|news/.test(q)) {
    // Nachfrage zu einer Meldung: Fakten lesen, Hintergrund-Fakten herausstellen, Quelle nennen
    const id = opts.ui?.lagebild?.story;
    if (id) {
      const s = await call('lagebild_story', { id, date: opts.ui?.lagebild?.date });
      const facts = (s.facts as { id: string; text: string; kind?: string; source?: string }[] | undefined) ?? [];
      const background = facts.filter((f) => f.kind === 'hintergrund');
      const core = facts.filter((f) => f.kind !== 'hintergrund').slice(0, 2);
      const sources = (s.sources as { name: string }[] | undefined) ?? [];
      text = s.error
        ? `Das ging nicht: ${String(s.error)}`
        : [
            `Zu „${String(s.headline)}“:`,
            core.map((f) => `- ${f.text} (${f.id})`).join('\n'),
            background.length
              ? `Hintergrund:\n${background.map((f) => `- ${f.text} (${f.id}, ${f.source ?? 'Quelle'})`).join('\n')}`
              : '',
            `Quellen: ${sources.map((x) => x.name).join(', ')}.`,
          ]
            .filter(Boolean)
            .join('\n\n');
    } else {
      const b = await call('lagebild_briefing', {});
      const stories = (b.stories as { headline: string; format: string }[] | undefined) ?? [];
      text = stories.length
        ? `Im Lagebild vom ${String(b.date)}:\n\n${stories.map((x) => `- ${x.headline} (${x.format})`).join('\n')}`
        : 'Im Lagebild gibt es gerade keine Meldungen.';
    }
  } else if (/starte? (den )?jobfinder|jobfinder starten/.test(q)) {
    const res = await call('run_agent', { id: 'jobfinder' });
    text = res.error ? `Das ging nicht: ${String(res.error)}` : 'Der Start des Jobfinders liegt zur Bestätigung bereit.';
  } else if (/\bjobs?\b|stellenangebot|jobfinder/.test(q)) {
    const res = await call('list_jobs', { column: 'new' });
    const jobs = (res.jobs as { title: string; company: string; score: number | null }[] | undefined) ?? [];
    text = jobs.length
      ? `Neue Treffer vom Jobfinder:\n\n${jobs.map((j) => `- ${j.title} bei ${j.company} (Score ${j.score ?? '–'})`).join('\n')}`
      : 'Der Jobfinder hat gerade keine neuen Treffer.';
  } else if (market && /wie steht|kurs|chart|zeig/.test(q)) {
    const res = await call('show_chart', { market: { symbol: market, range: '6mo' } });
    const fmt = new Intl.NumberFormat('de-AT', { maximumFractionDigits: 2 });
    text = res.error
      ? `Das ging nicht: ${String(res.error)}`
      : `Auf der Bühne: ${fmt.format(Number(res.last))} ${String(res.currency ?? '')}, in sechs Monaten ${
          Number(res.changePercent) >= 0 ? '+' : ''
        }${fmt.format(Number(res.changePercent))} %.`;
  } else if (/kennzahl|überblick|zahlen/.test(q)) {
    const open = (await call('list_tasks', {})).total as number;
    const overdue = (await call('list_tasks', { due_before: addDays(today, -1) })).total as number;
    await call('show_kpis', {
      title: 'Dein Überblick',
      items: [
        { label: 'Offene Aufgaben', value: open },
        { label: 'Überfällig', value: overdue },
      ],
    });
    text = `Du hast ${open} offene Aufgaben, ${overdue} davon überfällig.`;
  } else if (taskId && /hak|erledigt/.test(q)) {
    const res = await call('complete_task', { id: taskId });
    text = res.error
      ? `Das ging nicht: ${String(res.error)}`
      : `Ich habe das Abhaken von ${String(res.task)} vorbereitet. Bestätige es unten, dann trage ich es ein.`;
  } else if (/neue aufgabe:/.test(q)) {
    const task = opts.userText.split(/neue aufgabe:/i)[1]?.trim() ?? '';
    const res = await call('create_task', { text: task });
    text = res.error ? `Das ging nicht: ${String(res.error)}` : `Die Aufgabe „${task}“ liegt zur Bestätigung bereit.`;
  } else if (/^merk dir|^notiz:/.test(q)) {
    const body = opts.userText.replace(/^(merk dir|notiz:)\s*/i, '').trim();
    const res = await call('add_inbox_note', { title: body.split(/[.!?]/)[0]?.slice(0, 60) || 'Notiz', text: body });
    text = res.error ? `Das ging nicht: ${String(res.error)}` : `Notiert in [[${String(res.note)}|Inbox]].`;
  } else if (/woche|steht .* an/.test(q)) {
    const events = (await call('list_events', { from: today, to: addDays(today, 7) })).events as {
      title: string;
      date?: string;
      start?: string;
      note?: string;
    }[];
    const tasks = (await call('list_tasks', { due_before: addDays(today, 6) })).tasks as {
      id?: string;
      text: string;
      due?: string;
      note: string;
    }[];
    const lines = [
      ...events
        .slice(0, 8)
        .map((e) => `- ${dayLabel(e.date ?? e.start ?? today)}: ${e.title}${e.start ? ` (${e.start.slice(11)} Uhr)` : ''}`),
      ...tasks
        .slice(0, 8)
        .map(
          (t) => `- ${t.due ? `${dayLabel(t.due)}: ` : ''}${t.id ? `${t.id} ` : ''}${t.text} ([[${t.note}|${noteName(t.note)}]])`,
        ),
    ];
    text = lines.length
      ? `Diese Woche steht an:\n\n${lines.join('\n')}`
      : 'Diese Woche steht nichts im Kalender und keine Frist an.';
  } else {
    const hits = (await call('search_notes', { query: opts.userText.slice(0, 100), limit: 3 })).hits as {
      path: string;
      title: string;
    }[];
    text = hits.length
      ? `Dazu habe ich gefunden: ${hits.map((h) => `[[${h.path}|${h.title}]]`).join(', ')}.`
      : 'Dazu habe ich im Vault nichts gefunden.';
  }

  // Wortweise ausgeben wie beim echten Streaming
  for (const part of text.match(/\S+\s*/g) ?? []) emit({ type: 'text', delta: part });

  return {
    messages: [...opts.history, { role: 'user', content: opts.userText }, { role: 'assistant', content: text }],
    text,
    stopReason: 'end_turn',
    usage: { input: 0, output: 0, cacheRead: 0 },
  };
}
