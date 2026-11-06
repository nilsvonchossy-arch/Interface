// Chat-Schleife mit dem Tool Runner des Anthropic SDK (Entscheidung A2): Streaming, Werkzeuge mit Zod,
// Stopp-Gründe prüfen. Der Verlauf bleibt nur anhängend (preserved thinking), der UI-Zustand kommt als
// Systemnachricht nach der Frage, der Systemtext bleibt gleich (Prompt-Cache).

import Anthropic from '@anthropic-ai/sdk';
import type { BetaRunnableTool } from '@anthropic-ai/sdk/lib/tools/BetaRunnableTool';
import type { BetaContentBlockParam, BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { SYSTEM_PROMPT } from './prompt';
import { TOOL_LABELS } from './tools';
import type { ChatEvent } from './types';

/** Chat: Sonnet. Routine (Titel, später Tageszusammenfassung): Haiku. Entscheidung A3. */
export const CHAT_MODEL = 'claude-sonnet-5-5';
export const ROUTINE_MODEL = 'claude-haiku-5-5';

export class MissingKeyError extends Error {
  constructor() {
    super('Kein Claude-Schlüssel: CORTEX_CLAUDE_KEY in .env eintragen und Cortex neu starten');
  }
}

/**
 * Client nur mit CORTEX_CLAUDE_KEY. Basis-URL fest, damit eine geerbte ANTHROPIC_BASE_URL den Schlüssel nicht
 * umleitet; mit explizitem apiKey liest das SDK weder ANTHROPIC_API_KEY noch ANTHROPIC_AUTH_TOKEN.
 */
export function createClient(apiKey: string | undefined = process.env.CORTEX_CLAUDE_KEY): Anthropic {
  const key = apiKey?.trim();
  if (!key) throw new MissingKeyError();
  return new Anthropic({ apiKey: key, baseURL: 'https://api.anthropic.com', maxRetries: 2 });
}

export interface ChatUsage {
  input: number;
  output: number;
  cacheRead: number;
}

export interface ChatResult {
  /** Verlauf für die nächste Anfrage (alter Verlauf plus diese Runde) */
  messages: BetaMessageParam[];
  text: string;
  stopReason: string | null;
  usage: ChatUsage;
}

export interface RunChatOptions {
  client: Anthropic;
  history: BetaMessageParam[];
  userText: string;
  /** Systemnachricht mit Datum, Seite und Terminen heute (contextMessage) */
  context: string;
  tools: BetaRunnableTool[];
  emit: (event: ChatEvent) => void;
  signal?: AbortSignal | undefined;
  model?: string;
  maxIterations?: number;
  /** low für gesprochene Fragen (schnellere erste Silbe), sonst medium */
  effort?: 'low' | 'medium';
}

class TruncatedToolInput extends Error {}

/** Kurzinfo für den Tool-Chip aus dem JSON-Ergebnis, z. B. „7 Aufgaben“. */
export function summarizeResult(result: string): { ok: boolean; summary?: string } {
  try {
    const data = JSON.parse(result) as Record<string, unknown>;
    if (typeof data.error === 'string') return { ok: false, summary: data.error };
    const count = (key: string, word: string) => (Array.isArray(data[key]) ? `${(data[key] as unknown[]).length} ${word}` : null);
    const summary =
      (typeof data.total === 'number' ? `${data.total} Aufgaben` : null) ??
      count('events', 'Termine') ??
      count('hits', 'Treffer') ??
      count('projects', 'Projekte') ??
      count('courses', 'Kurse') ??
      (typeof data.title === 'string' ? data.title : null) ??
      (typeof data.opened === 'string' ? data.opened : null) ??
      (typeof data.note === 'string' ? data.note : null) ??
      (data.proposal ? 'wartet auf dich' : null);
    return summary ? { ok: true, summary } : { ok: true };
  } catch {
    return { ok: true };
  }
}

/** Werkzeuge so einpacken, dass jeder Aufruf einen Chip im Chat aktualisiert. */
export function withChips(tools: BetaRunnableTool[], emit: (e: ChatEvent) => void, done: Set<string>): BetaRunnableTool[] {
  return tools.map((tool) => ({
    ...tool,
    run: async (args: unknown, context) => {
      const id = context?.toolUse.id ?? tool.name;
      const label = TOOL_LABELS[tool.name] ?? tool.name;
      try {
        const out = await tool.run(args, context);
        const { ok, summary } = typeof out === 'string' ? summarizeResult(out) : { ok: true, summary: undefined };
        emit({ type: 'tool', id, name: tool.name, label, status: ok ? 'done' : 'error', ...(summary ? { summary } : {}) });
        return out;
      } catch (err) {
        emit({
          type: 'tool',
          id,
          name: tool.name,
          label,
          status: 'error',
          summary: err instanceof Error ? err.message : 'Fehler',
        });
        throw err;
      } finally {
        done.add(id);
      }
    },
  }));
}

export async function runChat(opts: RunChatOptions): Promise<ChatResult> {
  const { client, emit } = opts;
  const model = opts.model ?? CHAT_MODEL;
  const usage: ChatUsage = { input: 0, output: 0, cacheRead: 0 };
  const finished = new Set<string>();
  const started = new Map<string, string>(); // tool_use id → Name
  const tools = withChips(opts.tools, emit, finished);

  const messages: BetaMessageParam[] = [
    ...opts.history,
    { role: 'user', content: opts.userText },
    { role: 'system', content: opts.context },
  ];

  let runner = client.beta.messages.toolRunner(
    {
      model,
      max_tokens: 16_000,
      system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
      tools,
      messages,
      // medium: mehrstufige Werkzeugnutzung (Kalender und Aufgaben lesen, dann antworten); low bei Spracheingabe
      output_config: { effort: opts.effort ?? 'medium' },
      cache_control: { type: 'ephemeral' },
      // Lehnt ein Sicherheitsfilter ab, übernimmt serverseitig ein passendes Ersatzmodell.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      stream: true,
      max_iterations: opts.maxIterations ?? 8,
      thread: false,
    },
    { signal: opts.signal },
  );

  let text = '';
  let stopReason: string | null = null;
  let last: { role: 'assistant'; content: BetaContentBlockParam[] } | null = null;

  /** Chips, deren Werkzeug nie lief (Eingabe ungültig oder abgebrochen), als Fehler markieren. */
  const closeChips = (summary: string) => {
    for (const [id, name] of started) {
      if (finished.has(id)) continue;
      finished.add(id);
      emit({ type: 'tool', id, name, label: TOOL_LABELS[name] ?? name, status: 'error', summary });
    }
  };

  for (let attempt = 0; ; attempt++) {
    try {
      for await (const stream of runner) {
        closeChips('nicht ausgeführt');
        let newBlock = true;
        for await (const event of stream) {
          if (event.type === 'content_block_start') {
            newBlock = true;
            if (event.content_block.type === 'tool_use') {
              const { id, name } = event.content_block;
              started.set(id, name);
              emit({ type: 'tool', id, name, label: TOOL_LABELS[name] ?? name, status: 'running' });
            }
          } else if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            // Absatz zwischen Textblöcken verschiedener Runden
            if (newBlock && text && !text.endsWith('\n')) {
              text += '\n\n';
              emit({ type: 'text', delta: '\n\n' });
            }
            newBlock = false;
            text += event.delta.text;
            emit({ type: 'text', delta: event.delta.text });
          }
        }
        const message = await stream.finalMessage();
        attempt = 0;
        usage.input += message.usage.input_tokens + (message.usage.cache_creation_input_tokens ?? 0);
        usage.output += message.usage.output_tokens;
        usage.cacheRead += message.usage.cache_read_input_tokens ?? 0;
        stopReason = message.stop_reason;
        last = { role: 'assistant', content: message.content as BetaContentBlockParam[] };
        const hasToolUse = message.content.some((b) => b.type === 'tool_use');
        // Abgeschnittene Werkzeug-Eingaben können das Schema bestehen: nicht ausführen.
        if (message.stop_reason === 'max_tokens' && hasToolUse)
          throw new TruncatedToolInput('Antwort zu lang, bitte kürzer fragen');
        if (message.stop_reason === 'refusal') break;
      }
      break;
    } catch (err) {
      if (err instanceof Anthropic.APIError || err instanceof TruncatedToolInput || attempt >= 2 || opts.signal?.aborted) {
        closeChips('abgebrochen');
        throw err;
      }
      // Werkzeug-Eingabe war kein gültiges JSON: Runde neu stellen (der Verlauf ohne die kaputte Runde steht in params).
      runner = client.beta.messages.toolRunner({ ...runner.params, stream: true }, { signal: opts.signal });
    }
  }
  closeChips('nicht ausgeführt');

  // params.messages enthält alles Gesendete; die letzte Antwort ohne Werkzeuge hängt der Runner nicht mehr an.
  const out = [...runner.params.messages];
  if (last && out.at(-1)?.role !== 'assistant') out.push(last);
  if (stopReason === 'refusal' && !text) {
    text = 'Dazu kann ich nichts sagen.';
    emit({ type: 'text', delta: text });
  }
  return { messages: out, text, stopReason, usage };
}

/** Kurzer Titel für ein Gespräch, mit Haiku (Routine). Fehler sind egal, dann bleibt der Titel leer. */
export async function titleFor(client: Anthropic, firstQuestion: string): Promise<string | null> {
  try {
    const res = await client.messages.create({
      model: ROUTINE_MODEL,
      max_tokens: 400,
      output_config: { effort: 'low' },
      system:
        'Gib dem Gespräch einen kurzen deutschen Titel aus höchstens fünf Wörtern. Nur den Titel, ohne Anführungszeichen und ohne Punkt.',
      messages: [{ role: 'user', content: firstQuestion.slice(0, 1000) }],
    });
    const t = res.content
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('')
      .trim()
      .replace(/^["„“]+|["„“.]+$/g, '');
    return t ? t.slice(0, 60) : null;
  } catch {
    return null;
  }
}
